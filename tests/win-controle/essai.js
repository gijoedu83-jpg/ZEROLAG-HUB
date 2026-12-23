/* ZeroLag face au Contrôle intelligent des applications de Windows 11, reproduit par la règle d'exemple de Microsoft (prep.ps1). Machine d'essai jetable seulement.
 * Règle a : fichiers publiés, sans signature. Règle b : la même, avec un éditeur d'essai reconnu et nos fichiers signés. Mesure, sans verdict de réussite. */
'use strict';
const fs = require('fs'), path = require('path'), { execFile, spawn } = require('child_process');
const T = process.env.ZLC, ids = JSON.parse(fs.readFileSync(path.join(T, 'ids.json'), 'utf8').replace(/^\uFEFF/, '')), PORT = 9417, S = path.join(process.env.SystemRoot, 'System32');
const t0 = Date.now(), say = m => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4) + ' s ' + m), wait = ms => new Promise(r => setTimeout(r, ms));
const run = (f, a, ms) => new Promise(r => execFile(f, a, { encoding: 'utf8', maxBuffer: 3e7, timeout: ms || 60000 }, (e, o, x) => r({ code: e ? e.code : 0, out: String(o || '') + String(x || '') })));
const ps = c => run(path.join(S, 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', c]);
const citool = a => run(path.join(S, 'CiTool.exe'), [...a, '-json']);
let since = new Date().toISOString();
async function blocked() { // fichiers refusés par Windows depuis le dernier relevé
  const r = await run(path.join(S, 'wevtutil.exe'), ['qe', 'Microsoft-Windows-CodeIntegrity/Operational', '/f:xml', '/q:*[System[(EventID=3077 or EventID=3033 or EventID=8040) and TimeCreated[@SystemTime>=\'' + since + '\']]]']); since = new Date().toISOString();
  const l = new Map(); for (const e of r.out.split('</Event>')) { const f = (e.match(/Name='File Name'>([^<]*)/) || [])[1], p = (e.match(/Name='Process Name'>([^<]*)/) || [])[1], id = (e.match(/<EventID[^>]*>(\d+)/) || [])[1]; if (f) l.set(path.win32.basename(f) + ' (par ' + path.win32.basename(p || '?') + ', ' + id + ')', 1); } return [...l.keys()];
}
/* Lancement : refusé tout de suite, fermé aussitôt, ou toujours en marche après le délai. */
const launch = (f, a, ms) => new Promise(r => { let done = false; const end = v => { if (!done) { done = true; r(v); } }; let c; try { c = spawn(f, a || [], { stdio: 'ignore', windowsHide: true }); } catch (e) { return end('REFUSÉ (' + e.code + ')'); }
  c.on('error', e => end('REFUSÉ (' + e.code + ')')); c.on('exit', x => end('fermé, code ' + x)); setTimeout(async () => { if (done) return; end('en marche'); await run(path.join(S, 'taskkill.exe'), ['/F', '/T', '/PID', String(c.pid)]); }, ms); });
async function probe(n, f, a, ms) { const v = await launch(f, a, ms || 5000); await wait(1200); const b = await blocked(); say(n + ' : ' + v + (b.length ? ' | refusés : ' + b.slice(0, 12).join(', ') : '')); return v; }
async function policy(k) {
  const r = await citool(['--update-policy', path.join(T, ids[k] + '.cip')]); await wait(4000); since = new Date().toISOString(); say('--- règle ' + k + ' en place : ' + r.code + ' ' + r.out.replace(/\s+/g, ' ').slice(0, 160));
  say('PowerShell : ' + (await ps('$ExecutionContext.SessionState.LanguageMode')).out.trim()); await probe('programme inconnu (témoin, doit être refusé)', path.join(T, 'temoin.exe')); await probe('programme signé (node)', process.execPath, ['-e', 'setTimeout(()=>{},9000)'], 3000);
}
/* App signée pour l'essai, ouverte et interrogée : ses scripts marchent-ils sous cette protection ? */
async function app() {
  const c = spawn(path.join(T, 'signe', 'ZeroLag Hub.exe'), ['--remote-debugging-port=' + PORT, '--remote-allow-origins=*'], { stdio: 'ignore' }); let dead = ''; c.on('error', e => { dead = 'REFUSÉ (' + e.code + ')'; }); c.on('exit', x => { dead = dead || 'fermée, code ' + x; });
  let p = null; for (let i = 0; i < 240 && !p && !dead; i++) { await wait(500); try { p = (await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json()).find(x => x.type === 'page' && /index\.html/.test(x.url)); } catch (e) {} }
  const b = await blocked(); say('app signée : ' + (p ? 'ouverte' : dead || 'injoignable') + (b.length ? ' | refusés : ' + b.join(', ') : '')); if (!p) return;
  let ws = null; for (let i = 0; i < 20 && !ws; i++) { // page rechargée ou app relancée pendant le démarrage : nouvelle adresse
    try { const q = (await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json()).find(x => x.type === 'page' && /index\.html/.test(x.url)), k = new WebSocket(q.webSocketDebuggerUrl); await new Promise((r, j) => { k.onopen = r; k.onerror = () => j(new Error('port')); }); ws = k; } catch (e) { await wait(1500); }
  }
  if (!ws) { say('app injoignable après son ouverture : ' + (dead || 'toujours en marche')); return; } let n = 0; const w = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (w.has(d.id)) { w.get(d.id)(d.result); w.delete(d.id); } };
  const js = c => Promise.race([new Promise(r => { w.set(++n, r); ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: c, awaitPromise: true, returnByValue: true } })); }), wait(90000).then(() => ({ exceptionDetails: { text: 'sans réponse' } }))]);
  await wait(8000);
  for (const [t, c] of [['infos', "call('info')"], ['états', "call('states', ['mouseAccel','menuDelay'])"], ['réglage appliqué', "call('apply', [{ id: 'menuDelay', on: true }])"], ['état relu', "call('states', ['menuDelay'])"], ['mesure des FPS', "call('fpsTask')"]]) { const r = await js('zlBridge.' + c); say('  ' + t + ' : ' + (r.exceptionDetails ? 'ERREUR ' + ((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text).split('\n')[0] : JSON.stringify(r.result.value).slice(0, 220))); }
  const t = await js("document.querySelector('main, #page, body').innerText.replace(/\\s+/g, ' ').slice(0, 500)"); say('  écran : ' + (t.result || {}).value); const z = await blocked(); say('  refusés pendant l’usage : ' + (z.join(', ') || 'aucun'));
  ws.close(); await run(path.join(S, 'taskkill.exe'), ['/F', '/T', '/PID', String(c.pid)]);
}
(async () => {
  await policy('a');
  for (const v of ['1.1.0', '1.1.10', '1.1.17', '1.1.18', '1.1.19']) await probe('installateur ' + v + ' non signé', path.join(T, 'ZeroLag-Hub-Setup-' + v + '.exe'), ['/S'], 4000);
  await probe('version portable 1.1.19 non signée', path.join(T, 'nu', 'ZeroLag Hub.exe'), [], 8000);
  say('mesure des FPS (PresentMon) : ' + JSON.stringify((await run(path.join(T, 'nu', 'resources', 'presentmon', 'PresentMon.exe'), ['--help'], 15000)).code));
  await policy('b'); say('règle a retirée : ' + (await citool(['--remove-policy', ids.a])).code); await wait(3000); since = new Date().toISOString();
  try { await app(); } catch (e) { say('ERREUR app ' + (e && e.message || e)); }
  const I = path.join(process.env.LOCALAPPDATA, 'Programs', 'zerolag-hub'); const v = await probe('installateur signé', path.join(T, 'setup-signe.exe'), ['/S'], 240000);
  say('installé : ' + fs.existsSync(path.join(I, 'ZeroLag Hub.exe')) + ' ' + v); const un = path.join(I, 'Uninstall ZeroLag Hub.exe'); if (fs.existsSync(un)) await probe('désinstallation (fichier non signé à part)', un, ['/S', '_?=' + I], 120000);
  await citool(['--remove-policy', ids.b]); say('mesure terminée');
})().catch(e => { say('ERREUR ' + (e && e.stack || e)); process.exit(1); });
