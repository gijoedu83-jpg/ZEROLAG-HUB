/* Température et fréquence de la carte graphique NVIDIA pendant une partie : nvidia-smi, l'outil fourni avec le pilote
 * NVIDIA (signé NVIDIA, lecture seule). Rien pour AMD / Intel : pas de lecture fiable sans pilote de bas niveau. */
'use strict';
const { execFile } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');

function exePath() {
  const c = [path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'nvidia-smi.exe'),
    path.join(process.env.ProgramW6432 || process.env.ProgramFiles || 'C:\\Program Files', 'NVIDIA Corporation', 'NVSMI', 'nvidia-smi.exe')];
  return c.find(p => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }) || '';
}
/* « 71, 2610, 3105, 98 » → { t, clk, max, use } ; plusieurs cartes : la plus utilisée. */
function parse(out) {
  const L = String(out || '').split(/\r?\n/).map(l => l.split(',').map(x => parseInt(x, 10))).filter(a => a.length >= 4 && a[0] > 0 && a[0] < 130);
  if (!L.length) return null;
  const a = L.sort((x, y) => (y[3] || 0) - (x[3] || 0))[0];
  return { t: a[0], clk: a[1] > 0 ? a[1] : null, max: a[2] > 0 ? a[2] : null, use: a[3] >= 0 ? a[3] : null };
}
function create() {
  let bin = null, off = false, miss = 0;
  return {
    read() {
      if (off || process.platform !== 'win32') return Promise.resolve(null);
      if (bin === null) bin = exePath();
      if (!bin) { off = true; return Promise.resolve(null); }
      return new Promise(res => {
        const c = execFile(bin, ['--query-gpu=temperature.gpu,clocks.gr,clocks.max.gr,utilization.gpu', '--format=csv,noheader,nounits'], { windowsHide: true, timeout: 5000 }, (err, out) => {
          const r = err ? null : parse(out); miss = r ? 0 : miss + 1; if (miss >= 3) off = true; // 3 échecs de suite (pilote sans cette mesure) : plus d'essai ; un seul = PC occupé
          res(r);
        });
        try { if (c && c.pid) os.setPriority(c.pid, os.constants.priority.PRIORITY_LOW); } catch (e) {}
      });
    }
  };
}
/* Resizable BAR (NVIDIA) : fenêtre mémoire « BAR1 » vue par le processeur. 256 Mo = inactif, à peu près la mémoire de la carte = actif. */
function parseBar(out) {
  const L = String(out || '').split(/^GPU [0-9A-F:.]+/mi).slice(1).map(t => { const v = n => { const m = t.match(new RegExp(n + ' Memory Usage\\s+Total\\s*:\\s*(\\d+)\\s*MiB', 'i')); return m ? Number(m[1]) : 0; }; return { fb: v('FB'), bar: v('BAR1') }; }).filter(x => x.fb && x.bar);
  if (!L.length) return null;
  const a = L.sort((x, y) => y.fb - x.fb)[0];
  return { fb: a.fb, bar: a.bar, on: a.bar >= a.fb / 2 };
}
function bar1() {
  const bin = process.platform === 'win32' ? exePath() : '';
  if (!bin) return Promise.resolve(null);
  return new Promise(res => execFile(bin, ['-q', '-d', 'MEMORY'], { windowsHide: true, timeout: 6000 }, (err, out) => res(err ? null : parseBar(out))));
}
module.exports = { create, parse, exePath, parseBar, bar1 };
