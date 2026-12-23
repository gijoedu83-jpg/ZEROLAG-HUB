/* ZeroLag Hub — rapport de partie : à partir des mesures prises pendant le Boost, dit ce qui a limité le PC.
 * Mesures espacées (processeur et mémoire toutes les 5 s, carte graphique toutes les 15 s) : on cherche la tendance
 * sur toute la partie, pas les images une par une. Indicatif : les seuils sont volontairement prudents.
 * sample = { t, cpu, core, ram, rf?, gpu?, vram?, lim?, pg?, nw?, fps?, lg?, off?, gt?, gth?, gus?, bat? }   (pourcentages ; gpu/vram/lim/pg absents entre deux lectures)
 *   rf : mémoire vive libre (Mo) · lg : saccades depuis la mesure précédente · off : jeu réduit ou caché (aucune image affichée) ·
 *   gt / gth / gus : NVIDIA, température, fréquence baissée par la chaleur, utilisation
 *   bat : PC sur batterie · nw : trafic de la connexion, tous programmes confondus { rx, tx } en Mb/s (moyenne sur 15 s)
 *   lim : % Performance Limit du processeur (100 = aucune limite) · pg : pings de la box { n, ok, t: [ms], wifi } · fps : moyenne sur 5 s
 * info.fps = { fps, low1, med, frames, long, pause } (PresentMon, toute la partie) ou absent ; info.fpsWhy : raison de l'absence
 * info.pc = { gn, gv, win } : carte graphique, version du pilote, version de Windows (suivi des FPS par jeu)
 * info.ramGb, info.hz : mémoire installée et fréquence de l'écran du jeu (les seuils et les textes en dépendent)
 */
(function (root) {
  'use strict';
  const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  const share = (a, f) => (a.length ? a.filter(f).length / a.length : 0);
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };
  /* Programmes connus : nom lisible + conseil. Les autres gardent le nom de leur .exe. */
  const PROCS = [
    [/^(msmpeng|mpdefendercoreservice|nissrv)$/, 'Antivirus Microsoft Defender', 'L’antivirus analysait des fichiers pendant la partie (analyse programmée ou fichiers du jeu) : lancez les analyses complètes en dehors de vos parties.'],
    [/^(searchindexer|searchprotocolhost|searchfilterhost)$/, 'Indexation Windows', '« Mettre Windows en pause » dans le Boost l’évite (mode administrateur).'],
    [/^(tiworker|trustedinstaller|wuauclt|mousocoreworker|usoclient)$/, 'Windows Update', '« Mettre Windows en pause » dans le Boost l’évite (mode administrateur).'],
    [/^(onedrive|dropbox|googledrivefs|icloudservices|idrive)$/, 'Synchronisation cloud', '« Suspendre la synchronisation cloud » dans le Boost l’évite.'],
    [/^(chrome|msedge|firefox|opera|brave|vivaldi|msedgewebview2)$/, 'Navigateur', 'Fermez le navigateur pendant la partie (Jeux › Boost › Applications à fermer).'],
    [/^discord$/, 'Discord', 'Dans Discord, désactivez l’accélération matérielle et l’overlay si vous ne vous en servez pas.'],
    [/^(obs64|obs32)$/, 'OBS', 'Normal si vous enregistrez ou diffusez ; sinon fermez-le.'],
    [/^(steam|steamservice|epicgameslauncher|epicwebhelper|eadesktop|eabackgroundservice|battle\.net|agent|upc|ubisoftconnect|riotclientservices|galaxyclient)$/, 'Lanceur de jeux', 'Sans doute une mise à jour ou un téléchargement de jeu : dans le lanceur, interdisez les téléchargements pendant que vous jouez.'],
    [/^(easyanticheat\w*|beservice\w*|vgc|vgtray|faceitclient|faceitservice)$/, 'Anti-triche du jeu', 'Il fait partie du jeu : rien à fermer.'],
    [/^steamwebhelper$/, 'Steam (pages web)', 'Fermez la fenêtre de Steam (laissez-le dans la barre des tâches) et désactivez l’overlay Steam si inutile.'],
    [/^(nvcontainer|nvidia share|nvidia overlay|nvsphelper64)$/, 'Superposition NVIDIA', 'Désactivez l’enregistrement instantané de l’application NVIDIA si vous ne vous en servez pas.'],
    [/^compattelrunner$/, 'Télémétrie Windows', 'Tâche de Windows ponctuelle : rien à faire si elle reste rare.'],
    [/^memory compression$/, 'Compression mémoire de Windows', 'La mémoire vive était presque pleine : fermez des applications avant de jouer.'],
    [/^(spotify)$/, 'Spotify', 'Dans Spotify, désactivez l’accélération matérielle.'],
    [/^system$/, 'Windows (pilotes et disque)', 'Activité des pilotes ou du disque : vérifiez l’onglet Entretien › Pilotes.']
  ];
  /* Graphique intégré au processeur : sa mémoire réservée est toujours pleine, elle ne dit rien. */
  const IGPU = /intel.*\b(hd|uhd|iris)\b|intel(\(r\))? (arc(\(tm\))? )?(\d{3}[a-z] )?(graphics|gpu)$|radeon\(tm\)( vega \d+)? graphics|radeon(\(tm\))? \d{3}m\b|radeon graphics|vega \d+ graphics/i;
  const pctl = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * p))] : 0; };
  function procLabel(n) { const k = String(n || '').toLowerCase().replace(/\.exe$/, ''); const m = PROCS.find(p => p[0].test(k)); return m ? { l: m[1], a: m[2] } : { l: String(n || '') + '.exe', a: '' }; }
  /* Moyenne par programme sur une liste de relevés (absent = 0). */
  function procAvg(tops) {
    const sum = {};
    for (const t of tops) for (const p of t) { const k = procLabel(p.n).l; const o = sum[k] || (sum[k] = { n: p.n, l: k, c: 0, io: 0 }); o.c += p.c || 0; o.io += p.io || 0; }
    return Object.values(sum).map(o => ({ n: o.n, l: o.l, c: +(o.c / tops.length).toFixed(1), io: +(o.io / tops.length).toFixed(1) }));
  }

  /* Courbe de la partie : 72 points au plus. { f: [FPS moyens], s: [saccades], d: durée d'un point (ms) } ; jeu réduit et pauses exclus. */
  function curve(all, dur) {
    const n = Math.min(72, Math.floor(dur / 10000)); if (n < 8 || all.filter(x => typeof x.fps === 'number').length < 8) return null;
    const d = dur / n, B = Array.from({ length: n }, () => ({ f: [], s: 0 })); let t = 0;
    all.forEach((x, i) => { if (x.off) return; if (i) t += Math.min(15000, x.t - all[i - 1].t); const b = B[Math.min(n - 1, Math.floor(t / d))]; if (typeof x.fps === 'number') b.f.push(x.fps); b.s += x.lg || 0; });
    let last = (B.find(b => b.f.length) || { f: [0] }).f[0]; // point sans mesure : valeur précédente gardée
    return { f: B.map(b => (last = b.f.length ? Math.round(avg(b.f)) : Math.round(last))), s: B.map(b => b.s), d: Math.round(d) };
  }

  function report(samples, info) {
    info = info || {};
    const all = (samples || []).filter(x => x && typeof x.cpu === 'number'), s = all.filter(x => !x.off); // jeu réduit ou caché : ces moments ne comptent pas
    let g = s.filter(x => typeof x.gpu === 'number');
    if (g.length < 4) { const u = s.filter(x => typeof x.gus === 'number'); if (u.length > g.length) g = u.map(x => Object.assign({}, x, { gpu: x.gus })); } // compteurs de Windows absents : valeur du pilote NVIDIA
    let dur = 0; for (let i = 1; i < all.length; i++) if (!all[i].off) dur += Math.min(15000, all[i].t - all[i - 1].t); // temps de jeu réel (pauses et jeu réduit exclus)
    const rf = s.filter(x => typeof x.rf === 'number'), low = x => x.rf < 1024, vr = s.filter(x => typeof x.vram === 'number');
    const out = {
      v: 2, at: s.length ? s[0].t : Date.now(), dur, game: info.game || '',
      cpu: Math.round(avg(s.map(x => x.cpu))), core: Math.round(avg(s.map(x => x.core || 0))),
      ram: Math.round(Math.max(0, ...s.map(x => x.ram || 0))),
      gpu: g.length ? Math.round(avg(g.map(x => x.gpu))) : null,
      vram: vr.length ? Math.round(Math.max(0, ...vr.map(x => x.vram))) : null,
      exe: info.exe || '', pc: info.pc || undefined, fps: info.fps || null, fpsWhy: info.fps ? '' : info.fpsWhy || '', thr: null, net: null,
      verdicts: []
    };
    // Bridage : part des mesures où Windows limitait la fréquence du processeur (chaleur ou alimentation)
    const l = s.filter(x => typeof x.lim === 'number' && x.lim > 0);
    if (l.length >= 4) out.thr = { pct: Math.round(100 * share(l, x => x.lim < 90)), min: Math.min(...l.map(x => x.lim)) };
    // Ping de la box : moyenne, pire 5 %, variation d'un ping au suivant, pertes
    const pg = s.filter(x => x.pg && x.pg.n), tt = [].concat(...pg.map(x => [].concat(x.pg.t || []))).filter(x => typeof x === 'number');
    if (pg.length >= 2 && tt.length) { // box qui ne répond pas au ping : non mesuré
      const n = pg.reduce((a, x) => a + x.pg.n, 0), okn = pg.reduce((a, x) => a + (x.pg.ok || 0), 0), so = tt.slice().sort((a, b) => a - b);
      let jit = 0; for (let i = 1; i < tt.length; i++) jit += Math.abs(tt[i] - tt[i - 1]);
      out.net = { avg: tt.length ? Math.round(avg(tt)) : null, p95: so.length ? so[Math.min(so.length - 1, Math.floor(so.length * 0.95))] : null, jit: tt.length > 1 ? Math.round(jit / (tt.length - 1)) : 0, loss: n ? Math.round(100 * (1 - okn / n)) : 0, lost: n - okn, n, wifi: pg.some(x => x.pg.wifi) };
    }
    // Connexion occupée : un jeu en ligne reçoit moins de 5 Mb/s ; bien au-delà, autre chose télécharge ou envoie (au moins 1 minute en tout)
    const nw = s.filter(x => x.nw), hv = nw.filter(x => x.nw.rx >= 15 || x.nw.tx >= 4);
    if (hv.length >= 4) { const up = avg(hv.map(x => x.nw.tx)) >= 4 && avg(hv.map(x => x.nw.rx)) < 15; out.dl = { min: Math.max(1, Math.round(hv.length / 4)), mb: Math.round(avg(hv.map(x => (up ? x.nw.tx : x.nw.rx)))), up }; }
    // Applications en fond : relevés toutes les 15 s (temps processeur et lectures / écritures depuis le relevé précédent)
    const T = s.filter(x => Array.isArray(x.top));
    if (T.length >= 4) {
      const bg = procAvg(T.map(x => x.top)).filter(p => p.c >= 3 || p.io >= 5).sort((a, b) => (b.c + b.io) - (a.c + a.io)).slice(0, 3);
      if (bg.length) out.bg = bg;
      // Moments de saccade (images bien plus longues que d'habitude, ou images par seconde bien sous la normale), d'après PresentMon
      const f = s.filter(x => typeof x.fps === 'number');
      if (f.length >= 6) {
        const m = med(f.map(x => x.fps)), bad = x => (x.lg || 0) > 0 || (typeof x.fps === 'number' && x.fps < m * 0.6);
        const inSt = x => s.some(y => y.t > x.t - 15000 && y.t <= x.t && bad(y));
        const st = T.filter(inSt), calm = T.filter(x => !inSt(x));
        if (st.length >= 2) { // un seul relevé : peut être un hasard
          const A = procAvg(st.map(x => x.top)), B = calm.length ? procAvg(calm.map(x => x.top)) : [];
          const L = A.filter(p => (p.c >= 3 || p.io >= 5) && (() => { const q = B.find(z => z.l === p.l); return !q || (p.c + p.io) >= 1.5 * (q.c + q.io); })())
            .sort((a, b) => (b.c + b.io) - (a.c + a.io)).slice(0, 3);
          out.cul = { n: st.length, of: T.length, list: L };
        }
      }
    }
    // Carte graphique NVIDIA : température et fréquence (nvidia-smi)
    const gt = s.filter(x => typeof x.gt === 'number');
    if (gt.length >= 4) {
      const kn = gt.filter(x => typeof x.gth === 'boolean'), hot = gt.filter(x => x.gt >= 80 && x.gclk && x.gmax);
      // Fréquence baissée par la chaleur : dit par le pilote ; à défaut (ancien pilote), fréquence nettement sous le maximum carte brûlante
      const drop = kn.length >= 4 ? share(kn, x => x.gth) >= 0.1 : hot.length >= 3 && share(hot, x => x.gclk < x.gmax * 0.7) >= 0.5;
      out.gtemp = { avg: Math.round(avg(gt.map(x => x.gt))), max: Math.max(...gt.map(x => x.gt)), clk: gt.some(x => x.gclk) ? Math.round(avg(gt.filter(x => x.gclk).map(x => x.gclk))) : null, drop };
    }
    const V = (id, t, d) => out.verdicts.push({ id, t, d });
    const F = out.fps, hz = info.hz >= 50 ? info.hz : 0;
    if (dur < 115000) { V('short', 'Partie trop courte', 'Au moins 2 minutes de jeu sont nécessaires pour un rapport fiable.'); return out; }
    // Images plafonnées : la moyenne de chaque tranche de 5 s reste collée au même maximum (un PC à fond varie avec les scènes)
    const cv = out.fps && curve(all, dur); if (cv) out.c = cv;
    // Sur batterie, tout est ralenti : dit en premier, c'est l'explication principale
    const bat = share(s, x => x.bat);
    if (bat >= 0.2) V('bat', 'Sur batterie', (bat >= 0.95 ? 'Partie jouée sur batterie' : 'Sur batterie pendant ' + Math.round(100 * bat) + ' % de la partie') + ' : Windows et le fabricant réduisent la puissance du processeur et de la carte graphique. Branchez le chargeur pour retrouver tous vos FPS.');
    // Carte NVIDIA presque inactive pendant qu'une autre puce travaille : Windows a lancé le jeu sur le graphique intégré
    const nvU = s.filter(x => typeof x.gus === 'number'), rawG = s.filter(x => typeof x.gpu === 'number'), chip = nvU.length >= 4 && rawG.length >= 4 && share(nvU, x => x.gus < 10) >= 0.9 && avg(rawG.map(x => x.gpu)) >= 50;
    const fs = s.filter(x => typeof x.fps === 'number').map(x => x.fps), top = pctl(fs, 0.9), cap = fs.length >= 12 && share(fs, x => x >= top * 0.97) >= 0.5 ? Math.round(top) : 0;
    const atHz = !!cap && !!hz && cap >= hz * 0.9 && cap <= hz * 1.03; // G-Sync / FreeSync + Reflex : un peu sous la fréquence de l'écran
    if (cap) out.cap = cap;
    // Le fil principal d'un jeu change souvent de cœur : sur 5 s, le cœur le plus chargé dépasse rarement 90 %.
    // Un cœur à 70 % ou plus la moitié du temps (ou le processeur entier chargé) suffit à montrer qu'il retient la carte graphique.
    const gpuHigh = share(g, x => x.gpu >= 90), cpuBusy = share(s, x => x.core >= 70 || x.cpu >= 70), full = out.gpu >= 90 || gpuHigh >= 0.6;
    if (chip) V('chip', 'Le jeu tourne sur la puce intégrée', 'Votre carte NVIDIA est restée presque inactive (' + Math.round(avg(nvU.map(x => x.gus))) + ' %) : le jeu utilisait l’autre puce graphique, bien moins puissante. Dans Jeux › Mes jeux, activez « GPU dédié » pour ce jeu, puis relancez-le.');
    else if (g.length < 4) V('nogpu', 'Carte graphique non mesurée', 'Windows n’a pas donné son utilisation pendant cette partie : impossible de dire ce qui limitait le PC. Les autres mesures restent valables.');
    else if (cap && (atHz || !full)) {
      if (atHz) V('cap', 'Au maximum de votre écran', 'Environ ' + cap + ' images par seconde, tenues presque tout le temps, pour un écran à ' + hz + ' Hz : rien à gagner, le PC suit.');
      else V('cap', 'Images par seconde limitées', 'Bloqué à environ ' + cap + ' images par seconde alors que le PC pouvait faire plus : limite dans le jeu, dans le pilote ou synchronisation verticale.' + (hz && cap < hz * 0.9 ? ' Votre écran monte à ' + hz + ' Hz : relevez cette limite si le jeu le permet.' : ' C’est normal si vous l’avez choisie (moins de chaleur et de bruit).'));
    }
    else if (full || out.gpu >= 85) V('gpu', 'La carte graphique limite', 'Elle a tourné à ' + out.gpu + ' % en moyenne : c’est l’idéal, le reste du PC suit. Pour plus d’images par seconde, baissez la résolution ou la qualité graphique, ou activez DLSS / FSR / XeSS.');
    else if (out.gpu < 80 && (cpuBusy >= 0.5 || out.core >= 65 || out.cpu >= 60)) V('cpu', 'Le processeur limite', 'La carte graphique n’a tourné qu’à ' + out.gpu + ' % : elle attendait le processeur. Baissez les réglages qui le chargent (distance d’affichage, foule, ombres, physique) et fermez les applications ouvertes en fond.' + (F ? '' : ' Sans mesure des FPS, une limite d’images dans le jeu peut donner le même résultat.'));
    else if (out.gpu < 70) V('cap', 'Images par seconde limitées', (F ? 'Environ ' + F.med + ' images par seconde, avec ' : '') + (F ? 'p' : 'P') + 'rocesseur et carte graphique peu chargés : une limite d’images par seconde, la synchronisation verticale ou les menus. C’est normal si vous l’avez choisie (moins de chaleur et de bruit).');
    else V('ok', 'Équilibré', 'Processeur et carte graphique bien utilisés, sans saturation nette.');
    // Mémoire vive : ce qui compte est ce qu'il reste (90 % de 64 Go laisse 6 Go libres), et pendant combien de temps
    const lowRam = rf.length ? share(rf, low) >= 0.1 : out.ram >= 90;
    if (lowRam) V('ram', 'Mémoire vive saturée', (rf.length ? 'Moins de 1 Go libre pendant ' + Math.round(100 * share(rf, low)) + ' % de la partie' : 'Jusqu’à ' + out.ram + ' % utilisés') + ' : Windows se rabat alors sur le disque, d’où des saccades. Fermez des applications avant de jouer' + (info.ramGb && info.ramGb > 20 ? '.' : ', ou ajoutez de la mémoire.'));
    const fullV = vr.length >= 4 && share(vr, x => x.vram >= 95) >= 0.2;
    // Saccades : 1 % low très en dessous de la moyenne, ou au moins 6 par minute. Surtout au début = shaders (normal, passe tout seul).
    const lgs = s.filter(x => x.lg > 0), tot = lgs.reduce((n, x) => n + x.lg, 0), early = lgs.filter(x => x.t - out.at < 300000).reduce((n, x) => n + x.lg, 0), warm = dur >= 600000 && tot >= 20 && early >= 0.7 * tot;
    if (F && F.fps >= 20 && (F.low1 < F.fps * 0.4 || F.long >= 6 * dur / 60000)) V('stutter', warm ? 'Saccades au début de la partie' : 'Saccades', '1% low à ' + F.low1 + ' images par seconde pour ' + F.fps + ' en moyenne' + (F.long ? ', ' + F.long + ' saccade' + (F.long > 1 ? 's' : '') : '') + '. ' +
      (warm ? 'Presque toutes dans les 5 premières minutes : le jeu prépare ses shaders. Normal après une mise à jour du jeu ou du pilote, cela disparaît ensuite.'
        : out.cul && out.cul.list.length ? 'Une application était active à ces moments : voir ci-dessous.'
        : lowRam ? 'La mémoire vive pleine en est la cause la plus probable.'
        : fullV ? 'La mémoire vidéo pleine en est la cause la plus probable : baissez la qualité des textures.'
        : 'Causes fréquentes : shaders préparés pendant le jeu (laissez-le finir au premier lancement), jeu installé sur un disque dur, chargements entre les zones.'));
    if (out.thr && out.thr.pct >= 25 && bat < 0.5) V('thr', 'Processeur bridé', 'Fréquence limitée par Windows ' + out.thr.pct + ' % du temps (jusqu’à ' + out.thr.min + ' % de sa vitesse) : surchauffe (poussière, ventilateurs, pâte thermique) ou alimentation (mode économie d’énergie, portable sur batterie ou chargeur trop faible). Vérifiez la température et le mode d’alimentation.');
    if (out.net && ((out.net.loss >= 2 && out.net.lost >= 3) || out.net.jit >= 8 || out.net.p95 >= 30)) V('net', 'Connexion locale instable', 'Ping de la box : ' + out.net.avg + ' ms en moyenne, pointes à ' + out.net.p95 + ' ms, variation ' + out.net.jit + ' ms' + (out.net.loss ? ', ' + out.net.loss + ' % de pertes' : '') + '. ' + (out.net.wifi ? 'En Wi-Fi : rapprochez-vous de la box ou, mieux, passez en câble Ethernet pour jouer en ligne.' : 'Vérifiez le câble, le port de la box et les téléchargements en cours sur le réseau.'));
    if (out.dl) V('dl', 'Connexion occupée pendant la partie', 'Environ ' + out.dl.min + ' min ' + (out.dl.up ? 'd’envoi' : 'de téléchargement') + ' à ' + out.dl.mb + ' Mb/s, bien plus qu’un jeu en ligne. ' + (out.dl.up ? 'Diffusion en direct ou sauvegarde en ligne : limitez le débit d’envoi.' : 'Téléchargement, mise à jour ou vidéo : mettez-les en pause dans vos lanceurs, c’est la première cause de pointes de ping.'));
    if (out.cul && out.cul.list.length) { const c = out.cul.list, a = procLabel(c[0].n).a;
      V('cul', 'Actif pendant les saccades', c.map(p => p.l + ' (' + (p.c >= 3 ? p.c + ' % du processeur' : '') + (p.c >= 3 && p.io >= 5 ? ', ' : '') + (p.io >= 5 ? p.io + ' Mo/s lus ou écrits' : '') + ')').join(', ') + ', nettement plus que le reste de la partie.' + (a ? ' ' + a : '')); }
    else if (out.bg && out.bg[0].c >= 8) { const p = out.bg[0], a = procLabel(p.n).a;
      V('bg', 'Application gourmande en fond', p.l + ' a utilisé ' + p.c + ' % du processeur en moyenne pendant la partie.' + (a ? ' ' + a : '')); }
    if (out.gtemp && (out.gtemp.drop || out.gtemp.max >= 87)) V('gtemp', 'Carte graphique très chaude', 'Jusqu’à ' + out.gtemp.max + ' °C (' + out.gtemp.avg + ' °C en moyenne)' + (out.gtemp.drop ? ' : elle a baissé sa fréquence pour refroidir' : '') + '. Dépoussiérez la carte et les filtres, vérifiez que le boîtier aspire de l’air frais, ou limitez les images par seconde à la fréquence de l’écran.');
    if (fullV) V('vram', 'Mémoire vidéo pleine', 'Pleine à 95 % ou plus pendant ' + Math.round(100 * share(vr, x => x.vram >= 95)) + ' % de la partie : baissez la qualité des textures pour éviter les saccades.');
    return out;
  }

  const api = { report, procLabel, IGPU };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ZL_SESSION = api;
})(typeof window !== 'undefined' ? window : this);
