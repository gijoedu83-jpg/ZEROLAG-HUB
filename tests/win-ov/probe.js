/* Sonde : que voit-on sur un vrai Windows ? (ordre des fenêtres, coût, colonnes et images de PresentMon) */
const { app, desktopCapturer, BrowserWindow, screen } = require('electron');
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const D = process.env.ZLT || __dirname, G = path.join(D, 'zlgame-win64-shipping.exe'), O = path.join(D, 'autre.exe');
const wait = ms => new Promise(r => setTimeout(r, ms));
const ps = c => { try { return execFileSync('powershell.exe', ['-NoProfile', '-Command', c], { encoding: 'utf8' }).trim(); } catch (e) { return 'ERR ' + e.message.slice(0, 200); } };
async function list(label) { const t = process.hrtime.bigint(); const s = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 }, fetchWindowIcons: false }); const ms = Number(process.hrtime.bigint() - t) / 1e6; console.log('[' + label + '] ' + ms.toFixed(1) + ' ms : ' + s.map(x => x.id + '=' + x.name).join(' | ')); return s; }
app.whenReady().then(async () => {
  console.log('écrans', JSON.stringify(screen.getAllDisplays().map(d => [d.bounds, d.displayFrequency])));
  await list('avant');
  const run = (x, title, fps, out, ...a) => { const c = spawn(x, [title, String(fps), path.join(D, out), ...a], { stdio: 'inherit' }); return c; };
  const g = run(G, 'ZL Jeu', 100, 'jeu.txt'); await wait(3000); await list('jeu lancé');
  console.log('MainWindowHandle', ps('Get-Process -Id ' + g.pid + ' | ForEach-Object { "$($_.Id) $($_.MainWindowHandle) $($_.MainWindowTitle)" }'));
  const ov = new BrowserWindow({ width: 216, height: 166, x: 10, y: 10, frame: false, transparent: true, focusable: false, skipTaskbar: true, show: false, alwaysOnTop: true }); ov.setAlwaysOnTop(true, 'screen-saver'); ov.loadURL('data:text/html,<body style="background:red">x'); ov.showInactive(); await wait(800); await list('surcouche affichée');
  const o = run(O, 'Autre application', 30, 'autre.txt', '600', '400'); await wait(2000); await list('autre app devant');
  ps("$w=New-Object -ComObject WScript.Shell; $w.AppActivate(" + g.pid + ")"); await wait(1000); await list('retour jeu');
  ps('(New-Object -ComObject Shell.Application).MinimizeAll()'); await wait(1500); await list('Win+D'); console.log('jeu réduit, fps', fs.readFileSync(path.join(D, 'jeu.txt'), 'utf8'));
  ps('(New-Object -ComObject Shell.Application).UndoMinimizeALL()'); await wait(1500); await list('restauré');
  const PM = path.join(__dirname, '..', '..', 'build', 'presentmon', 'PresentMon.exe');
  for (const [nm, args] of [['v1 sans affichage (actuel)', ['--v1_metrics', '--no_track_gpu', '--no_track_input', '--no_track_display']], ['défaut + type d’image', ['--no_track_gpu', '--no_track_input', '--track_frame_type']], ['v1 avec affichage', ['--v1_metrics', '--no_track_gpu', '--no_track_input']]]) {
    let out = '', err = ''; const c = spawn(PM, ['--exclude', 'dwm.exe', '--output_stdout', '--no_console_stats', '--session_name', 'ZLProbe', '--stop_existing_session', ...args]); const t0 = Date.now(); let first = 0;
    c.stdout.on('data', d => { if (!first) first = Date.now() - t0; out += d; }); c.stderr.on('data', d => { err += d; }); await wait(9000);
    const cpu = ps("(Get-Process PresentMon).CPU"); execFileSync(PM, ['--session_name', 'ZLProbe', '--terminate_existing_session'], { stdio: 'ignore' }); await wait(800);
    const L = out.split(/\r?\n/).filter(Boolean), by = {}; L.slice(1).forEach(l => { const k = l.split(',').slice(0, 3).join(','); by[k] = (by[k] || 0) + 1; });
    console.log('=== ' + nm + ' : 1re sortie ' + first + ' ms, processeur ' + cpu + ' s, réel ' + fs.readFileSync(path.join(D, 'jeu.txt'), 'utf8')); console.log(L[0]); console.log(L.filter(l => /zlgame/.test(l)).slice(200, 204).join('\n')); console.log(JSON.stringify(by), err.slice(0, 400));
  }
  g.kill(); o.kill(); app.quit();
}).catch(e => { console.log('ERREUR', e.stack); app.exit(1); });
