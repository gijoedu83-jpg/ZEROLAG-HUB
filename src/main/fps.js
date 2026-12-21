/* Images par seconde pendant une partie : PresentMon (Intel, licence MIT, signé) lit les événements d'affichage que Windows
 * publie déjà (ETW) : rien n'est injecté dans le jeu, aucun anti-triche concerné. Coût : moins de 1 % d'un cœur, en priorité basse.
 * Droits administrateur requis par Windows pour lire ces événements. Les temps d'image sont rangés dans un histogramme
 * (taille fixe, quelle que soit la durée de la partie) : moyenne, 1 % low, saccades. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawn } = require('child_process');

const BIN = 0.1, MAXMS = 250, NB = MAXMS / BIN; // temps d'image au dixième de ms jusqu'à 250 ms ; au-delà : pause (chargement, alt-tab)

function stats() {
  return { h: new Uint32Array(NB), n: 0, sum: 0, long: 0, pause: 0, win: { n: 0, sum: 0, lg: 0 }, lastLg: 0 };
}
function add(st, ms) {
  if (!(ms > 0)) return;
  if (ms >= MAXMS) { st.pause++; return; }
  st.h[Math.min(NB - 1, Math.floor(ms / BIN))]++; st.n++; st.sum += ms; st.win.n++; st.win.sum += ms;
  if (ms >= 50) { st.long++; st.win.lg++; } // image de plus de 50 ms : saccade visible
}
/* Temps d'image du percentile p (0..1) : 1 % low = 1000 / temps du 99e percentile. */
function pct(st, p) {
  const want = st.n * p; let c = 0;
  for (let i = 0; i < NB; i++) { c += st.h[i]; if (c >= want) return (i + 0.5) * BIN; }
  return MAXMS;
}
function summary(st) {
  if (st.n < 300) return null; // moins de quelques secondes d'images : pas de chiffre trompeur
  const avg = 1000 * st.n / st.sum, p99 = pct(st, 0.99), p50 = pct(st, 0.5);
  return { fps: Math.round(avg), low1: Math.round(1000 / p99), med: Math.round(1000 / p50), frames: st.n, long: st.long, pause: st.pause };
}
/* Moyenne depuis la dernière lecture (courbe de la partie, une valeur par mesure de 5 s). */
function window_(st) { const w = st.win; const r = w.n >= 10 ? Math.round(1000 * w.n / w.sum) : null; st.lastLg = w.lg || 0; st.win = { n: 0, sum: 0, lg: 0 }; return r; }

/* Mesures en direct (surcouche) : les 20 dernières secondes d'images, avec le mode d'affichage du jeu
 * (« direct » = flip indépendant, sans le compositeur de Windows ; « composé » = une image de latence en plus). */
const LIVE = 20000;
function liveBuf() { return { t: [], m: [], md: [], i0: 0 }; }
function liveAdd(L, ms, mode, now) { if (!(ms > 0) || ms >= MAXMS) return; L.t.push(now); L.m.push(ms); L.md.push(mode); if (L.t.length > 20000) { const k = L.t.length - 15000; L.t.splice(0, k); L.m.splice(0, k); L.md.splice(0, k); L.i0 = 0; } }
function modeOf(s) { s = String(s || ''); return /independent flip/i.test(s) ? 'direct' : /composed/i.test(s) ? 'composed' : /legacy flip|fullscreen/i.test(s) ? 'exclusive' : ''; }
function live(L, now, pts) {
  pts = pts || 60; now = now || Date.now();
  let i = L.i0; while (i < L.t.length && L.t[i] < now - LIVE) i++; L.i0 = i;
  if (L.i0 > 5000) { L.t.splice(0, L.i0); L.m.splice(0, L.i0); L.md.splice(0, L.i0); L.i0 = 0; i = 0; }
  const n = L.t.length - i; if (n < 10) return null;
  let s1 = 0, n1 = 0, lg = 0; const md = {}, B = new Array(pts).fill(0), step = LIVE / pts, sorted = [];
  for (let j = i; j < L.t.length; j++) {
    const t = L.t[j], ms = L.m[j]; sorted.push(ms); if (ms >= 50) lg++;
    if (t >= now - 1000) { s1 += ms; n1++; }
    if (t >= now - 2000 && L.md[j]) md[L.md[j]] = (md[L.md[j]] || 0) + 1;
    const b = Math.min(pts - 1, Math.max(0, Math.floor((t - (now - LIVE)) / step))); if (ms > B[b]) B[b] = ms;
  }
  sorted.sort((a, b) => a - b); const p99 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))];
  const mode = Object.keys(md).sort((a, b) => md[b] - md[a])[0] || '';
  return { fps: n1 ? Math.round(1000 * n1 / s1) : null, ft: n1 ? +(s1 / n1).toFixed(1) : null, low1: Math.round(1000 / p99), lg, pts: B.map(x => +x.toFixed(1)), mode };
}

/* Lecture d'une sortie CSV de PresentMon (--v1_metrics) : colonnes MsBetweenPresents et PresentMode. */
function parser(onFrame) {
  let buf = '', col = -1, mcol = -1;
  return chunk => {
    buf += chunk; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!l) continue;
      const c = l.split(',');
      if (col < 0) { col = c.indexOf('MsBetweenPresents'); mcol = c.indexOf('PresentMode'); continue; } // ligne d'en-tête
      onFrame(parseFloat(c[col]), mcol >= 0 ? modeOf(c[mcol]) : '');
    }
    if (buf.length > 1 << 20) buf = '';
  };
}

function exePath() {
  const cands = [process.resourcesPath && path.join(process.resourcesPath, 'presentmon', 'PresentMon.exe'), path.join(__dirname, '..', '..', 'build', 'presentmon', 'PresentMon.exe')];
  return cands.find(p => p && fs.existsSync(p)) || null;
}

/* Lance la mesure pour un exe (nom de fichier du jeu). Retourne null si impossible (outil absent, pas administrateur). */
function start(exe, opt) {
  opt = opt || {};
  const bin = opt.bin || exePath();
  if (!bin || !opt.admin || !/^[\w .()+-]{1,80}\.exe$/i.test(exe || '')) return null;
  const st = stats(), L = liveBuf();
  let child = null, err = '';
  try {
    child = spawn(bin, ['--process_name', exe, '--output_stdout', '--no_console_stats', '--v1_metrics', '--no_track_gpu', '--no_track_input', '--no_track_display',
      '--session_name', 'ZeroLagHub', '--stop_existing_session'], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) { return null; }
  try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) {}
  child.stdout.setEncoding('utf8'); child.stdout.on('data', parser((ms, md) => { add(st, ms); liveAdd(L, ms, md, Date.now()); }));
  child.stderr.setEncoding('utf8'); child.stderr.on('data', d => { err = (err + d).slice(-500); });
  let alive = true; child.on('exit', () => { alive = false; }); child.on('error', () => { alive = false; });
  return {
    exe, sample: () => window_(st), live: () => live(L), long: () => st.lastLg, result: () => summary(st), alive: () => alive, error: () => err.trim(),
    stop() {
      if (alive) { try { child.kill(); } catch (e) {} }
      alive = false;
      // Arrêt brutal du processus : la session de traçage Windows est fermée proprement par une seconde commande
      try { spawn(bin, ['--session_name', 'ZeroLagHub', '--terminate_existing_session'], { windowsHide: true, stdio: 'ignore' }).on('error', () => {}); } catch (e) {}
      return summary(st);
    }
  };
}
module.exports = { start, exePath, _live: live, _liveBuf: liveBuf, _liveAdd: liveAdd, _modeOf: modeOf, _stats: stats, _add: add, _summary: summary, _parser: parser, _window: window_ };
