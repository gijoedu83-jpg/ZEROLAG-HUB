/* Le jeu est-il devant ? Lecture de l'ordre des fenêtres par Electron (la liste des « fenêtres à partager », sans aucune image capturée) :
 * la première de la liste est celle du dessus. Ni script, ni code natif, ni lecture du contenu des autres fenêtres ; rien n'est enregistré.
 * Les surcouches d'autres logiciels (pilote, Discord…) restent toujours au-dessus du jeu : reconnues à leur titre, ou apprises. */
'use strict';
const OVERLAY = /overlay|superposition|rivatuner|\brtss\b/i, PAGE = /(chrome|edge|firefox|opera|brave)\s*$/i;
const num = id => String(id || '').split(':')[1] || '';

/* list() → [{ id: 'window:123:0', name }] du dessus vers le dessous ; handles(programme) → numéros de fenêtre du jeu ; mine() → fenêtres de ZeroLag à ignorer ;
 * alone() → un seul écran. État : null = fenêtre du jeu pas encore trouvée, true = devant, false = une autre fenêtre est devant. */
function create({ list, handles, mine, alone, now }) {
  now = now || Date.now;
  let exe = '', prog = '', seen = false, game = new Set(), ignore = new Set(), above = [], state = null, busy = false, hAt = 0, hBusy = false, tries = 0, directAt = 0;
  function reset(x) { exe = x; prog = String(x).toLowerCase(); seen = false; game = new Set(); above = []; state = null; hAt = 0; tries = 0; directAt = 0; }
  async function find() {
    if (hBusy || now() - hAt < (tries < 5 ? 2500 : 10000)) return; hBusy = true; hAt = now(); tries++; const me = prog;
    try { const r = [].concat(await handles(me) || []).map(String).filter(x => /^[1-9]\d*$/.test(x)); if (me === prog && r.length) game = new Set(r); } catch (e) {}
    hBusy = false;
  }
  /* mode : affichage du jeu mesuré ('direct' = rien ne le recouvre) ; app : programme réellement mesuré (le jeu peut être lancé par un autre) */
  async function check(x, mode, app) {
    if (!x) { reset(''); return null; } if (x !== exe) reset(x);
    if (app && app !== prog) { prog = app; game = new Set(); seen = false; state = null; hAt = 0; tries = 0; } if (busy) return state; busy = true;
    try {
      const me = exe, own = new Set([].concat(mine ? mine() : []).map(num)), L = (await list()).map(s => ({ n: num(s.id), t: s.name || '' })).filter(s => s.n && !own.has(s.n)); if (me !== exe) return state;
      const i = L.findIndex(s => game.has(s.n));
      if (i < 0) { find(); if (seen) state = false; above = []; return state; } // fenêtre du jeu disparue de la liste : réduite, fermée ou recréée
      tries = 0; seen = true; const up = L.slice(0, i), under = new Set(L.slice(i + 1).map(s => s.n));
      under.forEach(n => ignore.delete(n));
      // Une fenêtre qui était au-dessus passe dessous : le jeu vient de repasser devant ; ce qui reste au-dessus y est toujours (surcouche)
      if (above.some(n => under.has(n))) up.forEach(s => ignore.add(s.n));
      // Un seul écran et jeu en affichage direct depuis 2 s : rien ne le recouvre
      if (mode === 'direct' && alone && alone()) { if (!directAt) directAt = now(); if (now() - directAt >= 2000) up.forEach(s => ignore.add(s.n)); } else directAt = 0;
      above = up.map(s => s.n);
      state = up.every(s => ignore.has(s.n) || (OVERLAY.test(s.t) && !PAGE.test(s.t)));
      return state;
    } catch (e) { return state; } finally { busy = false; }
  }
  return { check, state: () => state, tries: () => tries, _ignore: ignore };
}
module.exports = { create };
