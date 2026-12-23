/* Rapport de partie : mesures légères prises pendant le Boost, seulement quand un jeu de la liste tourne
 * (menus du lanceur et bureau exclus). Sans Boost : seulement la première partie d'un test du Boost, demandé par l'utilisateur.
 * Processeur et mémoire : lus par Node (aucun programme lancé). Carte graphique : un seul PowerShell en priorité basse
 * pour toute la partie (une lecture toutes les 15 s), arrêté avec la partie. Rien n'est envoyé en ligne. */
'use strict';
const os = require('os');
const R = require('../shared/session-report.js');

function create({ engine, ps, stream, gameName, gameExe, gameAlt, gameKey, fpsStart, gpuTemp, pcInfo, pcSig, onBattery, onReport, onTest, every = 5000, gpuEvery = 15000, gap = 45000 }) {
  let lastT = null, tAt = 0, tBusy = false;
  let timer = null, sess = null, prev = null, gpuAt = 0, gpuBusy = false, lastGpu = null, gpuS = null, fps = null;
  /* Images par seconde (PresentMon) : lancé quand le jeu est détecté, arrêté avec la partie. Mesure perdue en route : 3 essais au plus, espacés. */
  function fpsOn(exe) {
    if (!fpsStart || !exe) return;
    if (fps && fps.exe === exe && fps.alive()) return;
    const T = sess.fpsTry = sess.fpsTry || {}, o = T[exe] = T[exe] || { n: 0, at: 0 };
    if (o.n >= 3 || (o.n && Date.now() - o.at < 30000)) return;
    fpsOff(); o.n++; o.at = Date.now();
    const r = fpsStart(exe);
    if (r && r.h) fps = r.h; else { sess.fpsWhy = (r && r.why) || 'indisponible'; if (sess.fpsWhy === 'admin' || sess.fpsWhy === 'missing') o.n = 3; }
  }
  /* Plusieurs mesures dans la même partie (lanceur puis jeu, coupure) : la plus longue est gardée, c'est celle du jeu. */
  function fpsOff() { if (fps) { const f = fps; fps = null; const res = f.stop(); if (!sess) return; if (res) { if (!sess.fpsRes || res.frames > sess.fpsRes.frames) { sess.fpsRes = res; sess.fpsExe = f.exe; } } else if (!sess.fpsWhy) sess.fpsWhy = 'start'; } }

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
      if (!gpuS) { const me = gpuS = stream('gpuLoop', { pp: process.pid, ping: true, proc: true, vn: true, game: (sess && sess.exe) || '' }, r => { lastGpu = r; }, () => { if (gpuS === me) gpuS = null; }); }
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
    const r = R.report(s.samples, Object.assign({ game: s.game, exe: s.fpsExe || s.exe, fps: s.fpsRes || null, fpsWhy: s.fpsRes ? '' : s.fpsWhy || '' }, s.pc));
    const o = { boost: s.key !== 'test', key: s.gkey || '', keep: s.keep };
    if (onTest && onTest(r, o) === true) return; // test du Boost : la partie compte pour le test, même courte (elle est alors à refaire)
    if (onReport && s.keep && r.verdicts[0].id !== 'short') onReport(r); // moins de 2 minutes : rien à en dire, pas de rapport
  }
  const bare = p => String(p || '').split(/[\\/]/).pop().toLowerCase().replace(/\.exe$/, '');
  function open(key) { sess = { key, samples: [], game: '', own: new Set() }; prev = null; cpuNow(); }
  function tick() {
    // Rapport activé : parties avec le Boost. Test du Boost : le jeu testé seulement, sans Boost puis avec, même si les rapports sont désactivés.
    const st = engine.boostState(), rep = !!st && engine.boostConfig().report === true, T = engine.boostTest ? engine.boostTest() : null, test = !!T && T.step === (st ? 'on' : 'off'), key = st ? st.at : 'test';
    if (!rep && !test) { if (sess) finish(); return; }
    if (!sess || sess.key !== key) { if (sess) finish(); open(key); return; }
    const c = cpuNow();
    const mine = test && !!gameKey && gameKey() === T.key, g = (rep || mine) && gameName ? gameName() : '';
    if (!g) { // jeu pas lancé, ou fermé : rien n'est compté ; absent plus de 45 s = partie terminée (Boost manuel laissé en marche)
      gpuStop(); lastGpu = null; sess.away = sess.away || Date.now();
      if (sess.game && Date.now() - sess.away >= gap) { finish(); open(key); }
      return;
    }
    if (sess.game && sess.game !== g) { finish(); open(key); return; } // autre jeu pendant le même Boost : un rapport par jeu, jamais de mesures mélangées
    if (!sess.game && mine && onTest) onTest(null, { boost: !!st, key: T.key, game: g });
    sess.away = 0; sess.game = g; sess.keep = rep; if (gameKey) sess.gkey = gameKey(); const exe = gameExe && gameExe(); if (exe) { sess.exe = exe; sess.own.add(bare(exe)); }
    if (!sess.pc) { sess.pc = {}; try { if (gameAlt) for (const x of gameAlt()) sess.own.add(bare(x)); if (pcInfo) sess.pc = pcInfo() || {}; } catch (e) {} const me = sess; if (pcSig) pcSig().then(x => { me.pc.pc = x; }).catch(() => {}); }
    gpuStart(); fpsOn(sess.exe);
    // Température NVIDIA : une lecture toutes les 15 s (nvidia-smi, priorité basse)
    if (gpuTemp && !tBusy && Date.now() - tAt >= gpuEvery) { tAt = Date.now(); tBusy = true; gpuTemp.read().then(r => { lastT = r; }).catch(() => {}).then(() => { tBusy = false; }); }
    if (!c) return;
    const smp = { t: Date.now(), cpu: Math.round(c.cpu), core: Math.round(c.core), ram: Math.round((1 - os.freemem() / os.totalmem()) * 100), rf: Math.round(os.freemem() / 1048576) };
    try { if (onBattery && onBattery()) smp.bat = 1; } catch (e) {}
    if (lastGpu && typeof lastGpu.gpu === 'number') { smp.gpu = lastGpu.gpu; if (lastGpu.vt > 0 && !R.IGPU.test(lastGpu.vn || '')) smp.vram = Math.min(100, Math.round(lastGpu.vu / lastGpu.vt * 100)); // graphique intégré : sa petite mémoire réservée est toujours pleine, le reste vient de la mémoire vive
      // Applications en fond : sans le jeu lui-même (lanceur puis vrai programme)
      if (typeof lastGpu.lim === 'number') smp.lim = lastGpu.lim; if (lastGpu.pg) smp.pg = lastGpu.pg; if (lastGpu.nw) smp.nw = lastGpu.nw; if (lastGpu.top) smp.top = [].concat(lastGpu.top).filter(p => p && !sess.own.has(bare(p.n))); lastGpu = null; }
    if (lastT) { smp.gt = lastT.t; if (lastT.clk) smp.gclk = lastT.clk; if (lastT.max) smp.gmax = lastT.max; if (typeof lastT.hot === 'boolean') smp.gth = lastT.hot; if (lastT.vt > 0) smp.vram = Math.min(100, Math.round(lastT.vu / lastT.vt * 100)); if (typeof lastT.use === 'number') smp.gus = lastT.use; lastT = null; }
    if (fps) { const f = fps.sample(); if (!f && sess.shown && fps.alive()) smp.off = 1; if (f) { sess.shown = 1; smp.fps = f; const lg = fps.long ? fps.long() : 0; if (lg) smp.lg = lg; } }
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
      return { game: sess.game, key: sess.gkey || '', boost: sess.key !== 'test', exe: sess.exe || '', f: fps && fps.live ? fps.live() : null, fpsWhy: fps ? '' : (sess.fpsWhy || ''), fpsDiag: fps && fps.why ? fps.why() : '', cpu: l.cpu, gpu: back('gpu'), gt: back('gt') };
    },
    _tick: tick, _sess: () => sess, _gpu: () => gpuS, _fps: () => fps
  };
}
module.exports = { create };
