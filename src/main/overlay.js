/* Surcouche en jeu (interrupteur propre, avec ou sans Boost ni rapport) : petite fenêtre transparente, toujours au premier plan, que les clics traversent.
 * Rien n'est injecté dans le jeu (aucun anti-triche concerné) : c'est une fenêtre Windows ordinaire posée sur l'écran du jeu.
 * Chiffres : ceux du rapport de partie s'il tourne ; sinon mesure propre et légère, seulement pendant que le jeu tourne :
 * PresentMon (images, mode administrateur), processeur (Node), carte graphique et température toutes les 15 s en priorité basse.
 * Visible seulement si le jeu est la fenêtre du dessus (front.js) ET affiche des images depuis moins de 2 s : jamais sur le bureau, dans une
 * autre application ou dans un menu Windows. Option (désactivée par défaut) : se masquer si elle oblige Windows à recomposer l'image du jeu. */
'use strict';
const path = require('path'), os = require('os');

const KEYS = ['Alt+Shift+Z', 'Ctrl+Shift+Z', 'Ctrl+Alt+O'];
const POS = ['tl', 'tr', 'bl', 'br'];
const W = 216, H = 166, M = 14; // hauteur : carte de 166 px depuis l'espacement égal autour des FPS
/* Écart visible constant avec le bord de l'écran, quelle que soit la taille : la marge interne de 2 px suit le zoom, on la compense. */
const gapFor = sc => M + 2 - 2 * (sc || 1);
const scaleOf = c => { const v = Number(c && c.ovScale); return v >= 0.5 && v <= 1.5 ? v : 1; }; // taille : 50 % à 150 %

function create({ BrowserWindow, screen, globalShortcut, engine, session, notify, gameNow, fpsStart, gpuRead, gpuTemp, front, metrics, prio, every = 1000 }) {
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
    const boot = setInterval(() => { if (win) lift(); else clearInterval(boot); }, 150); if (boot.unref) boot.unref(); // ouverture : sans attendre la seconde suivante
    zoom = 1; win.webContents.on('did-finish-load', () => { clearInterval(boot); zoom = 0; place(pos, sc); if (win && !win.isVisible()) drop(); });
    place(pos, sc);
  }
  /* Jeu qui sature le processeur : le dessin du compteur ne doit pas attendre non plus. Sa fenêtre et le processus de dessin de ZeroLag passent
   * un cran au-dessus, réappliqué chaque seconde (Chromium remet la priorité normale quand une fenêtre s'affiche) ; rendu au masquage.
   * Le service réseau de Chromium (« Utility ») aussi : il ne sert à aucune connexion ici, mais une fenêtre qui s'ouvre l'attend, même pour un
   * fichier local, et Chromium le laisse SOUS la normale. Processeur saturé : compteur vide ou figé 4 à 6 s à son apparition. */
  let was = null, scan = false; const UP = os.constants.priority.PRIORITY_ABOVE_NORMAL, P = prio || { get: os.getPriority, set: os.setPriority };
  function lift() {
    try { const p = win.webContents.getOSProcessId(); if (p > 0) P.set(p, UP); } catch (e) {} // 0 = pas encore lancé (0 désignerait ZeroLag lui-même)
    if (!was || scan) { scan = false; if (!was) was = new Map(); try { (metrics ? metrics() : []).filter(p => (p.type === 'GPU' || p.type === 'Utility') && !was.has(p.pid)).forEach(p => { try { const v = P.get(p.pid); if (v > UP) was.set(p.pid, v); } catch (e) {} }); } catch (e) {} }
    was.forEach((v, pid) => { try { P.set(pid, UP); } catch (e) { was.delete(pid); scan = true; } }); // processus relancé par Chromium : recherché à la seconde suivante
  }
  function drop() { if (was) was.forEach((v, pid) => { try { P.set(pid, v); } catch (e) {} }); was = null; }
  function hide() { if (win && !win.isDestroyed() && win.isVisible()) { win.hide(); drop(); } }
  function destroy() { drop(); if (win && !win.isDestroyed()) win.destroy(); win = null; }

  function tick() {
    const c = cfg(), on = c.ov === true;
    hotkey(on ? (c.ovKey || KEYS[0]) : null);
    const g = on && gameNow ? gameNow() : null; // jeu de la liste en cours, compteur non désactivé pour lui
    let d = g && g.exe && session && session.live ? session.live() : null; // le rapport de partie tourne : mêmes chiffres
    if (d && (d.f || !['off', 'admin', 'missing'].includes(d.fpsWhy))) ownStop(); // sinon (images non mesurées par le rapport) : mesure propre
    else if (g && g.exe) d = ownLive(g, c); else ownStop();
    if (!d) { hide(); if (!on) destroy(); ph = null; if (front) front.check('').catch(() => {}); return; }
    const k = d.exe || d.game;
    if (!ph || ph.k !== k) { // nouvelle partie : écran du jeu = celui où se trouve la souris (le jeu la garde au centre)
      ph = { k, g, m0: null, mAt: 0, bad: 0, blocked: false };
      disp = pickDisp(c); ph.scr = c.ovScreen || 'main';
      destroy();
    } else if (ph.scr !== (c.ovScreen || 'main')) { ph.scr = c.ovScreen || 'main'; disp = pickDisp(c); ph.away = 0; if (win) place(POS.includes(c.ovPos) ? c.ovPos : 'tl', scaleOf(c)); }
    else if ((c.ovScreen || 'main') === 'auto') { // automatique : suit l'écran où reste la souris (le jeu la garde chez lui) ; 8 s de suite ailleurs pour changer
      const cur = cursorDisp();
      ph.away = cur && disp && cur.id !== disp.id ? (ph.away || 0) + 1 : 0;
      if (ph.away >= 8) { disp = cur; ph.away = 0; if (win) place(POS.includes(c.ovPos) ? c.ovPos : 'tl', scaleOf(c)); }
    }
    const f = d.f; ph.g = g; ph.noFps = !f && ['admin', 'missing'].includes(d.fpsWhy); look(f); // sans mesure des images : processeur et carte graphique, jeu devant
    if (!visible(f)) { hide(); return; }
    /* Option : affichage direct sans la surcouche (2 s d'observation), recomposé avec elle pendant 3 s → masquée pour la partie */
    if (c.ovLag === true && !ph.blocked && f) {
      if (ph.m0 === null) { if (!ph.mAt) ph.mAt = Date.now(); if (Date.now() - ph.mAt < 2000) { hide(); return; } ph.m0 = f.mnow || f.mode || ''; }
      else if (win && win.isVisible() && ph.m0 === 'direct') {
        ph.bad = (f.mnow || f.mode) === 'composed' ? ph.bad + 1 : 0;
        if (ph.bad >= 3) { ph.blocked = true; notify('Compteur FPS masqué', 'Il ajoutait une image de latence à ce jeu : masqué pour cette partie. Réglable dans Jeux › Compteur FPS.', 'warn'); hide(); return; }
      }
    }
    const pos = POS.includes(c.ovPos) ? c.ovPos : 'tl';
    const sc = scaleOf(c);
    if (!win) make(pos, sc); else place(pos, sc);
    win.webContents.send('ov:data', Object.assign({}, d, { sys: c.ovSys !== false, pos, op: c.ovOpacity, boost: !!engine.boostState() }));
    if (!win.isVisible()) { win.setAlwaysOnTop(true, 'screen-saver'); win.showInactive(); drop(); } lift();
  }
  /* Jeu devant ? Lecture de l'ordre des fenêtres, deux fois par seconde, seulement quand le jeu affiche des images. */
  let fr = null, frAt = 0;
  function look(f) {
    if (!front || !ph || !ph.g || Date.now() - frAt < 400 || !(ph.noFps || (f && f.fps > 0 && !(f.age > 2000)))) return; frAt = Date.now(); const me = ph;
    front.check(ph.g.exe, f ? f.mnow || f.mode : '', f ? f.app : '').then(r => { if (ph !== me || r === fr) return; fr = r; tick(); }).catch(() => {});
  }
  function visible(f) {
    if (!ph || ph.blocked || userHidden) return false;
    if (ph.noFps) return !!front && front.state() === true;
    if (!f || !(f.fps > 0) || (f.age || 0) > 2000) return false; // aucune image du jeu depuis 2 s : jeu caché, réduit, en chargement ou fermé
    if (!front) return true;
    const st = front.state(); return st === true || (st === null && front.tries() >= 4); // fenêtre du jeu introuvable après 4 essais : images seules
  }
  /* FPS et courbe rafraîchis 2 fois par seconde (calcul en mémoire seulement) ; processeur, GPU, position : 1 s */
  let fast = null;
  function fastTick() {
    if (!ph) return;
    let f = own && own.fps && own.fps.alive() ? own.fps.live() : null;
    if (!f && !own && session && session.live) { const d = session.live(); f = d && d.f; }
    look(f); const shown = !!(win && !win.isDestroyed() && win.isVisible());
    if (visible(f) !== shown) return shown ? hide() : tick(); // sortie et retour dans le jeu : à la demi-seconde
    if (shown && f && f.fps) win.webContents.send('ov:data', { fast: true, f });
  }
  return {
    start() { if (!timer) timer = setInterval(() => { try { tick(); } catch (e) {} }, every); if (!fast && every >= 500) fast = setInterval(() => { try { fastTick(); } catch (e) {} }, 500); },
    stop() { clearInterval(timer); timer = null; clearInterval(fast); fast = null; hotkey(null); ownStop(); destroy(); },
    state: () => ({ visible: !!(win && win.isVisible()), blocked: !!(ph && ph.blocked), front: front ? front.state() : null, userHidden, id: win && !win.isDestroyed() && win.getMediaSourceId ? win.getMediaSourceId() : '' }),
    _tick: tick, _fast: fastTick
  };
}
module.exports = { create, KEYS, POS, scaleOf, gapFor };
