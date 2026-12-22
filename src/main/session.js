/* Rapport de partie : mesures légères prises pendant le Boost, seulement quand un jeu de la liste tourne
 * (menus du lanceur et bureau exclus).
 * Processeur et mémoire : lus par Node (aucun programme lancé). Carte graphique : un seul PowerShell en priorité basse
 * pour toute la partie (une lecture toutes les 15 s), arrêté avec la partie. Rien n'est envoyé en ligne. */
'use strict';
const os = require('os');
const R = require('../shared/session-report.js');

function create({ engine, ps, stream, gameName, gameExe, fpsStart, gpuTemp, onReport, every = 5000, gpuEvery = 15000 }) {
  let lastT = null, tAt = 0, tBusy = false;
  let timer = null, sess = null, prev = null, gpuAt = 0, gpuBusy = false, lastGpu = null, gpuS = null, fps = null;
  const cfg = () => engine.boostConfig() || {};
  /* Images par seconde (PresentMon) : lancé quand le jeu est détecté, arrêté avec la partie. */
  function fpsOn(exe) {
    if (!fpsStart || cfg().repFps === false || !exe) return;
    if (fps && fps.exe === exe && fps.alive()) return;
    if (sess.fpsTried === exe) return; // déjà essayé pour ce jeu : pas de relance en boucle
    fpsOff(); sess.fpsTried = exe;
    const r = fpsStart(exe);
    if (r && r.h) fps = r.h; else sess.fpsWhy = (r && r.why) || 'indisponible';
  }
  function fpsOff() { if (fps) { const f = fps; fps = null; const res = f.stop(); if (sess && res) sess.fpsRes = res; } }

  function cpuNow() {
    const c = os.cpus().map(x => { const t = x.times; return { idle: t.idle, all: t.user + t.nice + t.sys + t.idle + t.irq }; });
    if (!prev) { prev = c; return null; }
    const per = c.map((x, i) => { const d = x.all - prev[i].all; return d > 0 ? 100 * (1 - (x.idle - prev[i].idle) / d) : 0; });
    prev = c;
    return { cpu: per.reduce((s, x) => s + x, 0) / per.length, core: Math.max(...per) };
  }
  function gpuStop() { if (gpuS) { const x = gpuS; gpuS = null; try { x.stop(); } catch (e) {} } }
  function gpuStart() {
    if (stream) { // lecture continue : PowerShell lancé une seule fois pour la partie
      if (!gpuS) { const me = gpuS = stream('gpuLoop', { pp: process.pid, ping: cfg().repPing !== false, proc: cfg().repProc !== false, game: (sess && sess.exe) || '' }, r => { lastGpu = r; }, () => { if (gpuS === me) gpuS = null; }); }
      return;
    }
    if (Date.now() - gpuAt >= gpuEvery) { gpuAt = Date.now(); readGpu(); }
  }
  async function readGpu() {
    if (gpuBusy) return; gpuBusy = true;
    try { lastGpu = await ps('gpuLite', undefined, { low: true }); } catch (e) { lastGpu = null; }
    gpuBusy = false;
  }
  function finish() {
    fpsOff();
    const s = sess; sess = null; prev = null; lastGpu = null; gpuStop();
    if (!s || s.samples.length < 2) return; // aucun jeu détecté pendant le Boost : pas de rapport plutôt qu'un rapport trompeur
    const r = R.report(s.samples, { game: s.game, exe: s.exe, fps: s.fpsRes || null, fpsWhy: s.fpsRes ? '' : s.fpsWhy || (cfg().repFps === false ? 'off' : '') });
    if (onReport) onReport(r);
  }
  function tick() {
    const st = engine.boostState(), on = !!st && engine.boostConfig().report === true;
    if (!on) { if (sess) finish(); return; }
    if (!sess || sess.key !== st.at) { if (sess) finish(); sess = { key: st.at, samples: [], game: '' }; prev = null; cpuNow(); return; }
    const c = cpuNow();
    const g = gameName && gameName();
    if (!g) { gpuStop(); lastGpu = null; fpsOff(); return; } // jeu pas lancé (ou déjà fermé) : rien n'est compté
    sess.game = g; const exe = gameExe && gameExe(); if (exe) sess.exe = exe;
    gpuStart(); fpsOn(sess.exe);
    // Température NVIDIA : une lecture toutes les 15 s (nvidia-smi, priorité basse)
    if (gpuTemp && cfg().repTemp !== false && !tBusy && Date.now() - tAt >= gpuEvery) { tAt = Date.now(); tBusy = true; gpuTemp.read().then(r => { lastT = r; }).catch(() => {}).then(() => { tBusy = false; }); }
    if (!c) return;
    const smp = { t: Date.now(), cpu: Math.round(c.cpu), core: Math.round(c.core), ram: Math.round((1 - os.freemem() / os.totalmem()) * 100) };
    if (lastGpu && typeof lastGpu.gpu === 'number') { smp.gpu = lastGpu.gpu; if (lastGpu.vt > 0) smp.vram = Math.round(lastGpu.vu / lastGpu.vt * 100);
      if (typeof lastGpu.lim === 'number') smp.lim = lastGpu.lim; if (lastGpu.pg) smp.pg = lastGpu.pg; if (lastGpu.top) smp.top = [].concat(lastGpu.top); lastGpu = null; }
    if (lastT) { smp.gt = lastT.t; if (lastT.clk) smp.gclk = lastT.clk; if (lastT.max) smp.gmax = lastT.max; lastT = null; }
    if (fps) { const f = fps.sample(); if (f) { smp.fps = f; const lg = fps.long ? fps.long() : 0; if (lg) smp.lg = lg; } }
    sess.samples.push(smp); sess.last = smp;
    if (sess.samples.length > 3000) sess.samples.splice(0, sess.samples.length - 3000); // ~4 h de partie
  }
  return {
    start() { if (!timer) timer = setInterval(tick, every); },
    stop() { clearInterval(timer); timer = null; if (sess) finish(); },
    /* Surcouche : chiffres en direct de la partie en cours (null si pas de rapport ou pas de jeu lancé). */
    live() {
      if (!sess || !sess.game || !gameName || !gameName()) return null;
      const S = sess.samples, l = sess.last || {}, back = k => { for (let i = S.length - 1; i >= Math.max(0, S.length - 8); i--) if (typeof S[i][k] === 'number') return S[i][k]; return undefined; };
      return { game: sess.game, exe: sess.exe || '', f: fps && fps.live ? fps.live() : null, fpsWhy: fps ? '' : (sess.fpsWhy || (cfg().repFps === false ? 'off' : '')), fpsDiag: fps && fps.why ? fps.why() : '', cpu: l.cpu, gpu: back('gpu'), gt: back('gt') };
    },
    _tick: tick, _sess: () => sess, _gpu: () => gpuS, _fps: () => fps
  };
}
module.exports = { create };
