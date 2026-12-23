/* ZeroLag Hub — suivi des FPS par jeu et test du Boost. Calculs seulement : aucune mesure en plus, tout part des rapports de partie.
 * Une partie gardée = { at, g: jeu, x: programme, f: FPS moyen, l: 1% low, s: saccades, d: durée (ms), vd: conclusion du rapport, c: images plafonnées,
 *   gn / gv : carte graphique et version du pilote, win : version de Windows }. Tout reste sur le PC.
 * L'app constate ce qui a changé entre deux parties ; elle n'affirme jamais que c'est la cause. */
(function (root) {
  'use strict';
  const PER_GAME = 40, MAX = 300, SHOWN = 20; // parties gardées par jeu, en tout, et affichées
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };
  const share = (a, f) => (a.length ? a.filter(f).length / a.length : 0);
  const key = r => String(r.g || '').toLowerCase();

  /* Rapport de partie → résumé de quelques nombres. Sans mesure des FPS, rien à suivre. */
  function rec(r) {
    if (!r || !r.game || !r.fps || !(r.fps.fps > 0)) return null;
    const o = { at: r.at, g: r.game, x: String(r.exe || '').split('\\').pop().toLowerCase(), f: r.fps.fps, l: r.fps.low1 || 0, s: r.fps.long || 0, d: r.dur || 0, vd: ((r.verdicts || [])[0] || {}).id || '' }, p = r.pc || {};
    if (r.cap) o.c = r.cap; if (p.gn) o.gn = p.gn; if (p.gv) o.gv = p.gv; if (p.win) o.win = p.win;
    return o;
  }
  /* Ajout d'une partie : la plus récente en premier, les plus anciennes de chaque jeu oubliées. */
  function add(list, o) {
    const n = {}, out = [];
    for (const r of [o].concat(list || [])) { if (!r) continue; const k = key(r); n[k] = (n[k] || 0) + 1; if (n[k] <= PER_GAME && out.length < MAX) out.push(r); }
    return out;
  }
  /* Parties d'un même jeu, de la plus ancienne à la plus récente. */
  function games(list) {
    const m = new Map();
    for (const r of (list || []).slice().sort((a, b) => a.at - b.at)) { const k = key(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
    return [...m.values()].map(l => ({ name: l[l.length - 1].g, key: key(l[0]), list: l })).sort((a, b) => b.list[b.list.length - 1].at - a.list[a.list.length - 1].at);
  }

  /* Ce qui a changé entre deux parties. hist : historique de ZeroLag ; tweak(id) : vrai pour un réglage de Windows (un nettoyage n'en est pas un). */
  function changes(a, b, hist, tweak) {
    const out = [], brand = n => (/nvidia|geforce/i.test(n) ? 'NVIDIA' : /amd|radeon/i.test(n) ? 'AMD' : /intel|arc/i.test(n) ? 'Intel' : 'graphique');
    if (a.gn && b.gn && a.gn !== b.gn) out.push({ k: 'gpu', t: 'carte graphique', s: 'Carte graphique' });
    else if (a.gv && b.gv && a.gv !== b.gv) out.push({ k: 'drv', t: 'pilote ' + brand(b.gn || ''), s: 'Pilote ' + brand(b.gn || '') });
    if (a.win && b.win && a.win !== b.win) out.push({ k: 'win', t: 'mise à jour de Windows', s: 'Windows' });
    const h = (hist || []).filter(x => x.at > a.at && x.at < b.at), pr = h.find(x => x.id === 'preset'), bk = h.find(x => x.id === 'restore' || x.id === 'defaults'); // le plus récent en premier
    const set = [...new Map(h.filter(x => (/^exe:/.test(x.id || '') ? !b.x || String(x.id).toLowerCase().endsWith('\\' + b.x) : tweak && tweak(x.id))).map(x => [x.id, x])).values()];
    if (bk) out.push({ k: 'set', t: bk.id === 'restore' ? 'PC d’origine restauré' : 'valeurs de Windows remises', s: bk.id === 'restore' ? 'PC d’origine' : 'Valeurs Windows' });
    else if (pr) out.push({ k: 'set', t: 'profil ' + pr.what, s: 'Profil ' + pr.what });
    else if (set.length) out.push({ k: 'set', t: set.length === 1 ? '« ' + set[0].title + ' »' : set.length + ' réglages', s: set.length === 1 ? (set[0].title.length > 24 ? '1 réglage' : set[0].title) : set.length + ' réglages' });
    return out;
  }

  /* Baisse durable : les dernières parties (3 à 8) toutes nettement sous les précédentes. Une partie isolée ne compte jamais.
   * Écartées : parties de moins de 5 minutes, sur batterie, ou sur la puce intégrée. Images plafonnées depuis : limite choisie, pas une baisse. */
  function drop(list) {
    const L = (list || []).filter(r => r.f > 0 && r.d >= 300000 && r.vd !== 'bat' && r.vd !== 'chip'), n = L.length;
    const look = (get, min, k) => {
      for (let m = Math.min(8, n - 3); m >= 3; m--) {
        const R = L.slice(n - m), B = L.slice(Math.max(0, n - m - 5), n - m), was = med(B.map(get)), now = med(R.map(get)), top = Math.max(...R.map(get));
        if (!was || 1 - now / was < min || share(B, x => get(x) > top) < 0.8 || share(R, x => x.c) >= 0.5) continue;
        return { k, pct: Math.round(100 * (1 - now / was)), was: Math.round(was), now: Math.round(now), n: m, since: R[0].at, a: B[B.length - 1], b: R[0] };
      }
      return null;
    };
    return n < 6 ? null : look(r => r.f, 0.08, 'avg') || look(r => r.l, 0.2, 'low');
  }

  /* Test du Boost : une partie sans, une partie avec. Deux parties ne sont jamais identiques : sous 5 % en moyenne et 10 % dans les pires moments,
   * aucun gain n'est annoncé. */
  const TEST_MIN = 8 * 60000;
  function result(off, on) {
    const pc = (a, b) => (a > 0 ? Math.round(100 * (b / a - 1)) : 0), avg = pc(off.f, on.f), low = pc(off.l, on.l);
    const ra = off.s / Math.max(1, off.d), rb = on.s / Math.max(1, on.d), few = off.s + on.s < 6; // quelques saccades sur toute la partie : le hasard
    const ratio = few ? 1 : ra && rb ? (ra >= rb ? ra / rb : -rb / ra) : ra ? 99 : rb ? -99 : 1;
    const up = low >= 10 || avg >= 5, down = low <= -10 || avg <= -5, main = low >= 10 && low >= avg ? 'low' : avg >= 5 ? 'avg' : low >= 10 ? 'low' : '';
    let id = up && !down ? 'gain' : down && !up ? 'loss' : 'none';
    if (id !== 'gain' && off.c && on.c && Math.abs(off.c - on.c) <= Math.max(3, off.c * 0.03)) id = 'cap'; // images limitées des deux côtés : rien à gagner en images par seconde
    const bat = (off.vd === 'bat') !== (on.vd === 'bat');
    const T = {
      gain: ['Le Boost est utile sur votre PC', main === 'low' ? (avg >= 5 ? 'Plus d’images en moyenne, et surtout moins de ralentissements.' : 'Moins de ralentissements dans les pires moments. La moyenne, elle, bouge peu.') : 'Plus d’images en moyenne pendant toute la partie.'],
      none: ['Aucun gain mesurable', 'L’écart est trop faible pour être sûr : votre PC servait déjà bien le jeu. Le Boost garde son intérêt quand des programmes tournent en fond.'],
      loss: ['Pas de gain dans ce test', 'La partie avec le Boost a été moins fluide. C’est souvent la carte, le mode ou l’affluence qui change : refaites le test dans les mêmes conditions.'],
      cap: ['Images déjà au maximum', 'Les deux parties sont restées à environ ' + (on.c || 0) + ' images par seconde : une limite (jeu, pilote ou écran) empêche de voir un gain.']
    }[id];
    return { id, main: id === 'gain' ? main : '', pct: id === 'gain' ? (main === 'low' ? low : avg) : 0, avg, low, ratio: +ratio.toFixed(1), t: T[0], d: T[1] + (bat ? ' Attention : une seule des deux parties a été jouée sur batterie.' : '') };
  }

  const api = { rec, add, games, changes, drop, result, TEST_MIN, SHOWN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ZL_TREND = api;
})(typeof window !== 'undefined' ? window : globalThis);
