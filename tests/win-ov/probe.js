/* Sonde 2 : images affichées, perte d'images sous charge, cas de fenêtres particuliers */
const { app, desktopCapturer } = require('electron');
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const D = process.env.ZLT || __dirname, G = path.join(D, 'zlgame-win64-shipping.exe');
const wait = ms => new Promise(r => setTimeout(r, ms));
const ps = c => { try { return execFileSync('powershell.exe', ['-NoProfile', '-Command', c], { encoding: 'utf8' }).trim(); } catch (e) { return 'ERR ' + e.message.slice(0, 200); } };
const real = () => { try { return fs.readFileSync(path.join(D, 'jeu.txt'), 'utf8'); } catch (e) { return '?'; } };
async function list(label) { const s = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } }); console.log('[' + label + '] ' + s.map(x => x.id.split(':')[1] + '=' + x.name.slice(-30)).join(' | ')); }
const PM = path.join(__dirname, '..', '..', 'build', 'presentmon', 'PresentMon.exe'); let k = 0;
async function pm(nm, args, prio, ms) {
  const S = 'ZLProbe' + (++k); let out = '', err = '', code = null; const c = spawn(PM, ['--exclude', 'dwm.exe', '--output_stdout', '--no_console_stats', '--session_name', S, '--stop_existing_session', ...args]); if (prio !== undefined) try { os.setPriority(c.pid, prio); } catch (e) {}
  c.on('exit', x => { code = x; }); c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { err += d; }); await wait(ms || 7000); const rl = real(), alive = code === null;
  try { execFileSync(PM, ['--session_name', S, '--terminate_existing_session'], { stdio: 'ignore' }); } catch (e) {} await wait(700);
  const L = out.split(/\r?\n/).filter(Boolean), H = (L[0] || '').split(','), g = L.filter(l => /zlgame/.test(l)).map(l => l.split(',')), ix = n => H.findIndex(h => h.toLowerCase() === n);
  const T = ix('timeinseconds') >= 0 ? ix('timeinseconds') : ix('timeinms'), mb = ix('msbetweenpresents'), dc = ix('msbetweendisplaychange'), md = ix('presentmode');
  const span = g.length > 1 ? (g[g.length - 1][T] - g[0][T]) * (ix('timeinseconds') >= 0 && ix('timeinms') < 0 ? 1 : 0.001) : 0;
  console.log('=== ' + nm + ' | réel ' + rl + ' | lignes/s ' + (span ? (g.length / span).toFixed(1) : '-') + ' | 1000/ms ' + (g.length ? (1000 * g.length / g.reduce((s, x) => s + +x[mb], 0)).toFixed(1) : '-') + ' | affichées ' + (dc >= 0 ? g.filter(x => +x[dc] > 0).length + '/' + g.length : 'n/a') + ' | mode ' + (md >= 0 && g[50] ? g[50][md] : 'n/a') + ' | actif ' + alive + ' | ' + err.replace(/\s+/g, ' ').slice(0, 300));
  if (args.includes('--track_frame_type')) { console.log(L[0]); console.log((g[100] || []).join(',')); }
}
app.whenReady().then(async () => {
  const g = spawn(G, ['ZL Jeu', '100', path.join(D, 'jeu.txt')], { stdio: 'ignore' }); await wait(2500);
  await pm('affichage + type', ['--no_track_gpu', '--no_track_input', '--track_frame_type']);
  await pm('v1 + affichage', ['--v1_metrics', '--no_track_gpu', '--no_track_input']);
  await pm('sans affichage', ['--no_track_gpu', '--no_track_input', '--no_track_display']);
  // Charge : jeu et brûleurs en priorité haute (comme avec le Boost), PresentMon plus bas ou plus haut
  try { os.setPriority(g.pid, os.constants.priority.PRIORITY_HIGH); } catch (e) {}
  const N = os.cpus().length, burn = Array.from({ length: N }, () => { const b = spawn('node', ['-e', 'for(;;){}'], { stdio: 'ignore' }); try { os.setPriority(b.pid, os.constants.priority.PRIORITY_HIGH); } catch (e) {} return b; });
  await wait(1500); const V = ['--v1_metrics', '--no_track_gpu', '--no_track_input', '--no_track_display'], P = os.constants.priority;
  await pm('CHARGE priorité basse (1.1.14)', V, P.PRIORITY_BELOW_NORMAL, 9000); await pm('CHARGE priorité au-dessus', V, P.PRIORITY_ABOVE_NORMAL, 9000); await pm('CHARGE priorité haute', V, P.PRIORITY_HIGH, 9000);
  burn.forEach(b => b.kill()); await wait(500);
  ps('(New-Object -ComObject Shell.Application).ToggleDesktop()'); await wait(1500); await list('bureau (Win+D)'); console.log('fps', real());
  ps('(New-Object -ComObject Shell.Application).ToggleDesktop()'); await wait(1500); await list('retour');
  ps('Start-Process ms-settings:'); await wait(5000); await list('Paramètres Windows'); ps('Start-Process notepad'); await wait(2500); await list('Bloc-notes');
  ps("$w=New-Object -ComObject WScript.Shell; $w.SendKeys('^{ESC}')"); await wait(1500); await list('menu Démarrer');
  g.kill(); app.quit();
}).catch(e => { console.log('ERREUR', e.stack); app.exit(1); });
