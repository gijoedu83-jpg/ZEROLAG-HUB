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

const compteur = (gameNow, got, avant) => require(path.join(R, 'overlay')).create({ metrics: () => app.getAppMetrics().filter(p => !avant || p.type !== 'Utility'), BrowserWindow, screen, globalShortcut, engine: { boostConfig: () => ({ ov: true, ovPos: 'tl', ovSys: false }), boostState: () => null }, session: { live: () => null }, notify: (a, b) => console.log('notification', a, b),
  gameNow, fpsStart: exe => { const h = F.start(exe, { admin: true }); got(h); return h ? { h } : { why: 'start' }; },
  front: require(path.join(R, 'front')).create({ list, handles: p => BW.ps('gameWin', { n: String(p).replace(/\.exe$/i, '') }), mine: () => BrowserWindow.getAllWindows().map(w => w.getMediaSourceId()), alone: () => screen.getAllDisplays().length === 1 }) });

async function fenetres() {
  let game = null, h = null; const g = start();
  const overlay = compteur(() => game, x => { h = x; });
  const vis = () => overlay.state().visible, to = async (v, m, ms) => { const t = await until(() => vis() === v, ms || 5000); ok(t >= 0, m + (t >= 0 ? ' (' + (t / 1000).toFixed(1) + ' s)' : ' | ' + JSON.stringify(overlay.state()) + ' | ' + await names())); };
  overlay.start(); await wait(2500); ok(!vis(), 'jeu pas encore détecté : rien'); { const L = await names(); console.log(L); }
  game = { exe: EXE, name: 'ZL Jeu' }; await to(true, 'jeu devant : affiché (repli de 13 s compris sur cette machine sans carte graphique)', 25000);
  await wait(3000); { const f = h.live(), r = real(); ok(f && near(f.fps, r), 'FPS affichés ' + (f && f.fps) + ' / réels ' + r + ' | affichage suivi : ' + !F.simple() + ' ' + JSON.stringify(F.diag())); } await shot('1-jeu');
  { const t = Date.now(), w = await BW.ps('gpuWho', undefined, { low: true }), l = [].concat((w && w.l) || []).filter(Boolean); console.log('qui dessine à l’écran (' + (Date.now() - t) + ' ms) : ' + JSON.stringify(l).slice(0, 500)); if (l.some(x => x.g >= 5)) ok(l.some(x => /^zlgame/i.test(x.n)), 'le jeu fait partie de ceux qui dessinent'); else console.log('machine sans chiffres de carte graphique : reconnaissance par le dessin non vérifiable ici'); }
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
  // apparition du compteur, processeur saturé : la fenêtre s'ouvre-t-elle tout de suite ? Six fois corrigé, six fois comme avant la 1.1.19 (service réseau de Chromium sous la normale)
  // En alternance ; essais impairs : l'ancienne version d'abord, essais pairs : la corrigée d'abord. Seule la première ouverture était lente : on compare à la même place
  { const T = { avant: [], corrige: [] }, U = () => app.getAppMetrics().filter(p => p.type === 'Utility').map(p => os.getPriority(p.pid)).join(',');
    for (let i = 0; i < 12; i++) { const avant = i % 2 === (+process.env.ESSAI % 2 ? 0 : 1), L = avant ? T.avant : T.corrige; let t0 = 0, w = null; const seen = (e, x) => { if (!w) { t0 = Date.now(); w = x; } }; app.on('browser-window-created', seen);
      const ov = compteur(() => ({ exe: EXE, name: 'ZL Jeu' }), () => {}, avant); ov.start(); await until(() => w, 15000); app.removeListener('browser-window-created', seen); if (!w) { L.push(99999); ov.stop(); continue; }
      await Promise.race([w.webContents.executeJavaScript('new Promise(r => requestAnimationFrame(() => r(1)))').catch(() => {}), wait(12000)]); L.push(Date.now() - t0); if (i < 2) console.log((avant ? 'avant' : 'corrigé') + ' : service réseau ' + U()); ov.stop(); await wait(400); }
    console.log('ouvertures sans la correction (information) : ' + T.avant.join(', ') + ' ms'); ok(Math.max(...T.corrige) < 2000, 'compteur ouvert sans attendre, processeur saturé : ' + T.corrige.join(', ') + ' ms'); }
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
/* Test du Boost et rapport : le vrai enregistreur suit un vrai jeu SANS Boost, puis son coût est mesuré (processeur de ZeroLag, de PresentMon et de PowerShell). */
async function mesure() {
  const { createEngine } = require('../../src/shared/engine'), TR = require('../../src/shared/trend'), store = require(path.join(R, 'store')).create(path.join(D, 'donnees')), be = BW.create({ store, shell: {} }); await be.init();
  store.set('gamesCache', [{ exe: path.join(D, EXE), name: 'ZL Jeu', store: 'Ajouté' }]); const E = createEngine(be); let bs = null; E.boostState = () => bs; TR.TEST_MIN = 60000; ok(E.boostTestStart(path.join(D, EXE)), 'test du Boost commencé');
  const cpu = async () => { const o = await ps("$s=0; Get-CimInstance Win32_Process -Filter \"Name like 'PresentMon%' or Name='powershell.exe'\" | Where-Object { $_.ProcessId -ne $PID } | ForEach-Object { $s+=($_.KernelModeTime+$_.UserModeTime)/10000 }; [int]$s"), c = process.cpuUsage(); return { ext: +o || 0, me: (c.user + c.system) / 1000 }; };
  const g = start(); await wait(3000); const N = os.cpus().length, sample = async s => { const a = await cpu(), t = Date.now(), f = []; for (let i = 0; i < s; i++) { await wait(1000); f.push(real()); } const b = await cpu(), d = Date.now() - t; return { ms: b.me - a.me + Math.max(0, b.ext - a.ext), d, pct: 100 * (b.me - a.me + Math.max(0, b.ext - a.ext)) / d, fps: f.reduce((x, y) => x + y, 0) / f.length }; };
  const vide = await sample(20), said = []; let res = null;
  const S = require(path.join(R, 'session')).create({ engine: E, ps: be.ps, stream: (n, p, d, e) => BW.psStream(n, p, d, e, { low: true }), gameKey: () => EXE, gameName: () => 'ZL Jeu', gameExe: () => EXE, pcSig: () => require(path.join(R, 'pcsig')).read(be.regGet, E.winVer), pcInfo: () => ({}),
    fpsStart: exe => { const h = F.start(exe, { admin: true }); return h ? { h } : { why: 'start' }; }, onReport: () => said.push('rapport'), onTest: (r, o) => { if (!r) { said.push('vu'); return false; } const x = E.boostTestAdd(r, o.boost, o.key); if (x) { said.push(x.s); res = r; return true; } return false; } });
  S.start(); await until(() => S.live() && S.live().f, 40000); ok(S.live() && S.live().f && near(S.live().f.fps, real(), 0.05), 'partie sans Boost mesurée en direct ' + JSON.stringify(S.live() && S.live().f && S.live().f.fps) + ' / réels ' + real()); await wait(5000);
  const plein = await sample(45), un = plein.pct - vide.pct; await until(() => Date.now() - 0 && S._sess() && S._sess().samples.length >= 14, 40000); g.kill(); await wait(1500); S.stop(); await wait(300);
  ok(said.join() === 'vu,next' && E.boostTest().step === 'on', 'partie sans Boost retenue pour le test, aucun rapport ajouté : ' + said + ' ' + JSON.stringify(E.boostTest())); ok(res && res.pc && res.pc.win, 'version de Windows notée ' + JSON.stringify(res && res.pc));
  console.log('COÛT des mesures d’une partie : ' + un.toFixed(1) + ' % d’un cœur, soit ' + (un / N).toFixed(2) + ' % de ce processeur (' + N + ' cœurs) | sans mesure ' + vide.pct.toFixed(1) + ' %, avec ' + plein.pct.toFixed(1) + ' % | jeu : ' + vide.fps.toFixed(1) + ' puis ' + plein.fps.toFixed(1) + ' FPS'); ok(un < 25, 'mesures légères'); ok(near(plein.fps, vide.fps, 0.03), 'le jeu garde ses images par seconde');
  F.stopAll();
}
app.on('window-all-closed', () => {}); // le compteur détruit sa fenêtre entre deux parties : l'essai continue
app.whenReady().then(async () => { await ({ fenetres, charge, tache, mesure })[PART](); console.log(bad ? bad + ' échec(s)' : 'tout est bon'); setTimeout(() => app.exit(bad ? 1 : 0), 500); }).catch(e => { console.log('ERREUR', e.stack); app.exit(1); });
