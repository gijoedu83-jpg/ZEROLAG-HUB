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
/* « 71, 2610, 3105, 98, 6120, 12282, 0x0000000000000004 » → { t, clk, max, use, vu, vt (Mo), hot } ; plusieurs cartes : la plus utilisée.
 * hot : le pilote dit avoir baissé la fréquence à cause de la chaleur (0x20 logiciel, 0x40 matériel) ; absent sur les pilotes sans cette mesure. */
const Q = 'temperature.gpu,clocks.gr,clocks.max.gr,utilization.gpu,memory.used,memory.total', QH = ',clocks_throttle_reasons.active';
function parse(out) {
  const L = String(out || '').split(/\r?\n/).map(l => l.split(',').map(x => /^\s*0x/i.test(x) ? Number(x.trim()) : parseInt(x, 10))).filter(a => a.length >= 4 && a[0] > 0 && a[0] < 130);
  if (!L.length) return null;
  const a = L.sort((x, y) => (y[3] || 0) - (x[3] || 0))[0];
  return { t: a[0], clk: a[1] > 0 ? a[1] : null, max: a[2] > 0 ? a[2] : null, use: a[3] >= 0 ? a[3] : null, vu: a[4] > 0 ? a[4] : 0, vt: a[5] > 0 ? a[5] : 0, hot: a[6] >= 0 ? (a[6] % 128) >= 32 : undefined };
}
/* Port de la carte NVIDIA, pour l'analyse : voies PCI Express utilisées et possibles. Lecture seule. Plusieurs cartes : on ne sait pas laquelle sert au jeu. */
function parseLink(list) {
  const L = String(list || '').split(/\r?\n/).map(l => l.split(',').map(x => x.trim())).filter(a => a.length >= 3 && a[0]), num = x => (/^\d+$/.test(x) ? +x : 0);
  return L.length === 1 ? { name: L[0][0], w: num(L[0][1]), wmax: num(L[0][2]) } : null;
}
function link() {
  const bin = process.platform === 'win32' && exePath(); if (!bin) return Promise.resolve(null);
  return new Promise(r => execFile(bin, ['--query-gpu=name,pcie.link.width.current,pcie.link.width.max', '--format=csv,noheader,nounits'], { windowsHide: true, timeout: 6000 }, (e, out) => r(e ? null : parseLink(out))));
}
function create() {
  let bin = null, off = false, miss = 0, q = Q + QH;
  return {
    read() {
      if (off || process.platform !== 'win32') return Promise.resolve(null);
      if (bin === null) bin = exePath();
      if (!bin) { off = true; return Promise.resolve(null); }
      return new Promise(res => {
        const c = execFile(bin, ['--query-gpu=' + q, '--format=csv,noheader,nounits'], { windowsHide: true, timeout: 5000 }, (err, out, serr) => {
          const r = err ? null : parse(out); if (!r && q !== Q) { q = Q; if (/not a valid/i.test(out + ' ' + serr)) return res(null); } // pilote sans la cause du ralentissement : lecture simple au prochain passage
          miss = r ? 0 : miss + 1; if (miss >= 3) off = true; // 3 échecs de suite (pilote sans cette mesure) : plus d'essai ; un seul = PC occupé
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
module.exports = { link, parseLink, create, parse, exePath, parseBar, bar1 };
