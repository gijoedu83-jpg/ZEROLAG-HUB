/* ZeroLag face au Contrôle intelligent des applications de Windows 11, reproduit par la règle d'exemple de Microsoft (prep.ps1). Machine d'essai jetable seulement.
 * PHASE=app : fabrication signée pour l'essai, ouverte et utilisée sans puis avec la protection, installée, désinstallée.
 * PHASE=dll : fichiers non signés de plusieurs versions d'Electron, acceptés ou refusés par l'avis en ligne de Microsoft. Mesure, sans verdict de réussite. */
'use strict';
const fs = require('fs'), path = require('path'), { execFile, spawn } = require('child_process');
const T = process.env.ZLC, id = fs.readFileSync(path.join(T, 'id.txt'), 'utf8').trim(), PORT = 9417, S = path.join(process.env.SystemRoot, 'System32');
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
async function policy() {
  const r = await citool(['--update-policy', path.join(T, id + '.cip')]); await wait(4000); since = new Date().toISOString(); say('--- protection en place : ' + r.code + ' ' + r.out.replace(/\s+/g, ' ').slice(0, 160));
  say('PowerShell : ' + (await ps('$ExecutionContext.SessionState.LanguageMode')).out.trim()); await probe('programme inconnu (témoin, doit être refusé)', path.join(T, 'temoin.exe')); await probe('programme signé (node)', process.execPath, ['-e', 'setTimeout(()=>{},9000)'], 3000);
}
/* App signée pour l'essai, ouverte et interrogée : ses scripts marchent-ils sous cette protection ? */
async function app(n) {
  const c = spawn(path.join(T, 'app', 'ZeroLag Hub.exe'), ['--remote-debugging-port=' + PORT, '--remote-allow-origins=*'], { stdio: 'ignore' }); let dead = ''; c.on('error', e => { dead = 'REFUSÉ (' + e.code + ')'; }); c.on('exit', x => { dead = dead || 'fermée, code ' + x; });
  let p = null; for (let i = 0; i < 240 && !p && !dead; i++) { await wait(500); try { p = (await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json()).find(x => x.type === 'page' && /index\.html/.test(x.url)); } catch (e) {} }
  const b = await blocked(); say(n + ', app : ' + (p ? 'ouverte' : dead || 'injoignable') + (b.length ? ' | refusés : ' + b.join(', ') : '')); if (!p) return;
  let ws = null; for (let i = 0; i < 15 && !ws; i++) { // page rechargée ou app relancée pendant le démarrage : nouvelle adresse
    try { const q = (await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json()).find(x => x.type === 'page' && /index\.html/.test(x.url)), k = new WebSocket(q.webSocketDebuggerUrl); await new Promise((r, j) => { k.onopen = r; k.onerror = () => j(new Error('port')); }); ws = k; } catch (e) { await wait(1500); }
  }
  if (!ws) { say('app INUTILISABLE, page jamais prête : ' + (dead || 'toujours en marche')); return; } let q = 0; const w = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (w.has(d.id)) { w.get(d.id)(d.result); w.delete(d.id); } };
  const js = c => Promise.race([new Promise(r => { w.set(++q, r); ws.send(JSON.stringify({ id: q, method: 'Runtime.evaluate', params: { expression: c, awaitPromise: true, returnByValue: true } })); }), wait(90000).then(() => ({ exceptionDetails: { text: 'sans réponse' } }))]);
  let prete = false; for (let i = 0; i < 40 && !prete; i++) { await wait(1000); prete = ((await js("document.documentElement.dataset.ready === '1'")).result || {}).value === true; } say('  page prête : ' + prete);
  for (const [t, c] of [['infos', "call('info')"], ['états', "call('states', ['mouseAccel','menuDelay'])"], ['réglage appliqué', "call('apply', [{ id: 'menuDelay', on: true }])"], ['état relu', "call('states', ['menuDelay'])"], ['mesure des FPS', "call('fpsTask')"]]) { const r = await js('zlBridge.' + c); say('  ' + t + ' : ' + (r.exceptionDetails ? 'ERREUR ' + ((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text).split('\n')[0] : JSON.stringify(r.result.value).slice(0, 220))); }
  const t = await js("document.querySelector('main, #page, body').innerText.replace(/\\s+/g, ' ').slice(0, 500)"); say('  écran : ' + (t.result || {}).value); const z = await blocked(); say('  refusés pendant l’usage : ' + (z.join(', ') || 'aucun'));
  ws.close(); await run(path.join(S, 'taskkill.exe'), ['/F', '/T', '/PID', String(c.pid)]);
}
/* Chargement d'un fichier .dll par node : refusé par Windows, ou chargé (node répond alors que ce n'est pas un module à lui). */
const load = async f => { const r = await run(process.execPath, ['-e', 'try{process.dlopen({exports:{}},process.argv[1])}catch(e){console.log(e.message)}', f], 30000); return /self-register|not a valid|register/i.test(r.out) ? 'accepté' : /policy|stratégie|blocked/i.test(r.out) ? 'REFUSÉ' : 'autre : ' + r.out.replace(/\s+/g, ' ').slice(0, 120); };
async function dll() {
  const all = Object.keys((await (await fetch('https://registry.npmjs.org/electron')).json()).versions).filter(v => /^\d+\.\d+\.\d+$/.test(v)), by = new Map(); for (const v of all) { const m = +v.split('.')[0]; if (!by.has(m)) by.set(m, []); by.get(m).push(v); }
  const cmp = (a, b) => { a = a.split('.').map(Number); b = b.split('.').map(Number); return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]; }, tops = [...by.keys()].sort((a, b) => b - a), L = [];
  for (const m of tops.slice(0, 5)) { const l = by.get(m).sort(cmp); L.push(...(m === 45 ? l.slice(-6) : l.slice(-2))); } if (!L.includes('45.8.2')) L.push('45.8.2');
  const D = path.join(T, 'el'); fs.mkdirSync(D, { recursive: true }); const F = ['ffmpeg.dll', 'libEGL.dll', 'libGLESv2.dll', 'vk_swiftshader.dll', 'vulkan-1.dll', 'dxcompiler.dll'];
  for (let i = 0; i < L.length; i += 4) await Promise.all(L.slice(i, i + 4).map(async v => { const z = path.join(D, v + '.zip'), o = path.join(D, v); fs.mkdirSync(o, { recursive: true }); await run('curl.exe', ['-sSL', '--fail', '--retry', '3', '-o', z, 'https://github.com/electron/electron/releases/download/v' + v + '/electron-v' + v + '-win32-x64.zip'], 200000); await run(path.join(S, 'tar.exe'), ['-xf', z, '-C', o], 120000); }));
  say('versions récupérées : ' + L.join(', ')); await policy();
  for (const tour of [1, 2]) for (const v of L) { const r = []; for (const f of F) { const p = path.join(D, v, f); if (fs.existsSync(p)) r.push(f.replace('.dll', '') + ' ' + await load(p)); } say('tour ' + tour + ', Electron ' + v + ' : ' + r.join(', ')); }
}
async function connus() { // sans programme connu accepté, l'avis de Microsoft n'est pas consulté : la mesure ne dit alors rien de la réputation
  await policy(); const L = fs.readFileSync(path.join(T, 'connus.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
  for (const tour of [1, 2]) { for (const f of L) await probe('tour ' + tour + ', connu ' + path.basename(f), f, /setup|x64/.test(f) ? [] : ['--help'], 3000); await wait(tour === 1 ? 20000 : 0); }
  // Confiance transmise : un installateur accepté la donne-t-il aux fichiers qu'il écrit, et ceux-ci à leur tour ?
  const ea = async f => { const r = await run(path.join(S, 'fsutil.exe'), ['file', 'queryEA', f]); return /SMARTLOCKER\.ORIGINCLAIM/i.test(r.out) ? 'marque présente' : 'pas de marque'; };
  const setup = L.find(f => /7z2408/.test(f)), D = path.join(T, 'installe7z'), H = path.join(T, 'heritage');
  if (setup) {
    say('installateur connu : ' + (await run(setup, ['/S', '/D=' + D], 60000)).code + ', ' + await ea(setup)); await wait(3000); const z = path.join(D, '7z.exe'); say('7z.exe écrit par lui : ' + fs.existsSync(z) + ', ' + await ea(z)); await probe('  lancement', z, ['b', '1'], 4000);
    say('extraction par ce 7z.exe : ' + (await run(z, ['x', path.join(T, 'inconnu.7z'), '-o' + H, '-y'], 30000)).code); const u = path.join(H, 'inconnu.exe'); say('programme inconnu écrit par lui : ' + fs.existsSync(u) + ', ' + await ea(u)); await probe('  lancement', u, [], 3000);
    await probe('le même, copié avant sans lui', path.join(T, 'inconnu.exe'), [], 3000);
  }
  const r = await run(path.join(S, 'wevtutil.exe'), ['qe', 'Microsoft-Windows-CodeIntegrity/Operational', '/f:text', '/rd:true', '/c:400', '/q:*[System[(EventID=3090 or EventID=3091 or EventID=3092)]]']);
  const seen = new Set(); for (const e of r.out.split(/\r?\n(?=Event\[)/)) { const t = e.replace(/\s+/g, ' '); if (/7z|yt-dlp|bash|ls\.exe|temoin/i.test(t) && seen.size < 8) seen.add(t.slice(0, 520)); } for (const t of seen) say('avis : ' + t); if (!seen.size) say('avis : aucun relevé (' + r.out.length + ')');
}
(async () => {
  if (process.env.PHASE === 'connus') { await connus(); await citool(['--remove-policy', id]); say('mesure terminée'); return; }
  if (process.env.PHASE === 'dll') { await dll(); await citool(['--remove-policy', id]); say('mesure terminée'); return; }
  try { await app('sans protection (témoin)'); } catch (e) { say('ERREUR app ' + (e && e.message || e)); } await wait(3000);
  await policy(); try { await app('avec protection'); } catch (e) { say('ERREUR app ' + (e && e.message || e)); } await wait(3000);
  const I = path.join(process.env.LOCALAPPDATA, 'Programs', 'zerolag-hub'); const v = await probe('installateur', path.join(T, 'setup.exe'), ['/S'], 240000);
  say('installé : ' + fs.existsSync(path.join(I, 'ZeroLag Hub.exe')) + ' ' + v); const un = path.join(I, 'Uninstall ZeroLag Hub.exe'); if (fs.existsSync(un)) { await probe('désinstallation', un, ['/S', '_?=' + I], 120000); say('app retirée : ' + !fs.existsSync(path.join(I, 'ZeroLag Hub.exe'))); }
  await citool(['--remove-policy', id]); say('mesure terminée');
})().catch(e => { say('ERREUR ' + (e && e.stack || e)); process.exit(1); });
