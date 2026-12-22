/* Essai de la vraie surcouche sur un vrai Windows : modules de l'app (overlay, front, fps, tâche planifiée), jeu de test à cadence connue. */
const { app, desktopCapturer, BrowserWindow, screen, globalShortcut } = require('electron');
const { spawn, execFile } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const R = path.join(__dirname, '..', '..', 'src', 'main'), F = require(path.join(R, 'fps')), BW = require(path.join(R, 'backend-win'));
const D = process.env.ZLT || __dirname, EXE = 'zlgame-win64-shipping.exe', OUT = path.join(D, 'jeu.txt'), PART = process.env.PART || 'fenetres';
const wait = ms => new Promise(r => setTimeout(r, ms)), P = os.constants.priority; let bad = 0;
const ok = (c, m) => { console.log((c ? 'OK     ' : 'ÉCHEC  ') + m); if (!c) bad++; };
const ps = c => new Promise(r => execFile('powershell.exe', ['-NoProfile', '-Command', c], { encoding: 'utf8' }, (e, o) => r(e ? 'ERR ' + e.message.slice(0, 200) : String(o).trim()))); // sans bloquer : le compteur continue de tourner
const real = () => { try { return parseFloat(fs.readFileSync(OUT, 'utf8')); } catch (e) { return NaN; } };
const list = () => desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 }, fetchWindowIcons: false });
const names = async () => (await list()).map(x => x.id.split(':')[1] + '=' + x.name.slice(-28)).join(' | ');
const near = (a, b, p) => Math.abs(a - b) <= b * (p || 0.03);
async function until(f, ms) { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return Date.now() - t; await wait(50); } return -1; }
async function shot(n) { try { const s = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1024, height: 768 } }); fs.mkdirSync(path.join(D, 'img'), { recursive: true }); fs.writeFileSync(path.join(D, 'img', n + '.png'), s[0].thumbnail.toPNG()); } catch (e) { console.log('capture', e.message); } }
const start = () => spawn(path.join(D, EXE), ['ZL Jeu', '100', OUT], { stdio: 'ignore' });
const hot = pid => ps('$w=New-Object -ComObject WScript.Shell; [void]$w.AppActivate(' + pid + ')');

const compteur = (gameNow, got) => require(path.join(R, 'overlay')).create({ metrics: () => app.getAppMetrics(), BrowserWindow, screen, globalShortcut, engine: { boostConfig: () => ({ ov: true, ovPos: 'tl', ovSys: false }), boostState: () => null }, session: { live: () => null }, notify: (a, b) => console.log('notification', a, b),
  gameNow, fpsStart: exe => { const h = F.start(exe, { admin: true }); got(h); return h ? { h } : { why: 'start' }; },
  front: require(path.join(R, 'front')).create({ list, handles: p => BW.ps('gameWin', { n: String(p).replace(/\.exe$/i, '') }), mine: () => BrowserWindow.getAllWindows().map(w => w.getMediaSourceId()), alone: () => screen.getAllDisplays().length === 1 }) });

async function fenetres() {
  let game = null, h = null; const g = start();
  const overlay = compteur(() => game, x => { h = x; });
  const vis = () => overlay.state().visible, to = async (v, m, ms) => { const t = await until(() => vis() === v, ms || 5000); ok(t >= 0, m + (t >= 0 ? ' (' + (t / 1000).toFixed(1) + ' s)' : ' | ' + JSON.stringify(overlay.state()) + ' | ' + await names())); };
  overlay.start(); await wait(2500); ok(!vis(), 'jeu pas encore détecté : rien'); { const L = await names(); console.log(L); }
  game = { exe: EXE, name: 'ZL Jeu' }; await to(true, 'jeu devant : affiché (repli de 13 s compris sur cette machine sans carte graphique)', 25000);
  await wait(3000); { const f = h.live(), r = real(); ok(f && near(f.fps, r), 'FPS affichés ' + (f && f.fps) + ' / réels ' + r + ' | affichage suivi : ' + !F.simple() + ' ' + JSON.stringify(F.diag())); } await shot('1-jeu');
  await ps('Start-Process ms-settings:'); await to(false, 'Paramètres Windows devant : masqué', 9000); await wait(1500); ok(!vis(), '… et reste masqué'); await shot('2-parametres');
  await hot(g.pid); await to(true, 'retour dans le jeu : affiché');
  await ps("$w=New-Object -ComObject WScript.Shell; $w.SendKeys('^{ESC}')"); await to(false, 'menu Démarrer : masqué'); await shot('3-demarrer');
  await ps("$w=New-Object -ComObject WScript.Shell; $w.SendKeys('{ESC}')"); await wait(300); await hot(g.pid); await to(true, 'menu fermé : affiché');
  await ps('(New-Object -ComObject Shell.Application).MinimizeAll()'); await to(false, 'bureau (tout réduit) : masqué'); await shot('4-bureau'); await wait(1500); ok(!vis(), '… et reste masqué');
  await ps('(New-Object -ComObject Shell.Application).UndoMinimizeAll()'); await hot(g.pid); await to(true, 'retour du bureau : affiché');
  fs.writeFileSync(OUT + '.swap', ''); await wait(1500); await to(true, 'plein écran → fenêtré (fenêtre recréée) : toujours là ou revenu', 6000); await wait(4000); ok(vis(), '… et reste affiché'); { const f = h.live(), r = real(); ok(f && near(f.fps, r), 'FPS après le changement ' + (f && f.fps) + ' / ' + r); } await shot('5-fenetre');
  { const c0 = process.cpuUsage(), t0 = Date.now(); for (let i = 0; i < 40; i++) await list(); const c = process.cpuUsage(c0); console.log('ordre des fenêtres : ' + ((Date.now() - t0) / 40).toFixed(1) + ' ms par lecture, ' + ((c.user + c.system) / 40000).toFixed(1) + ' ms de processeur'); }
  g.kill(); await to(false, 'jeu fermé : masqué'); game = null; await wait(1200); overlay.stop(); F.stopAll();
}
async function charge() {
  const g = start(); await wait(2500); try { os.setPriority(g.pid, P.PRIORITY_HIGH); } catch (e) {}
  const a = F.start(EXE, { admin: true }), b = F.start(EXE, { admin: true }); await until(() => a.live() && a.live().age < 900, 20000); await wait(2500);
  { const f = a.live(), r = real(); ok(f && near(f.fps, r), 'au repos : ' + (f && f.fps) + ' / réels ' + r); } b.stop(); await wait(1500); ok(a.alive() && a.live() && a.live().age < 1500, 'rapport arrêté : le compteur continue');
  const N = os.cpus().length, burn = Array.from({ length: N }, () => { const x = spawn('node', ['-e', 'for(;;){}'], { stdio: 'ignore' }); try { os.setPriority(x.pid, P.PRIORITY_NORMAL); } catch (e) {} return x; });
  await wait(3000); let mx = 0, lo = 1e9, hi = 0; // qui se fige : cette boucle (machine), le jeu (fichier réécrit chaque seconde) ou la mesure ?
  let last = Date.now(), lag = 0, jeu = 0; const T0 = last, trous = [], tick = setInterval(() => { const n = Date.now(); lag = Math.max(lag, n - last - 100); last = n; try { jeu = Math.max(jeu, n - fs.statSync(OUT).mtimeMs); } catch (e) {} }, 100);
  for (let i = 0; i < 40; i++) { await wait(500); const f = a.live(); if (!f) continue; if (f.age > 1200) trous.push(((Date.now() - T0) / 1000).toFixed(1) + ' s:' + f.age); mx = Math.max(mx, f.age); lo = Math.min(lo, f.fps); hi = Math.max(hi, f.fps); }
  const r = real(); ok(hi && near(lo, r, 0.1) && near(hi, r, 0.1) && mx < 2000, 'processeur à 100 % (' + N + ' cœurs) pendant 20 s : de ' + lo + ' à ' + hi + ' / réels ' + r + ', plus long silence ' + mx + ' ms');
  ok(lag < 1500, 'ZeroLag jamais figé sous charge : ' + lag + ' ms au plus (priorité ' + os.getPriority(0) + ')');
  // le compteur à l'écran continue aussi : aller-retour avec sa fenêtre, processeur saturé
  { const ov = compteur(() => ({ exe: EXE, name: 'ZL Jeu' }), () => {}); ov.start(); await until(() => ov.state().visible, 15000); const w = BrowserWindow.getAllWindows()[0]; let m = 0; await wait(1500); console.log('priorités : ' + app.getAppMetrics().map(p => p.type + ' ' + os.getPriority(p.pid)).join(', ')); if (w) { for (let i = 0; i < 20; i++) { const t = Date.now(); await w.webContents.executeJavaScript('new Promise(r => requestAnimationFrame(() => r(1)))'); m = Math.max(m, Date.now() - t); await wait(400); } }
    ok(w && ov.state().visible && m < 1500, 'compteur à l’écran sous charge : ' + m + ' ms au plus pour redessiner, affiché ' + ov.state().visible); ov.stop(); await wait(300); }
  clearInterval(tick); console.log('retards : boucle ' + lag + ' ms, jeu ' + Math.round(jeu) + ' ms, silences ' + (trous.join(' ') || 'aucun'));
  burn.forEach(x => x.kill()); a.stop(); F.stopAll(); ok(os.getPriority(0) === P.PRIORITY_NORMAL, 'fin de la mesure : priorité normale rendue'); g.kill();
}
async function tache() {
  const dir = path.join(process.env.ProgramFiles, 'ZeroLag Hub FPS'), name = 'ZeroLag Hub - mesure des FPS (test)', out = path.join(dir, 'live-test.csv');
  const i = await BW.ps('fpsTaskInstall', { src: F.exePath(), out, name }); ok(i && i.ok, 'tâche installée ' + JSON.stringify(i));
  const g = start(); await wait(2000); const h = F.startTask(EXE, { run: BW.run, name, stop: name + ' - fin', simple: name + ' - simple', out }); ok(!!h, 'mesure par la tâche lancée');
  const t = await until(() => h.live() && h.live().age < 900, 35000); ok(t >= 0, 'premières images après ' + (t / 1000).toFixed(1) + ' s | ' + h.error() + ' ' + h.why()); await wait(4000);
  const f = h.live(), r = real(); ok(f && near(f.fps, r), 'FPS par la tâche ' + (f && f.fps) + ' / réels ' + r); h.stop(); await wait(6000); F.stopAll(); await wait(3000);
  const left = await ps('@(Get-Process PresentMon* -ErrorAction SilentlyContinue).Count'); ok(left === '0', 'aucun PresentMon restant : ' + left);
  const d = await BW.ps('fpsTaskRemove', { name }); ok(await ps("@(Get-ScheduledTask | Where-Object { $_.TaskName -like 'ZeroLag Hub - mesure*' }).Count") === '0', 'tâches retirées ' + JSON.stringify(d)); g.kill();
}
app.on('window-all-closed', () => {}); // le compteur détruit sa fenêtre entre deux parties : l'essai continue
app.whenReady().then(async () => { await ({ fenetres, charge, tache })[PART](); console.log(bad ? bad + ' échec(s)' : 'tout est bon'); setTimeout(() => app.exit(bad ? 1 : 0), 500); }).catch(e => { console.log('ERREUR', e.stack); app.exit(1); });
