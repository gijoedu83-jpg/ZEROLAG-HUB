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

/* Lecture d'une sortie CSV de PresentMon (--v1_metrics) : colonne MsBetweenPresents. */
function parser(onFrame) {
  let buf = '', col = -1;
  return chunk => {
    buf += chunk; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!l) continue;
      const c = l.split(',');
      if (col < 0) { col = c.indexOf('MsBetweenPresents'); continue; } // ligne d'en-tête
      onFrame(parseFloat(c[col]));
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
  const st = stats();
  let child = null, err = '';
  try {
    child = spawn(bin, ['--process_name', exe, '--output_stdout', '--no_console_stats', '--v1_metrics', '--no_track_gpu', '--no_track_input', '--no_track_display',
      '--session_name', 'ZeroLagHub', '--stop_existing_session'], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) { return null; }
  try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) {}
  child.stdout.setEncoding('utf8'); child.stdout.on('data', parser(ms => add(st, ms)));
  child.stderr.setEncoding('utf8'); child.stderr.on('data', d => { err = (err + d).slice(-500); });
  let alive = true; child.on('exit', () => { alive = false; }); child.on('error', () => { alive = false; });
  return {
    exe, sample: () => window_(st), long: () => st.lastLg, result: () => summary(st), alive: () => alive, error: () => err.trim(),
    stop() {
      if (alive) { try { child.kill(); } catch (e) {} }
      alive = false;
      // Arrêt brutal du processus : la session de traçage Windows est fermée proprement par une seconde commande
      try { spawn(bin, ['--session_name', 'ZeroLagHub', '--terminate_existing_session'], { windowsHide: true, stdio: 'ignore' }).on('error', () => {}); } catch (e) {}
      return summary(st);
    }
  };
}
module.exports = { start, exePath, _stats: stats, _add: add, _summary: summary, _parser: parser, _window: window_ };
