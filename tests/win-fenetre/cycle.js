/* Vie de l'app sur un vrai Windows : ouverture, réduction, mise en icône, mémoire rendue, réouverture à froid, fermeture totale, relance pendant la
 * fermeture ; mesures de l'Accueil et du Moniteur, fenêtre ouverte puis en arrière-plan.
 * PHASE=a (ouverture normale), b (lancée avec Windows, --hidden), fin (contrôle après fermeture, avec node). */
const fs = require('fs'), path = require('path'), { execFile, spawn } = require('child_process');
const D = path.join(process.env.ZLT, 'cycle'), P = process.env.PHASE, T0 = Date.now(), J = path.join(D, 'donnees', 'zerolag.json'), RE = path.join(D, 'relance.txt'), ATT = path.join(D, 'attend.txt');
fs.mkdirSync(D, { recursive: true });
let bad = 0; const ok = (c, m, x) => { console.log((c ? 'OK     ' : 'ÉCHEC  ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; }, wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms, step) => { const e = Date.now() + ms; for (;;) { let v = null; try { v = await f(); } catch (x) {} if (v) return v; if (Date.now() > e) return v; await wait(step || 200); } };
const PSX = c => new Promise(r => execFile('powershell.exe', ['-NoProfile', '-Command', c], { encoding: 'utf8', maxBuffer: 1e7 }, (e, o) => r(String(o || '').trim())));

if (P === 'fin') (async () => {
  const m = await until(() => fs.existsSync(RE) && fs.readFileSync(RE, 'utf8'), 30000); ok(/^relancée/.test(m), 'rouverte pendant sa fermeture : l’app repart toute seule', m);
  const d = JSON.parse(fs.readFileSync(J, 'utf8')); ok(!d.boostState, 'fermeture totale pendant un Boost : tout est rendu', d.boostState); await wait(3000);
  const left = JSON.parse(await PSX('ConvertTo-Json -Compress @(Get-CimInstance Win32_Process | Where-Object { $_.Name -match \'electron|PresentMon\' -or ($_.Name -eq \'powershell.exe\' -and $_.ProcessId -ne $PID -and $_.CommandLine -match \'GPUPerformanceCounters\') } | ForEach-Object { $_.Name })') || '[]'); ok(!left.length, 'fermeture totale : plus aucun programme de l’app', left);
  d.settings.tray = true; fs.writeFileSync(J, JSON.stringify(d)); // la suite repart avec l'icône près de l'horloge
  process.exit(bad ? 1 : 0);
})();
else (() => {
  const { app, BrowserWindow } = require('electron'); app.setPath('userData', path.join(D, P === 'e' ? 'ech' + process.pid : 'donnees'));
  if (fs.existsSync(ATT) && !process.env.ZL_SECOND && process.argv.every(a => a !== '--hidden')) { fs.unlinkSync(ATT); app.whenReady().then(() => { fs.writeFileSync(RE, 'relancée ' + JSON.stringify(process.argv.slice(1))); app.exit(0); }); }
  else {
    const second = (...a) => spawn(process.execPath, [process.argv[1], ...a], { env: Object.assign({}, process.env, { ZL_SECOND: '1' }), stdio: 'ignore', detached: true }).unref();
    require('../../src/main/main.js');
    if (process.env.ZL_SECOND) { app.whenReady().then(() => { fs.writeFileSync(RE, 'relancée (verrou déjà libre)'); app.exit(0); }); return; } // première app déjà fermée
    setTimeout(() => { console.log('ÉCHEC  délai dépassé'); app.exit(1); }, 290000);
    const wins = () => BrowserWindow.getAllWindows(), main = () => wins().find(w => !w.isDestroyed() && /index\.html/.test(w.webContents.getURL())), js = c => main().webContents.executeJavaScript(c);
    const go = p => js("(() => { const b = document.createElement('button'); b.dataset.go = '" + p + "'; document.body.appendChild(b); b.click(); b.remove(); })()"), call = (m, ...a) => js('zlBridge.call(' + [m, ...a].map(x => JSON.stringify(x)).join() + ')');
    const isReady = () => js("document.documentElement.dataset.ready === '1' && (i => !i || i.classList.contains('out'))(document.querySelector('#intro'))");
    /* Programmes enfants : PowerShell de mesure, et temps processeur total de l'app (elle + ses enfants), en secondes. */
    const kids = async () => { const l = JSON.parse(await PSX('<#ZLCYCLE#> ConvertTo-Json -Compress @(Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -eq ' + process.pid + ' -or $_.ParentProcessId -eq ' + process.pid + ' } | ForEach-Object { @{i=$_.ProcessId;n=$_.Name;c=[string]$_.CommandLine;m=[int64]$_.WorkingSetSize;t=([double]$_.KernelModeTime+[double]$_.UserModeTime)/1e7} })')).filter(x => !/ZLCYCLE/.test(x.c)); return { ps: l.filter(x => /powershell/i.test(x.n) && /while\(\$true\)/.test(x.c)), all: l, mb: Math.round(l.reduce((a, x) => a + x.m, 0) / 1048576) }; };
    const cost = async (n, ms) => { const a = await kids(), t = Date.now(); await wait(ms); const b = await kids(), s = (Date.now() - t) / 1000; let c = 0; for (const x of b.all) { const o = a.all.find(y => y.i === x.i); c += x.t - (o ? o.t : 0); } const pct = c / s / require('os').cpus().length * 100; console.log('       ' + n + ' : processeur ' + pct.toFixed(2) + ' %, mémoire ' + b.mb + ' Mo, ' + b.all.length + ' programmes'); return pct; };
    const num = async s => js('[...document.querySelectorAll(' + JSON.stringify(s) + ')].map(x => x.textContent)');
    (async () => {
      await app.whenReady();
      if (P === 'e') { // écran agrandi par Windows (150 %, 200 %) : fenêtre entière à l'écran, rien de coupé
        ok(await until(isReady, 60000), 'app prête'); const { screen } = require('electron'), a = screen.getPrimaryDisplay(), w = main(), b = w.getBounds(), css = await js('[innerWidth, innerHeight]'); console.log('       écran ' + a.workArea.width + ' × ' + a.workArea.height + ' à ' + a.scaleFactor * 100 + ' %, fenêtre ' + b.width + ' × ' + b.height + ', interface ' + css.join(' × '));
        ok(b.width <= a.workArea.width + 2 && b.height <= a.workArea.height + 2 && b.x >= a.workArea.x && b.y >= a.workArea.y, 'fenêtre entière dans l’écran', [b, a.workArea]); ok(css[0] >= 990, 'interface à sa largeur minimale ou plus', css); // 2 px : arrondi de Windows
        const big = a.workArea.width > 2100, z = () => w.webContents.getZoomFactor(); if (big) { // grand écran : interface agrandie avec la fenêtre
          ok(Math.abs(z() - 1) < .01, 'fenêtre ordinaire : taille normale', z()); w.maximize(); await wait(1200); const [cw, ch] = w.getContentSize(), v = await js('[innerWidth, innerHeight]'); console.log('       agrandie : ' + cw + ' × ' + ch + ', interface à ' + Math.round(z() * 100) + ' %, soit ' + v.join(' × ')); ok(z() >= 1.2 && z() <= 1.76, 'interface agrandie', z()); ok(v[0] >= 1800 && v[1] >= 1000, 'toujours plus de place qu’en 1080p', v); css.splice(0, 2, ...v);
        }
        for (const g of ['accueil:accueil', 'jeux:surcouche', 'optim:windows', 'entretien:reparation'].concat(big ? ['jeux:jeux', 'jeux:boost', 'optim:demarrage', 'optim:services', 'entretien:nettoyage', 'entretien:disques', 'pc:moniteur', 'pc:infos', 'reglages:reglages'] : [])) { await go(g); await wait(900); ok(!(await js('document.documentElement.scrollWidth > innerWidth + 1')), g + ' : rien hors de la fenêtre'); fs.mkdirSync(path.join(process.env.ZLT, 'img'), { recursive: true }); fs.writeFileSync(path.join(process.env.ZLT, 'img', 'ech' + a.scaleFactor + '-' + g.replace(':', '-') + '.png'), (await w.webContents.capturePage()).toPNG()); }
        const c = await js("(() => { const r = document.querySelector('#cta').getBoundingClientRect(); return [r.right, r.bottom]; })()"); ok(c[0] <= css[0] + 1 && c[1] <= css[1] + 1, 'bouton Boost entièrement visible', c); if (big) { w.unmaximize(); await wait(1200); ok(Math.abs(z() - 1) < .01, 'taille normale retrouvée', z()); } console.log(bad ? bad + ' échec(s)' : 'cycle e : tout réussi'); app.exit(bad ? 1 : 0); return;
      }
      if (P === 'a') {
        const w0 = await until(() => main() && main().isVisible() && main(), 20000, 50), tv = Date.now() - T0; ok(w0, 'fenêtre affichée en ' + tv + ' ms'); const early = !(await isReady().catch(() => false)); ok(early, 'fenêtre visible (logo) avant la fin de la préparation');
        ok(await until(isReady, 60000), 'app prête en ' + (Date.now() - T0) + ' ms');
        // Accueil : quatre mesures, courbes qui avancent
        const val = await until(async () => { const v = await num('#mini b'); return v.length === 4 && !/…/.test(v.slice(0, 2).join('')) && v; }, 15000); ok(val, 'Accueil : processeur et mémoire mesurés', await num('#mini b')); console.log('       ' + (val || []).join(' | '));
        const p1 = await num('#mini b'), d1 = await js("[...document.querySelectorAll('#mini .sp-l')].map(x => x.getAttribute('d')).join()"); await wait(4000); const d2 = await js("[...document.querySelectorAll('#mini .sp-l')].map(x => x.getAttribute('d')).join()"); ok(d1 && d1 !== d2, 'Accueil : les courbes avancent', p1);
        // Justesse : valeur affichée comparée au compteur de Windows, PC chargé sur la moitié de ses cœurs
        const burn = []; for (let i = 0; i < Math.ceil(require('os').cpus().length / 2); i++) burn.push(spawn(process.env.NODE_EXE || 'node', ['-e', 'const t=Date.now();while(Date.now()-t<16000);'], { stdio: 'ignore' })); await wait(2500);
        const shown = []; const ref = PSX('(Get-Counter \'\\Processor(_Total)\\% Processor Time\' -SampleInterval 1 -MaxSamples 6 | ForEach-Object { $_.CounterSamples[0].CookedValue } | Measure-Object -Average).Average.ToString([Globalization.CultureInfo]::InvariantCulture)'); for (let i = 0; i < 7; i++) { shown.push(parseInt((await num('#mini b'))[0], 10)); await wait(1000); }
        const av = shown.reduce((a, b) => a + b, 0) / shown.length, rf = parseFloat(await ref); ok(Math.abs(av - rf) < 20, 'Accueil : processeur affiché ' + av.toFixed(0) + ' %, Windows ' + rf.toFixed(0) + ' %', shown); burn.forEach(b => { try { b.kill(); } catch (e) {} });
        // Moniteur
        await go('pc:moniteur'); const tm = Date.now(); const rows = await until(async () => (await num('.mon-r:not(.wait) .mon-n b')).length > 2 && num('.mon-r:not(.wait) .mon-n b'), 40000); ok(rows, 'Moniteur : applications listées en ' + (Date.now() - tm) + ' ms'); console.log('       ' + (rows || []).slice(0, 6).join(' | '));
        const g1 = await js("document.querySelector('.gauges').textContent + document.querySelector('.mon').textContent"); await wait(6000); ok(g1 !== await js("document.querySelector('.gauges').textContent + document.querySelector('.mon').textContent"), 'Moniteur : valeurs actualisées'); await cost('Moniteur ouvert', 8000);
        await go('accueil:accueil'); await wait(1500); { const k = await kids(); ok(k.ps.length <= 2, 'une seule mesure de chaque sorte', k.ps.length); } const ca = await cost('Accueil ouvert', 8000);
        // Réduction dans la barre des tâches : plus aucune mesure ; statuts relus au retour
        const w = main(); await go('optim:windows:mouseAccel'); await wait(1500); const sw = "[...document.querySelectorAll('[data-tw=mouseAccel]')].some(x => x.classList.contains('on'))", before = await js(sw); ok(await js("!!document.querySelector('[data-tw=mouseAccel]')"), 'réglage trouvé'); await go('accueil:accueil'); await wait(1200);
        w.minimize(); await wait(800); ok(await js('document.hidden'), 'réduite : l’interface se sait cachée'); const h1 = await js("document.querySelector('#mini').textContent"); await PSX("$k='HKCU:\\Control Panel\\Mouse'; foreach($n in 'MouseSpeed','MouseThreshold1','MouseThreshold2'){ Set-ItemProperty $k $n " + (before ? "$(if($n -eq 'MouseSpeed'){'1'}elseif($n -eq 'MouseThreshold1'){'6'}else{'10'})" : "'0'") + ' }');
        await wait(24000); { const k = await kids(); ok(!k.ps.length, 'réduite : mesures arrêtées', k.ps.map(x => (x.c.match(/Get-CimInstance Win32_\w+/) || [x.c.slice(0, 200)])[0])); } ok(h1 === await js("document.querySelector('#mini').textContent"), 'réduite : affichage en pause'); const cr = await cost('Réduite', 10000); ok(cr < 1.5, 'réduite : moins de 1,5 % du processeur ' + cr.toFixed(2));
        w.restore(); await wait(3500); ok(h1 !== await js("document.querySelector('#mini').textContent"), 'restaurée : mesures reprises'); await go('optim:windows:mouseAccel'); ok(await until(async () => (await js(sw)) !== before, 8000), 'restaurée : réglage changé dehors, statut à jour');
        // Affichage planté : fenêtre refaite
        main().webContents.forcefullyCrashRenderer(); await wait(1500); ok(await until(isReady, 30000) && main().isVisible(), 'affichage planté : la fenêtre revient');
        // Fermeture = icône près de l'horloge, puis mémoire rendue
        const m0 = (await kids()).mb; const b = main(); b.close(); await wait(600); ok(!b.isDestroyed() && !b.isVisible(), 'fermée : cachée, prête à revenir'); ok(await until(() => b.isDestroyed(), 15000), 'cachée depuis un moment : fenêtre libérée'); await wait(21000);
        const k = await kids(); ok(!main() && !k.all.some(x => /--type=renderer/.test(x.c)) && !k.ps.length, 'en arrière-plan : ni affichage ni mesure', k.all.map(x => x.n + ' ' + (x.c.match(/--type=\w+|Get-CimInstance Win32_\w+/) || [''])[0])); console.log('       mémoire : ' + m0 + ' Mo fenêtre ouverte, ' + k.mb + ' Mo en arrière-plan'); const cf = await cost('Arrière-plan', 10000); ok(cf < 1.5, 'arrière-plan : moins de 1,5 % du processeur ' + cf.toFixed(2)); ok(k.mb < m0, 'mémoire rendue');
        // Réouverture à froid par le raccourci (seconde ouverture de l'app)
        const tr = Date.now(); second(); ok(await until(() => main() && main().isVisible(), 15000, 50), 'raccourci : fenêtre rouverte en ' + (Date.now() - tr) + ' ms (lancement du raccourci compris)'); ok(await until(isReady, 5000, 50), 'réouverture à froid : app affichée en ' + (Date.now() - tr) + ' ms, sans attendre le logo'); ok(await until(async () => !/…/.test((await num('#mini b')).slice(0, 2).join('')), 6000), 'réouverture : mesures de l’Accueil présentes'); ok(wins().filter(x => /index\.html/.test(x.webContents.getURL())).length === 1, 'une seule fenêtre');
        // Fermeture totale pendant un Boost, app rouverte aussitôt
        await call('boost', true); ok(JSON.parse(fs.readFileSync(J, 'utf8')).boostState, 'Boost actif avant la fermeture'); await call('settings', { tray: false }); app.on('will-quit', () => { console.log(bad ? bad + ' échec(s)' : 'cycle a : tout réussi'); process.exitCode = bad ? 1 : 0; if (bad) app.exit(1); });
        fs.writeFileSync(ATT, '1'); main().close(); second(); await wait(30000); ok(false, 'l’app ne s’est pas fermée'); app.exit(1);
      } else {
        // Lancée avec Windows : rien à l'écran ; raccourci cliqué pendant le démarrage : la fenêtre arrive quand même
        ok(!wins().length, 'lancée avec Windows : aucune fenêtre'); if (process.env.TOT === '1') { second(); ok(await until(() => main() && main().isVisible(), 25000, 100), 'raccourci pendant le démarrage : fenêtre affichée en ' + (Date.now() - T0) + ' ms'); ok(await until(isReady, 40000), 'app prête'); }
        else { await wait(28000); ok(!main(), 'lancée avec Windows : toujours aucune fenêtre'); const k = await kids(); ok(!k.ps.length, 'aucune mesure en continu', k.ps.length); console.log('       mémoire : ' + k.mb + ' Mo'); const c = await cost('Lancée avec Windows', 10000); ok(c < 1.5, 'moins de 1,5 % du processeur ' + c.toFixed(2)); }
        console.log(bad ? bad + ' échec(s)' : 'cycle b : tout réussi'); app.exit(bad ? 1 : 0);
      }
    })().catch(e => { console.log('ÉCHEC  ' + e.stack); app.exit(1); });
  }
})();
