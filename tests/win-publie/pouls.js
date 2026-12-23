/* Pouls de la machine d'essai, envoyé hors d'elle toutes les 10 s (état du commit sur GitHub) : si elle se fige, le dernier relevé dit pourquoi.
 * Contenu : mémoire libre, processeur, les quatre programmes les plus actifs. Lancé en arrière-plan par test-antivirus.yml. */
'use strict';
const os = require('os'), fs = require('fs'), path = require('path'), { execFile } = require('child_process'), { GITHUB_REPOSITORY: D, GITHUB_SHA: S, GH_TOKEN: J, NOM = 'pouls' } = process.env;
const ps = c => new Promise(r => execFile('powershell.exe', ['-NoProfile', '-Command', c], { timeout: 25000, encoding: 'utf8' }, (e, o) => r(String(o || '').trim())));
let t0 = Date.now(), n = 0, cpu = os.cpus(), avant = {};
const charge = () => { const c = os.cpus(); let a = 0, i = 0; c.forEach((x, k) => { const y = cpu[k].times, z = x.times; const t = Object.keys(z).reduce((s, q) => s + z[q] - y[q], 0); a += t; i += z.idle - y.idle; }); cpu = c; return Math.round(100 - 100 * i / Math.max(1, a)); };
async function bat() {
  const t = Date.now(), l = (await ps("(Get-Process | Where-Object { $_.CPU } | ForEach-Object { $_.ProcessName + '|' + $_.Id + '|' + [int]($_.CPU*1000) + '|' + [int]($_.WS/1MB) }) -join ';'")).split(';').map(x => x.split('|')).filter(x => x.length === 4), m = {}, d = {}; let ram = {};
  for (const [nom, id, ms, mo] of l) { m[id] = +ms; const x = +ms - (avant[id] || 0); d[nom] = (d[nom] || 0) + Math.max(0, x); ram[nom] = (ram[nom] || 0) + +mo; } avant = m;
  const top = Object.entries(d).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k.slice(0, 12) + ' ' + (v / 1000).toFixed(1) + 's/' + ram[k]).join(' ');
  let e = ''; try { e = fs.readFileSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'zlp', 'etape.txt'), 'utf8').slice(0, 26); } catch (x) {}
  const txt = (++n + ' [' + e + '] ' + Math.round((t - t0) / 1000) + 's ' + Math.round(os.freemem() / 1048576) + ' Mo ' + charge() + '% ' + (Date.now() - t) + 'ms ' + top).slice(0, 138); console.log(txt);
  try { await fetch('https://api.github.com/repos/' + D + '/statuses/' + S, { method: 'POST', signal: AbortSignal.timeout(9000), headers: { authorization: 'Bearer ' + J, accept: 'application/vnd.github+json', 'user-agent': 'pouls' }, body: JSON.stringify({ state: 'success', context: NOM, description: txt }) }); } catch (e) { console.log('envoi : ' + e.message); }
  setTimeout(bat, 10000);
}
bat();
