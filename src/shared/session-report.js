/* ZeroLag Hub — rapport de partie : à partir des mesures prises pendant le Boost, dit ce qui a limité le PC.
 * Mesures espacées (processeur et mémoire toutes les 5 s, carte graphique toutes les 15 s) : on cherche la tendance
 * sur toute la partie, pas les images une par une. Indicatif : les seuils sont volontairement prudents.
 * sample = { t, cpu, core, ram, gpu?, vram? }   (pourcentages ; gpu/vram absents entre deux lectures)
 */
(function (root) {
  'use strict';
  const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  const share = (a, f) => (a.length ? a.filter(f).length / a.length : 0);

  function report(samples, info) {
    info = info || {};
    const s = (samples || []).filter(x => x && typeof x.cpu === 'number');
    const g = s.filter(x => typeof x.gpu === 'number');
    const dur = s.length > 1 ? s[s.length - 1].t - s[0].t : 0;
    const out = {
      at: s.length ? s[0].t : Date.now(), dur, game: info.game || '',
      cpu: Math.round(avg(s.map(x => x.cpu))), core: Math.round(avg(s.map(x => x.core || 0))),
      ram: Math.round(Math.max(0, ...s.map(x => x.ram || 0))),
      gpu: g.length ? Math.round(avg(g.map(x => x.gpu))) : null,
      vram: g.some(x => typeof x.vram === 'number') ? Math.round(Math.max(0, ...g.map(x => x.vram || 0))) : null,
      verdicts: []
    };
    const V = (id, t, d) => out.verdicts.push({ id, t, d });
    if (dur < 120000 || g.length < 6) { V('short', 'Partie trop courte', 'Au moins 2 minutes de jeu sont nécessaires pour un rapport fiable.'); return out; }
    // Le fil principal d'un jeu change souvent de cœur : sur 5 s, le cœur le plus chargé dépasse rarement 90 %.
    // Un cœur à 70 % ou plus la moitié du temps (ou le processeur entier chargé) suffit à montrer qu'il retient la carte graphique.
    const gpuHigh = share(g, x => x.gpu >= 90), cpuBusy = share(s, x => x.core >= 70 || x.cpu >= 70);
    if (out.gpu >= 85 || gpuHigh >= 0.6) V('gpu', 'La carte graphique limite', 'Elle a tourné à ' + out.gpu + ' % en moyenne : c’est l’idéal, le reste du PC suit. Pour plus d’images par seconde, baissez la résolution ou la qualité graphique, ou activez DLSS / FSR / XeSS.');
    else if (out.gpu < 80 && (cpuBusy >= 0.5 || out.core >= 65 || out.cpu >= 60)) V('cpu', 'Le processeur limite', 'La carte graphique n’a tourné qu’à ' + out.gpu + ' % : elle attendait le processeur. Baissez les réglages qui le chargent (distance d’affichage, foule, ombres, physique) et fermez les applications ouvertes en fond.');
    else if (out.gpu < 70) V('cap', 'Images par seconde limitées', 'Processeur et carte graphique peu chargés : le jeu était limité par une limite d’images par seconde ou la synchronisation verticale. C’est normal (moins de chaleur et de bruit) ; retirez la limite dans le jeu si vous voulez plus d’images.');
    else V('ok', 'Équilibré', 'Processeur et carte graphique bien utilisés, sans saturation nette.');
    if (out.ram >= 90) V('ram', 'Mémoire vive saturée', 'Jusqu’à ' + out.ram + ' % utilisés : Windows a dû écrire sur le disque, ce qui provoque des saccades. Fermez des applications avant de jouer, ou ajoutez de la mémoire.');
    if (out.vram !== null && out.vram >= 95) V('vram', 'Mémoire vidéo pleine', 'Jusqu’à ' + out.vram + ' % utilisés : baissez la qualité des textures pour éviter les saccades.');
    return out;
  }

  const api = { report };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ZL_SESSION = api;
})(typeof window !== 'undefined' ? window : this);
