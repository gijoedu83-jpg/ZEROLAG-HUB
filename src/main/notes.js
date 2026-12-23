/* Notifications de l'app (pas celles de Windows) : petite fenêtre sans cadre en bas à droite, au-dessus du jeu (fenêtré / plein écran sans bordure),
 * sans prendre le focus ; détruite après quelques secondes → rien ne reste en mémoire. Une seule à la fois : la suivante attend que celle affichée ait pu être lue. */
'use strict';
const path = require('path');
const MIN = 4000, MAX_WAIT = 3; // temps minimum à l'écran quand une autre attend ; messages en attente gardés
/* Temps d'affichage selon la longueur du texte (environ 18 caractères lus par seconde), alertes un peu plus longues. */
const life = (title, body, kind) => Math.round(Math.max(kind === 'warn' ? 7500 : 5500, Math.min(11000, 2500 + 55 * (String(title).length + String(body || '').length))));

function create({ open, fallback, now, later }) {
  now = now || Date.now; later = later || setTimeout;
  let cur = null, queue = [], timer = null;
  const same = (a, b) => !!a && a.title === b.title && a.body === b.body;
  function next() {
    timer = null; const n = queue.shift(); if (cur) { const w = cur; cur = null; w.close(); } if (n) show(n);
  }
  function plan(ms) { if (timer) clearTimeout(timer); timer = later(next, Math.max(0, ms)); }
  function show(n) {
    n.at = now(); n.ms = life(n.title, n.body, n.kind); let w = null;
    try { w = open(n); } catch (e) { try { fallback(n); } catch (x) {} }
    cur = { title: n.title, body: n.body, at: n.at, ms: n.ms, close: () => { try { if (w) w.close(); } catch (e) {} } };
    plan(queue.length ? Math.min(MIN, n.ms) : n.ms + 800);
  }
  function notify(title, body, kind) {
    const n = { title: String(title || ''), body: String(body || ''), kind: kind || '' };
    if (same(cur, n) || queue.some(q => same(q, n))) return; // même message déjà affiché ou en attente
    if (!cur) return show(n);
    queue.push(n); while (queue.length > MAX_WAIT) { const i = queue.findIndex(q => q.kind !== 'warn'); queue.splice(i < 0 ? 0 : i, 1); } // trop de messages : les alertes d'abord
    plan(cur.at + Math.min(MIN, cur.ms) - now());
  }
  return { notify, clear() { queue = []; if (timer) clearTimeout(timer); timer = null; if (cur) { cur.close(); cur = null; } }, waiting: () => queue.length };
}

/* Fenêtre réelle (Electron). */
function opener({ BrowserWindow, screen }) {
  return n => {
    const wa = screen().getPrimaryDisplay().workArea, W = 400, H = 124;
    const w = new BrowserWindow({ width: W, height: H, x: wa.x + wa.width - W - 12, y: wa.y + wa.height - H - 12, frame: false, transparent: true, resizable: false, movable: false,
      focusable: false, skipTaskbar: true, alwaysOnTop: true, show: false, hasShadow: false, backgroundColor: '#00000000',
      webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
    w.setAlwaysOnTop(true, 'screen-saver');
    w.setIgnoreMouseEvents(true);
    w.loadFile(path.join(__dirname, '..', 'renderer', 'toast.html'), { hash: new URLSearchParams({ title: n.title, body: n.body, kind: n.kind, ms: n.ms }).toString() });
    w.once('ready-to-show', () => { if (!w.isDestroyed()) w.showInactive(); });
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.webContents.on('will-navigate', e => e.preventDefault());
    return { close: () => { if (!w.isDestroyed()) w.destroy(); } };
  };
}
module.exports = { create, opener, life };
