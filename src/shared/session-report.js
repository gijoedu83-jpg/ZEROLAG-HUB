/* ZeroLag Hub — rapport de partie : à partir des mesures prises pendant le Boost, dit ce qui a limité le PC.
 * Mesures espacées (processeur et mémoire toutes les 5 s, carte graphique toutes les 15 s) : on cherche la tendance
 * sur toute la partie, pas les images une par une. Indicatif : les seuils sont volontairement prudents.
 * sample = { t, cpu, core, ram, gpu?, vram?, lim?, pg?, fps? }   (pourcentages ; gpu/vram/lim/pg absents entre deux lectures)
 *   lim : % Performance Limit du processeur (100 = aucune limite) · pg : pings de la box { n, ok, t: [ms], wifi } · fps : moyenne sur 5 s
 * info.fps = { fps, low1, med, frames, long, pause } (PresentMon, toute la partie) ou absent ; info.fpsWhy : raison de l'absence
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
      exe: info.exe || '', fps: info.fps || null, fpsWhy: info.fps ? '' : info.fpsWhy || '', thr: null, net: null,
      verdicts: []
    };
    // Bridage : part des mesures où Windows limitait la fréquence du processeur (chaleur ou alimentation)
    const l = s.filter(x => typeof x.lim === 'number' && x.lim > 0);
    if (l.length >= 4) out.thr = { pct: Math.round(100 * share(l, x => x.lim < 90)), min: Math.min(...l.map(x => x.lim)) };
    // Ping de la box : moyenne, pire 5 %, variation d'un ping au suivant, pertes
    const pg = s.filter(x => x.pg && x.pg.n), tt = [].concat(...pg.map(x => [].concat(x.pg.t || []))).filter(x => typeof x === 'number');
    if (pg.length >= 2) {
      const n = pg.reduce((a, x) => a + x.pg.n, 0), okn = pg.reduce((a, x) => a + (x.pg.ok || 0), 0), so = tt.slice().sort((a, b) => a - b);
      let jit = 0; for (let i = 1; i < tt.length; i++) jit += Math.abs(tt[i] - tt[i - 1]);
      out.net = { avg: tt.length ? Math.round(avg(tt)) : null, p95: so.length ? so[Math.min(so.length - 1, Math.floor(so.length * 0.95))] : null, jit: tt.length > 1 ? Math.round(jit / (tt.length - 1)) : 0, loss: n ? Math.round(100 * (1 - okn / n)) : 0, wifi: pg.some(x => x.pg.wifi) };
    }
    const V = (id, t, d) => out.verdicts.push({ id, t, d });
    const F = out.fps;
    if (dur < 120000 || g.length < 6) { V('short', 'Partie trop courte', 'Au moins 2 minutes de jeu sont nécessaires pour un rapport fiable.'); return out; }
    // Le fil principal d'un jeu change souvent de cœur : sur 5 s, le cœur le plus chargé dépasse rarement 90 %.
    // Un cœur à 70 % ou plus la moitié du temps (ou le processeur entier chargé) suffit à montrer qu'il retient la carte graphique.
    const gpuHigh = share(g, x => x.gpu >= 90), cpuBusy = share(s, x => x.core >= 70 || x.cpu >= 70);
    if (out.gpu >= 85 || gpuHigh >= 0.6) V('gpu', 'La carte graphique limite', 'Elle a tourné à ' + out.gpu + ' % en moyenne : c’est l’idéal, le reste du PC suit. Pour plus d’images par seconde, baissez la résolution ou la qualité graphique, ou activez DLSS / FSR / XeSS.');
    else if (out.gpu < 80 && (cpuBusy >= 0.5 || out.core >= 65 || out.cpu >= 60)) V('cpu', 'Le processeur limite', 'La carte graphique n’a tourné qu’à ' + out.gpu + ' % : elle attendait le processeur. Baissez les réglages qui le chargent (distance d’affichage, foule, ombres, physique) et fermez les applications ouvertes en fond.');
    else if (out.gpu < 70) V('cap', 'Images par seconde limitées', (F ? 'Environ ' + F.med + ' images par seconde, avec ' : '') + (F ? 'p' : 'P') + 'rocesseur et carte graphique peu chargés : le jeu était limité par une limite d’images par seconde ou la synchronisation verticale. C’est normal (moins de chaleur et de bruit) ; retirez la limite dans le jeu si vous voulez plus d’images.');
    else V('ok', 'Équilibré', 'Processeur et carte graphique bien utilisés, sans saturation nette.');
    if (out.ram >= 90) V('ram', 'Mémoire vive saturée', 'Jusqu’à ' + out.ram + ' % utilisés : Windows a dû écrire sur le disque, ce qui provoque des saccades. Fermez des applications avant de jouer, ou ajoutez de la mémoire.');
    // Saccades : 1 % low très en dessous de la moyenne, ou images de plus de 50 ms fréquentes
    if (F && F.fps >= 20 && (F.low1 < F.fps * 0.45 || F.long > Math.max(20, F.frames / 2000))) V('stutter', 'Saccades', '1 % low à ' + F.low1 + ' images par seconde pour ' + F.fps + ' en moyenne' + (F.long ? ', ' + F.long + ' image' + (F.long > 1 ? 's' : '') + ' de plus de 50 ms' : '') + ' : compilation des shaders (souvent au début, puis ça s’améliore), mémoire pleine, disque lent ou application en fond. Laissez le jeu préparer ses shaders, fermez les applications gourmandes, installez le jeu sur un SSD.');
    if (out.thr && out.thr.pct >= 25) V('thr', 'Processeur bridé', 'Fréquence limitée par Windows ' + out.thr.pct + ' % du temps (jusqu’à ' + out.thr.min + ' % de sa vitesse) : surchauffe (poussière, ventilateurs, pâte thermique) ou alimentation (mode économie d’énergie, portable sur batterie ou chargeur trop faible). Vérifiez la température et le mode d’alimentation.');
    if (out.net && (out.net.loss >= 2 || out.net.jit >= 8 || out.net.p95 >= 30)) V('net', 'Connexion locale instable', 'Ping de la box : ' + out.net.avg + ' ms en moyenne, pointes à ' + out.net.p95 + ' ms, variation ' + out.net.jit + ' ms' + (out.net.loss ? ', ' + out.net.loss + ' % de pertes' : '') + '. ' + (out.net.wifi ? 'En Wi-Fi : rapprochez-vous de la box ou, mieux, passez en câble Ethernet pour jouer en ligne.' : 'Vérifiez le câble, le port de la box et les téléchargements en cours sur le réseau.'));
    if (out.vram !== null && out.vram >= 95) V('vram', 'Mémoire vidéo pleine', 'Jusqu’à ' + out.vram + ' % utilisés : baissez la qualité des textures pour éviter les saccades.');
    return out;
  }

  const api = { report };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ZL_SESSION = api;
})(typeof window !== 'undefined' ? window : this);
