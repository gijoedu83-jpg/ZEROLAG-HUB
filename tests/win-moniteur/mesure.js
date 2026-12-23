/* Moniteur sur un Windows réel, PC calme puis chargé (260 programmes de plus) : délai avant la première mesure, rythme des suivantes, coût en
 * processeur (PowerShell + service WMI de Windows), ancienne lecture (WMI) et nouvelle (directe) côte à côte, puis justesse face aux compteurs de Windows.
 * Dernière partie : sans droits administrateur et avec un Windows réglé en français. */
'use strict';
const { spawn, execFile } = require('child_process'), os = require('os'), fs = require('fs'), path = require('path'), PS = require('../../src/main/ps-scripts');
let bad = 0; const ok = (c, m, x) => { console.log((c ? 'OK     ' : 'ÉCHEC  ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!c) bad++; }, wait = ms => new Promise(r => setTimeout(r, ms));
const run = c => new Promise(r => execFile('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='SilentlyContinue'; $ProgressPreference='SilentlyContinue'; " + c], { encoding: 'utf8', timeout: 90000, maxBuffer: 3e7 }, (e, o) => r(String(o || '').trim())));
const old = PS.S.monitor.replace(/\nJ @\{cpu=(.*)\}$/s, (m, x) => '\n[Console]::Out.WriteLine((J @{cpu=' + x + '})); [Console]::Out.Flush()');
const LOOPS = { 'ancienne': PS.PRE + "\n$P=ConvertFrom-Json $env:ZL_P\nwhile($true){\n" + old + '\nStart-Sleep -Milliseconds 2000 }', 'nouvelle': PS.build('monitorLoop', { pp: 1 }), 'accueil': PS.build('gpuQuickLoop', { pp: 1 }) };
const cpuOf = pid => run('$t=0; foreach($p in @(Get-Process -Id ' + pid + ')+@(Get-Process WmiPrvSE)){ if($p){ $t+=$p.TotalProcessorTime.TotalMilliseconds } }; [string][int]$t').then(Number);
/* Une boucle pendant ms : { first, gaps, cost (% d'un cœur), last } */
async function loop(nom, ms, extra) {
  const t0 = Date.now(), at = [], got = []; let buf = '', err = '';
  const c = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', (extra || '') + LOOPS[nom]], { windowsHide: true, env: Object.assign({}, process.env, { ZL_P: JSON.stringify({ pp: process.pid, rt: os.totalmem() }) }) });
  c.stderr.on('data', d => { err += d; }); c.stdout.setEncoding('utf8'); c.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l[0] === '{') { at.push(Date.now()); got.push(JSON.parse(l)); } else if (l) err += l; } });
  while (at.length < 2 && Date.now() - t0 < 30000) await wait(50);
  const a = await cpuOf(c.pid), ta = Date.now(); await wait(ms); const b = await cpuOf(c.pid), tb = Date.now(); c.kill();
  const gaps = at.slice(1).map((x, i) => x - at[i]), r = { first: (at[0] || 0) - t0, max: Math.max(0, ...gaps), n: at.length, cost: (b - a) / (tb - ta) * 100, got, err };
  console.log('       ' + nom.padEnd(9) + ' : première mesure ' + r.first + ' ms, puis ' + gaps.slice(0, 12).join(' ') + ' ms ; coût ' + r.cost.toFixed(1) + ' % d’un cœur' + (err ? ' ; erreurs : ' + err.slice(0, 500) : '')); return r;
}
async function serie(nom, max1, maxG, lent) {
  console.log('\n===== ' + nom); const v = await loop('ancienne', 12000); const n = await loop('nouvelle', 12000), g = await loop('accueil', 6000);
  if (lent && (v.first > max1 || v.max > maxG)) { console.log('       machine saturée : l’ancienne lecture prend ' + v.first + ' ms puis jusqu’à ' + v.max + ' ms, seuils pris sur elle avec 50 % de marge (un seul lancement de référence)'); max1 = Math.max(max1, Math.round(v.first * 1.5)); maxG = Math.max(maxG, Math.round(v.max * 1.5)); }
  ok(n.first > 0 && n.first < max1, nom + ' : première mesure en moins de ' + max1 + ' ms', n.first); ok(n.max < maxG, nom + ' : jamais plus de ' + maxG + ' ms entre deux mesures', n.max); ok(!n.err && !g.err, nom + ' : aucune erreur', [n.err.slice(0, 300), g.err.slice(0, 300)]); ok(g.got.length > 3 && g.first < max1 + 1000, nom + ' : carte graphique de l’Accueil', [g.first, g.got.length]); return n;
}
async function juste() { // processeur occupé, disque qui écrit : valeurs lues par la nouvelle boucle face à celles de Windows
  console.log('\n===== Justesse'); const f = path.join(os.tmpdir(), 'zl-disque.bin'), nb = Math.max(1, Math.floor(os.cpus().length / 2));
  const burn = Array.from({ length: nb }, () => spawn(process.execPath, ['-e', 'const t=Date.now();while(Date.now()-t<26000);'], { stdio: 'ignore' })); const dk = spawn(process.execPath, ['-e', 'const fs=require("fs"),b=Buffer.alloc(4e6,7),t=Date.now(),f=' + JSON.stringify(f) + ';while(Date.now()-t<26000){const h=fs.openSync(f,"w");for(let i=0;i<10;i++)fs.writeSync(h,b);fs.fsyncSync(h);fs.closeSync(h);Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,200)}'], { stdio: 'ignore' });
  await wait(2500); const ref = run("$l=[string][IO.Path]::GetTempPath()[0]+':'; $s=Get-Counter @('\\Processor(_Total)\\% Processor Time',('\\LogicalDisk('+$l+')\\Disk Write Bytes/sec'),'\\Memory\\Available Bytes') -SampleInterval 1 -MaxSamples 10; $o=@(0,0,0); foreach($x in $s){ for($i=0;$i -lt 3;$i++){ $o[$i]+=$x.CounterSamples[$i].CookedValue/10 } }; ($o | ForEach-Object { [string][int64]$_ }) -join ' '; $l");
  const r = await loop('nouvelle', 9000), w = (await ref).split(/\s+/), g = r.got.slice(2, 11), moy = k => g.reduce((a, x) => a + k(x), 0) / g.length, dsk = x => ([].concat(x.disks).find(d => d.l + ':' === String(w[3]).toUpperCase()) || {}).w || 0; burn.concat(dk).forEach(p => { try { p.kill(); } catch (e) {} });
  const c = moy(x => x.cpu), d = moy(dsk), m = moy(x => x.ramFree); ok(Math.abs(c - w[0]) < 15, 'processeur : ' + c.toFixed(0) + ' %, Windows ' + w[0] + ' %'); ok(d > 1e6 && d / w[1] > .5 && d / w[1] < 2, 'écriture du disque ' + w[3] + ' : ' + (d / 1e6).toFixed(1) + ' Mo/s, Windows ' + (w[1] / 1e6).toFixed(1) + ' Mo/s'); ok(Math.abs(m / w[2] - 1) < .1, 'mémoire libre : ' + (m / 1e9).toFixed(1) + ' Go, Windows ' + (w[2] / 1e9).toFixed(1) + ' Go');
  const last = g[g.length - 1], nd = [].concat(last.procs).filter(p => p.n === 'node'), tot = nd.reduce((a, p) => a + p.c, 0), un = 100 / os.cpus().length; ok(tot > nb * un * .6 && tot < (nb + 1.6) * un, 'programmes occupés : ' + tot.toFixed(0) + ' % affichés, ' + (nb * un).toFixed(0) + ' % attendus', nd.map(p => p.c)); ok(nd.some(p => /node\.exe$/i.test(p.p)), 'emplacement des programmes'); ok([].concat(last.net).length > 0, 'réseau : ' + [].concat(last.net).map(x => x.n + ' ' + x.bw).join(', '));
  console.log('       ' + [].concat(last.procs).slice(0, 8).map(p => p.n + ' ' + p.c + ' % ' + Math.round(p.m / 1048576) + ' Mo').join(' | ')); try { fs.unlinkSync(f); } catch (e) {}
}
if (process.env.SIMPLE) (async () => { // relancé sans droits administrateur
  const out = []; console.log = (...a) => out.push(a.join(' ')); const adm = await run('[string]([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)');
  const X = "[Threading.Thread]::CurrentThread.CurrentCulture='fr-FR'; function Get-CimInstance { [Console]::Error.WriteLine('WMI') }; "; const n = await loop('nouvelle', 4000, X), g = await loop('accueil', 3000, X); // WMI remplacé par un signal : la lecture directe doit suffire
  out.push('SECOURS ' + /WMI/.test(n.err + g.err) + ' ; accueil ' + g.got.length); out.push('ADMIN ' + adm + ' ; mesures ' + n.got.length + ' ; programmes ' + [].concat((n.got[1] || {}).procs || []).length); fs.writeFileSync(process.env.SIMPLE, out.join('\n')); process.exit(0);
})();
else (async () => {
  await run('1'); await serie('PC calme', 4000, 1800); await juste();
  const F = path.join(os.tmpdir(), 'zl-simple.txt'), B = path.join(os.tmpdir(), 'zl-simple.cmd'); fs.writeFileSync(B, '@set SIMPLE=' + F + '\r\n@"' + process.execPath + '" "' + __filename + '"\r\n'); execFile('runas.exe', ['/trustlevel:0x20000', B], () => {});
  for (let i = 0; i < 100 && !fs.existsSync(F); i++) await wait(300); await wait(300); const s = fs.existsSync(F) ? fs.readFileSync(F, 'utf8') : 'aucune réponse'; console.log('\n===== Sans droits administrateur, en français\n' + s); ok(/ADMIN False ; mesures ([3-9]|\d\d) ; programmes [1-9]/.test(s), 'compteurs lus sans droits administrateur, Windows en français'); ok(/SECOURS false ; accueil [3-9]/.test(s), 'lecture directe suffisante, WMI jamais appelé');
  const l = []; for (let i = 0; i < 260; i++) { l.push(spawn('ping.exe', ['-n', '900', '-w', '1000', '127.0.0.1'], { stdio: 'ignore', windowsHide: true, detached: true })); if (i % 20 === 0) await wait(200); }
  await wait(4000); await serie('PC chargé', 7000, 3500, true); l.forEach(p => { try { p.kill(); } catch (e) {} }); console.log(bad ? bad + ' échec(s)' : 'moniteur : tout réussi'); process.exit(bad ? 1 : 0);
})();
