/* Sonde 2 : images affichées, perte d'images sous charge, cas de fenêtres particuliers */
const { app, desktopCapturer } = require('electron');
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const D = process.env.ZLT || __dirname, G = path.join(D, 'zlgame-win64-shipping.exe');
const wait = ms => new Promise(r => setTimeout(r, ms));
const ps = c => { try { return execFileSync('powershell.exe', ['-NoProfile', '-Command', c], { encoding: 'utf8' }).trim(); } catch (e) { return 'ERR ' + e.message.slice(0, 200); } };
const real = () => { try { return fs.readFileSync(path.join(D, 'jeu.txt'), 'utf8'); } catch (e) { return '?'; } };
async function list(label) { const s = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } }); console.log('[' + label + '] ' + s.map(x => x.id.split(':')[1] + '=' + x.name.slice(-30)).join(' | ')); }
const PM = path.join(__dirname, '..', '..', 'build', 'presentmon', 'PresentMon.exe'); let k = 0, X = ['--exclude', 'dwm.exe'];
async function pm(nm, args, prio, ms) {
  const S = 'ZLProbe' + (++k); let out = '', err = '', code = null; const c = spawn(PM, [...X, '--output_stdout', '--no_console_stats', '--session_name', S, '--stop_existing_session', ...args]); if (prio !== undefined) try { os.setPriority(c.pid, prio); } catch (e) {}
  c.on('exit', x => { code = x; }); c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { err += d; }); await wait(ms || 7000); const rl = real(), alive = code === null;
  try { execFileSync(PM, ['--session_name', S, '--terminate_existing_session'], { stdio: 'ignore' }); } catch (e) {} await wait(700);
  const L = out.split(/\r?\n/).filter(Boolean), H = (L[0] || '').split(','), g = L.filter(l => /zlgame/.test(l)).map(l => l.split(',')), ix = n => H.findIndex(h => h.toLowerCase() === n);
  const T = ix('timeinseconds') >= 0 ? ix('timeinseconds') : ix('timeinms'), mb = ix('msbetweenpresents'), dc = ix('msbetweendisplaychange'), md = ix('presentmode');
  const span = g.length > 1 ? (g[g.length - 1][T] - g[0][T]) * (ix('timeinseconds') >= 0 && ix('timeinms') < 0 ? 1 : 0.001) : 0;
  console.log('=== ' + nm + ' | réel ' + rl + ' | lignes/s ' + (span ? (g.length / span).toFixed(1) : '-') + ' | 1000/ms ' + (g.length ? (1000 * g.length / g.reduce((s, x) => s + +x[mb], 0)).toFixed(1) : '-') + ' | affichées ' + (dc >= 0 ? g.filter(x => +x[dc] > 0).length + '/' + g.length : 'n/a') + ' | mode ' + (md >= 0 && g[50] ? g[50][md] : 'n/a') + ' | actif ' + alive + ' | ' + err.replace(/\s+/g, ' ').slice(0, 300));
  if (args.includes('--track_frame_type')) { console.log(L[0]); console.log((g[100] || []).join(',')); }
}
const PART = process.env.PART || 'fenetres';
app.whenReady().then(async () => {
  const g = spawn(G, ['ZL Jeu', '100', path.join(D, 'jeu.txt')], { stdio: 'ignore' }); await wait(2500);
  const P = os.constants.priority, V = ['--v1_metrics', '--no_track_gpu', '--no_track_input', '--no_track_display'];
  if (PART === 'affichage') {
    X = []; await pm('affichage sans --exclude', ['--v1_metrics', '--no_track_gpu', '--no_track_input']); await pm('réglages par défaut', []); await pm('type d’image sans --exclude', ['--track_frame_type']);
  } else if (PART === 'charge') {
    try { os.setPriority(g.pid, P.PRIORITY_HIGH); } catch (e) {}
    const N = os.cpus().length; console.log('coeurs', N);
    const burn = Array.from({ length: N }, () => { const b = spawn('node', ['-e', 'for(;;){}'], { stdio: 'ignore' }); try { os.setPriority(b.pid, P.PRIORITY_NORMAL); } catch (e) {} return b; }); await wait(1500);
    await pm('CHARGE normale, PresentMon sous la normale', V, P.PRIORITY_BELOW_NORMAL, 9000); await pm('CHARGE normale, PresentMon normal', V, undefined, 9000); await pm('CHARGE normale, PresentMon au-dessus', V, P.PRIORITY_ABOVE_NORMAL, 9000);
    burn.forEach(b => b.kill());
  } else {
    const T = c => ps('(New-Object -ComObject Shell.Application).' + c);
    await list('jeu'); T('ToggleDesktop()'); await wait(1500); await list('bureau (Win+D)'); console.log('fps', real());
    T('ToggleDesktop()'); await wait(1500); await list('retour');
    ps('Start-Process notepad'); await wait(2500); await list('Bloc-notes');
    ps('Start-Process ms-settings:'); await wait(5000); await list('Paramètres Windows');
    ps("$w=New-Object -ComObject WScript.Shell; [void]$w.AppActivate(" + g.pid + ")"); await wait(1000); await list('retour jeu');
    ps("$w=New-Object -ComObject WScript.Shell; $w.SendKeys('^{ESC}')"); await wait(1500); await list('menu Démarrer');
  }
  g.kill(); app.quit(); setTimeout(() => process.exit(0), 1500);
}).catch(e => { console.log('ERREUR', e.stack); app.exit(1); });
