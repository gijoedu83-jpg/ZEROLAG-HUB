/* Notifications de l'app (pas celles de Windows) : petite fenêtre sans cadre en bas à droite, au-dessus du jeu (fenêtré / plein écran sans bordure),
 * sans prendre le focus ; détruite après quelques secondes → rien ne reste en mémoire. Une seule à la fois : la suivante attend que celle affichée ait pu être lue. */
'use strict';
const path = require('path');
const MIN = 4000, MAX_WAIT = 3; // temps minimum à l'écran quand une autre attend ; messages en attente gardés
/* Temps d'affichage selon la longueur du texte (environ 18 caractères lus par seconde), alertes un peu plus longues. */
const life = (title, body, kind) => Math.round(Math.max(kind === 'warn' ? 7000 : 4500, Math.min(11000, 2500 + 55 * (String(title).length + String(body || '').length))));

/* acts (facultatif) : { ok, no : textes des boutons, on(choix) : 'ok', 'no' ou '' (croix), plain : texte sans bouton }. Affichée 20 s, et au moins 12 s si une autre attend.
 * Souris dessus : décompte en pause (une minute au plus), puis au moins 5 s après son départ. */
const ASK = 20000, ASK_MIN = 12000, ASK_HOLD = 60000, ASK_LEFT = 5000;
function create({ open, fallback, now, later }) {
  now = now || Date.now; later = later || setTimeout;
  let cur = null, queue = [], timer = null;
  const same = (a, b) => !!a && a.title === b.title && a.body === b.body;
  function next() {
    timer = null; const n = queue.shift(); if (cur) { const w = cur; cur = null; w.close(); } if (n) show(n);
  }
  function plan(ms) { if (timer) clearTimeout(timer); timer = later(next, Math.max(0, ms)); }
  function show(n) {
    n.at = now(); n.ms = n.acts ? ASK : life(n.title, n.body, n.kind); n.min = Math.min(n.acts ? ASK_MIN : MIN, n.ms); let w = null;
    if (n.acts) n.pick = k => { if (!cur || cur.n !== n) return; if (timer) clearTimeout(timer); next(); n.acts.on(k); }; // un seul choix possible, puis la suivante
    if (n.acts) { let end = n.at + n.ms, left = 0; n.hold = on => { if (!cur || cur.n !== n || !!cur.held === !!on) return; cur.held = !!on;
      if (on) { left = Math.max(ASK_LEFT, end - now()); return plan(ASK_HOLD); }
      end = now() + left; cur.min = Math.max(cur.min, now() - n.at + ASK_LEFT); plan(queue.length ? cur.at + cur.min - now() : left + 800); }; }
    try { w = open(n); } catch (e) { try { fallback(n); } catch (x) {} }
    cur = { n, title: n.title, body: n.body, at: n.at, ms: n.ms, min: n.min, close: () => { try { if (w) w.close(); } catch (e) {} } };
    plan(queue.length ? n.min : n.ms + 800);
  }
  function notify(title, body, kind, acts) {
    const n = { title: String(title || ''), body: String(body || ''), kind: kind || '', acts: acts || null };
    if (same(cur, n) || queue.some(q => same(q, n))) return; // même message déjà affiché ou en attente
    if (!cur) return show(n);
    queue.push(n); while (queue.length > MAX_WAIT) { const i = queue.findIndex(q => q.kind !== 'warn' && !q.acts); queue.splice(i < 0 ? 0 : i, 1); } // trop de messages : les alertes d'abord
    if (!cur.held) plan(cur.at + cur.min - now());
  }
  return { notify, clear() { queue = []; if (timer) clearTimeout(timer); timer = null; if (cur) { cur.close(); cur = null; } }, waiting: () => queue.length };
}

/* Fenêtre réelle (Electron). */
function opener({ BrowserWindow, screen }) {
  return n => {
    const wa = screen().getPrimaryDisplay().workArea, W = 376, H = n.acts ? 120 : 85, put = h => ({ width: W, height: h, x: wa.x + wa.width - W - 12, y: wa.y + wa.height - h - 12 });
    const w = new BrowserWindow(Object.assign(put(H), { frame: false, transparent: true, resizable: false, movable: false,
      focusable: false, skipTaskbar: true, alwaysOnTop: true, show: false, hasShadow: false, backgroundColor: '#00000000',
      webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } }));
    w.setAlwaysOnTop(true, 'screen-saver');
    if (!n.acts) w.setIgnoreMouseEvents(true);
    // Clic sur un bouton : la page change seulement la fin de sa propre adresse (#choix=…, #pause, #suite), lue ici ; aucun pont vers l'app
    else w.webContents.on('did-navigate-in-page', (e, url) => { const m = String(url).match(/#(?:choix=(ok|no|x)|(pause|suite))$/); if (m) setImmediate(() => m[2] ? n.hold(m[2] === 'pause') : n.pick(m[1] === 'x' ? '' : m[1])); });
    w.loadFile(path.join(__dirname, '..', 'renderer', 'toast.html'), { hash: new URLSearchParams(Object.assign({ title: n.title, body: n.body, kind: n.kind, ms: n.ms }, n.acts ? { ok: n.acts.ok, no: n.acts.no } : {})).toString() });
    // Hauteur exacte du texte : aucune zone invisible autour qui arrêterait les clics
    w.once('ready-to-show', async () => {
      const h = await w.webContents.executeJavaScript("document.fonts.ready.then(() => document.getElementById('t').offsetHeight)").catch(() => 0);
      if (w.isDestroyed()) return; if (h > 20 && h < 200) w.setBounds(put(Math.ceil(h) + 16)); w.showInactive();
    });
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.webContents.on('will-navigate', e => e.preventDefault());
    return { close: () => { if (!w.isDestroyed()) w.destroy(); } };
  };
}
module.exports = { create, opener, life };
