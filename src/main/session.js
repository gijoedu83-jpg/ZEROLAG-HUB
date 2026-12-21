/* Rapport de partie : mesures légères prises pendant le Boost.
 * Processeur et mémoire : lus par Node (aucun programme lancé). Carte graphique : une lecture toutes les 15 s,
 * en priorité basse. Arrêt dès la fin du Boost. Rien n'est envoyé en ligne : le rapport reste sur le PC. */
'use strict';
const os = require('os');
const R = require('../shared/session-report.js');

function create({ engine, ps, gameName, onReport, every = 5000, gpuEvery = 15000 }) {
  let timer = null, sess = null, prev = null, gpuAt = 0, gpuBusy = false, lastGpu = null;

  function cpuNow() {
    const c = os.cpus().map(x => { const t = x.times; return { idle: t.idle, all: t.user + t.nice + t.sys + t.idle + t.irq }; });
    if (!prev) { prev = c; return null; }
    const per = c.map((x, i) => { const d = x.all - prev[i].all; return d > 0 ? 100 * (1 - (x.idle - prev[i].idle) / d) : 0; });
    prev = c;
    return { cpu: per.reduce((s, x) => s + x, 0) / per.length, core: Math.max(...per) };
  }
  async function readGpu() {
    if (gpuBusy) return; gpuBusy = true;
    try { lastGpu = await ps('gpuLite', undefined, { low: true }); } catch (e) { lastGpu = null; }
    gpuBusy = false;
  }
  function finish() {
    const s = sess; sess = null; prev = null; lastGpu = null;
    if (!s || s.samples.length < 2) return;
    const r = R.report(s.samples, { game: s.game });
    if (onReport) onReport(r);
  }
  function tick() {
    const st = engine.boostState(), on = !!st && engine.boostConfig().report !== false;
    if (!on) { if (sess) finish(); return; }
    if (!sess || sess.key !== st.at) { if (sess) finish(); sess = { key: st.at, samples: [], game: '' }; prev = null; cpuNow(); return; }
    const g = gameName && gameName(); if (g) sess.game = g;
    const c = cpuNow(); if (!c) return;
    const smp = { t: Date.now(), cpu: Math.round(c.cpu), core: Math.round(c.core), ram: Math.round((1 - os.freemem() / os.totalmem()) * 100) };
    if (lastGpu && typeof lastGpu.gpu === 'number') { smp.gpu = lastGpu.gpu; if (lastGpu.vt > 0) smp.vram = Math.round(lastGpu.vu / lastGpu.vt * 100); lastGpu = null; }
    sess.samples.push(smp);
    if (sess.samples.length > 3000) sess.samples.splice(0, sess.samples.length - 3000); // ~4 h de partie
    if (Date.now() - gpuAt >= gpuEvery) { gpuAt = Date.now(); readGpu(); }
  }
  return {
    start() { if (!timer) timer = setInterval(tick, every); },
    stop() { clearInterval(timer); timer = null; if (sess) finish(); },
    _tick: tick, _sess: () => sess
  };
}
module.exports = { create };
