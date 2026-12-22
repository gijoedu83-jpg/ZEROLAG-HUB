/* Surcouche en jeu (interrupteur propre, avec ou sans Boost ni rapport) : petite fenêtre transparente, toujours au premier plan, que les clics traversent.
 * Rien n'est injecté dans le jeu (aucun anti-triche concerné) : c'est une fenêtre Windows ordinaire posée sur l'écran du jeu.
 * Chiffres : ceux du rapport de partie s'il tourne ; sinon mesure propre et légère, seulement pendant que le jeu tourne :
 * PresentMon (images, mode administrateur), processeur (Node), carte graphique et température toutes les 15 s en priorité basse.
 * Contrôle automatique : si Windows doit composer l'image du jeu à cause de la surcouche (affichage direct perdu = une image
 * de latence en plus, G-Sync / FreeSync parfois coupé), elle se masque pour la partie. */
'use strict';
const path = require('path'), os = require('os');

const KEYS = ['Alt+Shift+Z', 'Ctrl+Shift+Z', 'Ctrl+Alt+O'];
const POS = ['tl', 'tr', 'bl', 'br'];
const W = 216, H = 166, M = 14; // hauteur : carte de 166 px depuis l'espacement égal autour des FPS
/* Écart visible constant avec le bord de l'écran, quelle que soit la taille : la marge interne de 2 px suit le zoom, on la compense. */
const gapFor = sc => M + 2 - 2 * (sc || 1);
const scaleOf = c => { const v = Number(c && c.ovScale); return v >= 0.5 && v <= 1.5 ? v : 1; }; // taille : 50 % à 150 %

function create({ BrowserWindow, screen, globalShortcut, engine, session, notify, gameNow, fpsStart, gpuRead, gpuTemp, every = 1000 }) {
  let win = null, timer = null, key = null, userHidden = false, ph = null, disp = null;
  /* Mesure propre (sans rapport de partie) */
  let own = null;
  function ownStop() { if (own) { const o = own; own = null; if (o.fps) try { o.fps.stop(); } catch (e) {} } }
  function cpuPct(o) {
    const c = os.cpus().map(x => { const t = x.times; return { idle: t.idle, all: t.user + t.nice + t.sys + t.idle + t.irq }; });
    const p = o.prev; o.prev = c; if (!p) return o.cpu;
    let s = 0; c.forEach((x, i) => { const d = x.all - p[i].all; s += d > 0 ? 100 * (1 - (x.idle - p[i].idle) / d) : 0; });
    return (o.cpu = Math.round(s / c.length));
  }
  function ownLive(g, c) {
    if (!own || own.exe !== g.exe) { ownStop(); own = { exe: g.exe, fps: null, why: '', cpu: undefined, gpu: undefined, gt: undefined, at: 0 }; const r = fpsStart ? fpsStart(g.exe) : null; if (r && r.h) own.fps = r.h; else own.why = (r && r.why) || ''; }
    const o = own, now = Date.now();
    if (c.ovSys !== false && now - o.at >= 15000) {
      o.at = now;
      if (gpuRead) gpuRead().then(r => { if (own === o && r && typeof r.gpu === 'number') o.gpu = r.gpu; }).catch(() => {});
      if (gpuTemp) gpuTemp.read().then(r => { if (own === o && r) o.gt = r.t; }).catch(() => {});
    }
    return { game: g.name, exe: g.exe, f: o.fps && o.fps.alive() ? o.fps.live() : null, fpsWhy: o.fps ? (o.fps.alive() ? '' : 'none') : o.why, fpsDiag: o.fps && o.fps.why ? o.fps.why() : '', cpu: cpuPct(o), gpu: o.gpu, gt: o.gt };
  }
  const cfg = () => engine.boostConfig() || {};
  /* Écran de la surcouche : automatique (celui du jeu, repéré par la souris), principal ou secondaire (réglage ovScreen). */
  function cursorDisp() { try { return screen.getDisplayNearestPoint(screen.getCursorScreenPoint()); } catch (e) { return null; } }
  function pickDisp(c) {
    let prim = null; try { prim = screen.getPrimaryDisplay(); } catch (e) {}
    if ((c.ovScreen || 'main') === 'main' && prim) return prim;
    if (c.ovScreen === 'other') { try { const o = screen.getAllDisplays().find(d => !prim || d.id !== prim.id); if (o) return o; } catch (e) {} return prim; }
    return cursorDisp() || prim;
  }

  function hotkey(want) {
    if (want === key) return;
    if (key) { try { globalShortcut.unregister(key); } catch (e) {} key = null; }
    if (want && KEYS.includes(want)) { try { if (globalShortcut.register(want, () => { userHidden = !userHidden; tick(); })) key = want; } catch (e) {} }
  }
  let zoom = 1;
  function place(pos, sc) {
    if (!win || !disp) return;
    sc = sc || 1; const w = Math.round(W * sc), h = Math.round(H * sc);
    const b = disp.bounds, p = POS.includes(pos) ? pos : 'tl', g = gapFor(sc);
    const x = p[1] === 'l' ? b.x + g : b.x + b.width - w - g, y = p[0] === 't' ? b.y + g : b.y + b.height - h - g;
    win.setBounds({ x: Math.round(x), y: Math.round(y), width: w, height: h });
    if (zoom !== sc) { zoom = sc; try { win.webContents.setZoomFactor(sc); } catch (e) {} }
  }
  function make(pos, sc) {
    win = new BrowserWindow({ width: W, height: H, frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
      focusable: false, skipTaskbar: true, hasShadow: false, show: false, alwaysOnTop: true, backgroundColor: '#00000000',
      webPreferences: { preload: path.join(__dirname, 'ov-preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, backgroundThrottling: false } });
    win.setAlwaysOnTop(true, 'screen-saver'); win.setIgnoreMouseEvents(true);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', e => e.preventDefault());
    win.loadFile(path.join(__dirname, '..', 'renderer', 'overlay.html'), { hash: 'p=' + pos });
    win.on('closed', () => { win = null; });
    zoom = 1; win.webContents.on('did-finish-load', () => { zoom = 0; place(pos, sc); });
    place(pos, sc);
  }
  function hide() { if (win && !win.isDestroyed() && win.isVisible()) win.hide(); }
  function destroy() { if (win && !win.isDestroyed()) win.destroy(); win = null; }

  function tick() {
    const c = cfg(), on = c.ov === true;
    hotkey(on ? (c.ovKey || KEYS[0]) : null);
    let d = on && session && session.live ? session.live() : null; // le rapport de partie tourne : mêmes chiffres
    if (d && d.f) ownStop();
    else if (on) { const g = gameNow && gameNow(); if (g && g.exe) { const r = engine.boostState(); d = (r && c.report === true && d) ? d : ownLive(g, c); } else ownStop(); }
    if (!on) ownStop();
    if (!d) { hide(); if (!on) destroy(); ph = null; return; }
    const k = d.exe || d.game;
    if (!ph || ph.k !== k) { // nouvelle partie : écran du jeu = celui où se trouve la souris (le jeu la garde au centre)
      ph = { k, f0: 0, base: null, bm: '', blocked: false, told: false, gone: false, flips: 0, backAt: 0 };
      disp = pickDisp(c); ph.scr = c.ovScreen || 'main';
      destroy();
    } else if (ph.scr !== (c.ovScreen || 'main')) { ph.scr = c.ovScreen || 'main'; disp = pickDisp(c); ph.away = 0; if (win) place(POS.includes(c.ovPos) ? c.ovPos : 'tl', scaleOf(c)); }
    else if ((c.ovScreen || 'main') === 'auto') { // automatique : suit l'écran où reste la souris (le jeu la garde chez lui) ; 8 s de suite ailleurs pour changer
      const cur = cursorDisp();
      ph.away = cur && disp && cur.id !== disp.id ? (ph.away || 0) + 1 : 0;
      if (ph.away >= 8) { disp = cur; ph.away = 0; if (win) place(POS.includes(c.ovPos) ? c.ovPos : 'tl', scaleOf(c)); }
    }
    const auto = c.ovAuto !== false, f = d.f, mode = f && f.mode;
    // Mode d'affichage du jeu sans la surcouche (4 premières secondes d'images)
    if (auto && f && ph.base === null) {
      if (!ph.f0) ph.f0 = Date.now();
      if (Date.now() - ph.f0 < 4000) { if (mode) ph.bm = mode; hide(); return; }
      ph.base = ph.bm || '';
    }
    /* Jeu quitté (Alt+Tab, autre fenêtre devant) : le jeu affiché en direct (plein écran ou fenêtré plein écran optimisé par Windows)
     * repasse en image recomposée, ou n'envoie plus d'images. Le compteur se masque alors et revient quand le jeu repasse devant.
     * Aucune lecture de la fenêtre active : seulement la mesure des FPS déjà en cours. */
    // Jeu passé en affichage direct (plein écran, fenêtré plein écran optimisé) : nouvelle référence
    if (auto && f && ph.base !== null && ph.base !== 'direct' && f.mnow === 'direct' && f.age <= 2000) { ph.base = 'direct'; ph.gone = false; ph.flips = 0; }
    if (ph.base === 'direct' && f) {
      const now = Date.now(), comp = (f.mnow || mode) === 'composed', gone = comp || f.age > 2000;
      if (gone && !ph.gone) { ph.gone = true; ph.goneAt = now; ph.flips = now - (ph.backAt || 0) < 4000 ? (ph.flips || 0) + 1 : 0; }
      else if (!gone && ph.gone) { ph.gone = false; ph.backAt = now; }
      if (!gone && f.fps > 0) ph.fv = f.fps;
      /* Recomposé depuis 5 s mais le jeu garde sa cadence : il a changé de mode d'affichage (plein écran → fenêtré), pas quitté.
       * Le compteur revient, avec ce mode comme référence ; un jeu en arrière-plan ralentit, lui, nettement. */
      if (ph.gone && comp && f.age <= 2000 && now - ph.goneAt > 5000 && f.fps >= 0.7 * (ph.fv || 0) && ph.fv) { ph.base = 'composed'; ph.gone = false; ph.flips = 0; }
      // Recomposé à chaque réaffichage (3 fois de suite en moins de 4 s) : c'est le compteur qui dégrade l'affichage → masqué pour la partie
      if (auto && ph.flips >= 3 && !ph.blocked) {
        ph.blocked = true;
        if (!ph.told) { ph.told = true; notify('Compteur FPS masqué', 'Il obligeait Windows à recomposer l’image du jeu (une image de latence en plus). Masqué pour cette partie ; le rapport continue.'); }
      }
    }
    // Aucune image du jeu depuis 2 s (bureau, autre fenêtre, jeu réduit ou en chargement, mesure pas encore prête) : rien à afficher
    if (!f || !(f.fps > 0) || (f.age || 0) > 2000) { hide(); return; }
    if (ph.blocked || userHidden || ph.gone) { hide(); return; }
    const pos = POS.includes(c.ovPos) ? c.ovPos : 'tl';
    const sc = scaleOf(c);
    if (!win) make(pos, sc); else place(pos, sc);
    win.webContents.send('ov:data', Object.assign({}, d, { sys: c.ovSys !== false, pos, op: c.ovOpacity, boost: !!engine.boostState() }));
    if (!win.isVisible()) { win.setAlwaysOnTop(true, 'screen-saver'); win.showInactive(); }
  }
  /* FPS et courbe de stabilité rafraîchis 2 fois par seconde (calcul en mémoire seulement) ; processeur, GPU, position : 1 s */
  let fast = null;
  function fastTick() {
    if (!win || win.isDestroyed()) return;
    let f = own && own.fps && own.fps.alive() ? own.fps.live() : null;
    if (!f && session && session.live) { const d = session.live(); f = d && d.f; }
    // Sortie / retour dans le jeu repérés à la demi-seconde : masquage et réaffichage sans attendre le contrôle d'une seconde
    const show = !!(f && f.fps > 0 && (f.age || 0) <= 2000 && !(ph && ph.base === 'direct' && (f.mnow || f.mode) === 'composed'));
    if (ph && !ph.blocked && !userHidden && show !== win.isVisible()) return tick();
    if (!win.isVisible()) return;
    if (f && f.fps) win.webContents.send('ov:data', { fast: true, f });
  }
  return {
    start() { if (!timer) timer = setInterval(() => { try { tick(); } catch (e) {} }, every); if (!fast && every >= 500) fast = setInterval(() => { try { fastTick(); } catch (e) {} }, 500); },
    stop() { clearInterval(timer); timer = null; clearInterval(fast); fast = null; hotkey(null); ownStop(); destroy(); },
    state: () => ({ visible: !!(win && win.isVisible()), blocked: !!(ph && ph.blocked), base: ph ? ph.base : null, userHidden }),
    _tick: tick
  };
}
module.exports = { create, KEYS, POS, scaleOf, gapFor };
