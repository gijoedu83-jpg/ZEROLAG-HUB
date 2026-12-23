/* La vraie app sur un vrai Windows, dans un dossier de données à part : déplacement de la fenêtre à la souris, boutons du bandeau,
 * taille et place retrouvées au lancement suivant, chaque page ouverte et photographiée. PHASE=1 puis PHASE=2 (même dossier ZLT). */
const { app, BrowserWindow, screen } = require('electron'), { execFile } = require('child_process'), fs = require('fs'), path = require('path');
const D = process.env.ZLT, IMG = path.join(D, 'img'), P = process.env.PHASE || '1'; fs.mkdirSync(IMG, { recursive: true }); app.setPath('userData', path.join(D, 'donnees'));
const wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'ÉCHEC  ') + m); if (!c) bad++; };
const U = "Add-Type -Name U -Namespace Z -MemberDefinition '[DllImport(\"user32.dll\")] public static extern bool SetCursorPos(int x,int y); [DllImport(\"user32.dll\")] public static extern void mouse_event(uint f,uint x,uint y,uint d,int e); [DllImport(\"user32.dll\")] public static extern bool SetProcessDPIAware();'; [void][Z.U]::SetProcessDPIAware();";
const mouse = c => new Promise(r => { const f = path.join(D, 'souris.ps1'); fs.writeFileSync(f, U.replace(/\\"/g, '"') + c); execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', f], { encoding: 'utf8' }, (e, o, er) => { if (e) console.log('souris : ' + String(er || e.message).slice(0, 300)); r(); }); });
const drag = (x, y, dx, dy) => { let c = '[void][Z.U]::SetCursorPos(' + x + ',' + y + '); Start-Sleep -m 200; [Z.U]::mouse_event(2,0,0,0,0); Start-Sleep -m 150;'; for (let i = 1; i <= 8; i++) c += '[void][Z.U]::SetCursorPos(' + Math.round(x + dx * i / 8) + ',' + Math.round(y + dy * i / 8) + '); Start-Sleep -m 40;'; return mouse(c + 'Start-Sleep -m 150; [Z.U]::mouse_event(4,0,0,0,0)'); };
const click = (x, y) => mouse('[void][Z.U]::SetCursorPos(' + x + ',' + y + '); Start-Sleep -m 200; [Z.U]::mouse_event(2,0,0,0,0); Start-Sleep -m 60; [Z.U]::mouse_event(4,0,0,0,0)');
setTimeout(() => { console.log('ÉCHEC  délai dépassé'); app.exit(1); }, 230000);
require('../../src/main/main.js');
(async () => {
  await app.whenReady(); let w; for (let i = 0; i < 120 && !(w = BrowserWindow.getAllWindows()[0]); i++) await wait(250);
  if (!w) { console.log('ÉCHEC  aucune fenêtre'); return app.exit(1); }
  const errs = []; w.webContents.on('console-message', (e, l, m) => { const lv = e && e.level || l, t = e && e.message || m; if (lv === 'error' || lv === 3) errs.push(String(t).slice(0, 200)); });
  const js = c => w.webContents.executeJavaScript(c), shot = async n => fs.writeFileSync(path.join(IMG, P + '-' + n + '.png'), (await w.webContents.capturePage()).toPNG());
  for (let i = 0; i < 80 && !(w.isVisible() && await js("!!document.querySelector('#mainNav button') && (!document.querySelector('#intro') || document.querySelector('#intro').classList.contains('out'))").catch(() => false)); i++) await wait(500);
  await wait(1500); const a = screen.getPrimaryDisplay(), k = a.scaleFactor, wa = a.workArea, b0 = w.getBounds(); console.log('écran ' + JSON.stringify(a.bounds) + ' utile ' + JSON.stringify(wa) + ' échelle ' + k + ' fenêtre ' + JSON.stringify(b0));
  const pt = async s => { const r = await js('(r => [r.left + r.width / 2, r.top + r.height / 2])(document.querySelector(' + JSON.stringify(s) + ').getBoundingClientRect())'), b = w.getContentBounds(); return [Math.round((b.x + r[0]) * k), Math.round((b.y + r[1]) * k)]; };
  if (P === '1') {
    { const s = JSON.parse(fs.readFileSync(path.join(D, 'donnees', 'zerolag.json'), 'utf8')).settings || {}; ok(s.autoBoost === true, 'toute première ouverture : Boost automatique activé'); }
    { const { powerSaveBlocker } = require('electron'), A = require('../../src/main/awake').create(powerSaveBlocker), req = () => new Promise(r => execFile('powercfg.exe', ['/requests'], { encoding: 'utf8' }, (e, o) => r(/DISPLAY:\s*\r?\n\[PROCESS\][^\n]*electron\.exe/i.test(String(o))))); // demande vue par Windows lui-même
      const r0 = await req(); A.set(true); await wait(400); const r1 = await req(); A.set(false); await wait(400); const r2 = await req(); ok(!r0 && r1 && !r2, 'écran gardé allumé pendant la partie, puis rendu à Windows ' + [r0, r1, r2]); }
    ok(b0.width <= wa.width && b0.height <= wa.height && b0.x >= wa.x && b0.y >= wa.y, 'premier lancement : la fenêtre tient dans l’écran');
    w.setBounds({ x: wa.x + 4, y: wa.y + 4, width: 1000, height: 600 }); await wait(500); w.focus();
    const g = async (n, s, dx, dy) => { const p0 = w.getBounds(), q = typeof s === 'string' ? await pt(s) : [Math.round((p0.x + s[0]) * k), Math.round((p0.y + s[1]) * k)]; await drag(q[0], q[1], dx, dy); await wait(400); const p = w.getBounds(); return [n, Math.round((p.x - p0.x) * k), Math.round((p.y - p0.y) * k)]; };
    const see = ([n, x, y], moved, dx, dy) => ok(moved ? Math.abs(x - dx) <= 12 && Math.abs(y - dy) <= 12 : !x && !y, n + ' : ' + (x || y ? 'fenêtre déplacée de ' + x + ', ' + y : 'fenêtre immobile'));
    see(await g('saisie du bandeau (accueil)', [520, 26], 14, 60), true, 14, 60);
    await js("document.querySelector('[data-tab=optim]').click()"); await wait(900);
    see(await g('saisie du bandeau (avec sous-menus)', [775, 26], -10, -40), true, -10, -40);
    see(await g('saisie d’un onglet de gauche', '#mainNav [data-tab=pc]', 30, 30), false);
    await click(...await pt('#mainNav [data-tab=jeux]')); await wait(900); ok(await js("document.body.dataset.tab") === 'jeux', 'clic réel sur l’onglet Jeux');
    await click(...await pt('#subNav [data-sub=boost]')); await wait(900); ok(await js("document.querySelector('#subNav .on').dataset.sub") === 'boost', 'clic réel sur le sous-menu Boost');
    await click(...await pt('#searchBox')); await wait(700); ok(await js("document.querySelector('#searchBox').classList.contains('open')"), 'clic réel sur la recherche'); await js("document.querySelector('#search').value = ''; document.querySelector('#search').blur(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))"); await wait(400);
    // Recherche, vrais clics : utilisable juste après un choix ; un clic dans la zone de déplacement ferme les propositions, puis la fenêtre se déplace de nouveau
    const vide = async c => { const r = await js("(() => { const b = document.querySelector('#searchBox').getBoundingClientRect(), n = [...document.querySelectorAll('#subNav button')].pop(), g = n ? n.getBoundingClientRect().right : 100, d = document.querySelector('[data-win]').getBoundingClientRect().left; return [" + (c ? '(b.right + d) / 2' : '(g + b.left) / 2') + ', 26]; })()'), b = w.getContentBounds(); return [Math.round((b.x + r[0]) * k), Math.round((b.y + r[1]) * k)]; }, liste = () => js("!!document.querySelector('#wish')");
    const recherche = async n => { await click(...await pt('#searchBox')); await wait(600); await click(...await pt('#wish [data-go="entretien:reparation"]')); await wait(900); ok(await js("document.querySelector('#subNav .on').dataset.sub") === 'reparation' && !await liste(), n + ' : proposition choisie');
      for (const c of [0, 1]) { await click(...await pt('#searchBox')); await wait(600); const o = await liste(); await click(...await vide(c)); await wait(600); ok(o && !await liste(), n + ' : ' + (o ? 'fermée par un clic en haut à ' + (c ? 'droite' : 'gauche') : 'ne se rouvre pas')); } };
    await recherche('recherche'); see(await g('saisie du bandeau après la recherche', [600, 26], 12, 30), true, 12, 30);
    await click(...await pt('.gear')); await wait(900); ok(await js("document.body.dataset.tab") === 'reglages', 'clic réel sur Réglages');
    w.setBounds({ x: wa.x, y: wa.y, width: Math.min(1240, wa.width), height: Math.min(860, wa.height) }); await wait(700); await click(...await pt('#searchBox')); await wait(700); ok(await js("document.querySelector('#searchBox').classList.contains('open')"), 'clic réel sur la recherche, fenêtre large ' + w.getBounds().width); await js("document.querySelector('[data-tab=accueil]').click()"); await wait(700); await recherche('recherche, fenêtre large'); await js("document.querySelector('[data-tab=accueil]').click()"); await wait(700);
    await click(...await pt('[data-win=max]')); await wait(900); ok(w.isMaximized(), 'bouton Agrandir'); await shot('plein-ecran'); await click(...await pt('[data-win=max]')); await wait(900); ok(!w.isMaximized(), 'bouton Restaurer');
    const pages = await js("ZL_CATALOG.TABS.flatMap(t => t.subs.map(s => t.id + ':' + s.id))"); ok(pages.length === 17, pages.length + ' pages');
    for (const p of pages) { await js("(() => { const b = document.createElement('button'); b.dataset.go = '" + p + "'; document.body.appendChild(b); b.click(); b.remove(); })()"); await wait(p === 'entretien:pilotes' || p === 'pc:moniteur' ? 5000 : 2200); const o = await js("(v => [v.scrollWidth - v.clientWidth, v.textContent.length])(document.querySelector('#view'))"); if (o[0] > 0 || o[1] < 80) ok(false, p + ' : ' + JSON.stringify(o)); await shot(p.replace(':', '-')); }
    // Jeux Riot : lancés par un raccourci qui porte leurs options
    { const { shell } = require('electron'), out = path.join(D, 'riot.txt'), js2 = path.join(D, 'riot.js'), lnk = path.join(D, 'jeu-riot.lnk'); fs.writeFileSync(js2, 'require("fs").writeFileSync(' + JSON.stringify(out) + ', process.argv.slice(2).join(" "))');
      for (const x of ['valorant', 'league_of_legends']) { try { fs.unlinkSync(out); } catch (e) {} const a = '--launch-product=' + x + ' --launch-patchline=live', nd = require('child_process').execFileSync('where.exe', ['node']).toString().split(/\r?\n/)[0]; const made = shell.writeShortcutLink(lnk, 'create', { target: nd, args: '"' + js2 + '" ' + a, cwd: D }), er = await shell.openPath(lnk); for (let i = 0; i < 40 && !fs.existsSync(out); i++) await wait(250); await wait(200); ok(made && !er && fs.existsSync(out) && fs.readFileSync(out, 'utf8') === a, 'lancement par le client Riot : ' + x + ' ' + er); } }
    ok(!errs.length, 'aucune erreur dans l’interface ' + errs.slice(0, 3).join(' | '));
    w.setBounds({ x: wa.x + 9, y: wa.y + 33, width: 1008, height: 640 }); await wait(900); const z = w.getBounds(); fs.writeFileSync(path.join(D, 'attendu.json'), JSON.stringify(z)); console.log('laissée à ' + JSON.stringify(z));
  } else {
    const z = JSON.parse(fs.readFileSync(path.join(D, 'attendu.json'), 'utf8')); ok(['x', 'y', 'width', 'height'].every(n => Math.abs(z[n] - b0[n]) <= 1), 'relance : même place et même taille ' + JSON.stringify(b0)); await shot('relance');
    ok(!errs.length, 'aucune erreur dans l’interface ' + errs.slice(0, 3).join(' | '));
  }
  console.log(bad ? bad + ' échec(s)' : 'fenêtre : tout réussi'); app.exit(bad ? 1 : 0);
})().catch(e => { console.log('ÉCHEC  ' + e.stack); app.exit(1); });
