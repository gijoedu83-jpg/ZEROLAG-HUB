/* ZeroLag Hub — conseils de réglages par jeu (catalogue local, aucune donnée en ligne).
   Chaque conseil : k = cas où il sert (cpu : processeur qui limite, gpu : carte graphique qui limite,
   lat : réactivité / latence, any : général), t = texte, o = texte sans carte NVIDIA (Reflex n'y existe pas). Reconnaissance par nom d'exe ou par nom du jeu. */
(function (root) {
  const G = [
    { id: 'cs2', name: 'Counter-Strike 2', exe: ['cs2.exe'], re: /counter.?strike/i, tips: [
      { k: 'lat', t: 'Vidéo › Avancé : NVIDIA Reflex sur « Activé » pour réduire le délai entre la souris et l’image.', o: 'Vidéo › Avancé : AMD Anti-Lag 2 sur « Activé » s’il est proposé, pour réduire le délai entre la souris et l’image.' },
      { k: 'cpu', t: 'Jeu très dépendant du processeur : fermez navigateur et logiciels de capture en fond, le Boost peut le faire à votre place.' },
      { k: 'gpu', t: 'Ombres, filtrage des textures et anticrénelage MSAA sont les réglages qui coûtent le plus à la carte graphique.' },
      { k: 'any', t: 'Mode d’affichage « Plein écran » avec la fréquence maximale de votre écran.' }] },
    { id: 'valorant', name: 'VALORANT', exe: ['valorant-win64-shipping.exe', 'valorant.exe'], re: /valorant/i, tips: [
      { k: 'lat', t: 'Vidéo › Qualité graphique : NVIDIA Reflex sur « Activé ». Limitez les images un peu au-dessus de la fréquence de l’écran pour des temps d’image réguliers.', o: 'Limitez les images un peu au-dessus de la fréquence de l’écran pour des temps d’image réguliers.' },
      { k: 'cpu', t: 'Jeu limité surtout par le processeur : les réglages graphiques changent peu les FPS, fermez plutôt les applications en fond.' },
      { k: 'any', t: 'Mode d’affichage « Plein écran » ; désactivez la synchronisation verticale.' }] },
    { id: 'fortnite', name: 'Fortnite', exe: ['fortniteclient-win64-shipping.exe', 'fortnitelauncher.exe'], re: /fortnite/i, tips: [
      { k: 'gpu', t: 'Mode de rendu « Performances » (graphismes allégés) : bien plus d’images sur une carte graphique modeste.' },
      { k: 'gpu', t: 'Avec DirectX 12 : DLSS, FSR ou TSR en mode Performance pour gagner des images sans baisser la résolution.' },
      { k: 'lat', t: 'NVIDIA Reflex sur « Activé » ; désactivez la synchronisation verticale.', o: 'Désactivez la synchronisation verticale.' },
      { k: 'cpu', t: 'Distance d’affichage et qualité des effets chargent aussi le processeur en fin de partie.' }] },
    { id: 'apex', name: 'Apex Legends', exe: ['r5apex.exe', 'r5apex_dx12.exe'], re: /apex legends/i, tips: [
      { k: 'lat', t: 'NVIDIA Reflex sur « Activé » et synchronisation verticale désactivée.', o: 'Synchronisation verticale désactivée.' },
      { k: 'gpu', t: 'Ombres du soleil, volumétrie et budget de streaming des textures sont les réglages les plus lourds.' },
      { k: 'any', t: 'Mode d’affichage « Plein écran ».' }] },
    { id: 'cod', name: 'Call of Duty', exe: ['cod.exe', 'cod24-cod.exe', 'cod23-cod.exe'], re: /call of duty|warzone/i, tips: [
      { k: 'lat', t: 'NVIDIA Reflex sur « Activé » ; synchronisation verticale désactivée.', o: 'Synchronisation verticale désactivée.' },
      { k: 'gpu', t: 'Mise à l’échelle DLSS, FSR ou XeSS : le gain le plus important sans toucher à la résolution de l’écran.' },
      { k: 'vram', t: 'Laissez la limite de mémoire vidéo du jeu à sa valeur conseillée : au-delà, saccades garanties.' }] },
    { id: 'overwatch', name: 'Overwatch 2', exe: ['overwatch.exe'], re: /overwatch/i, tips: [
      { k: 'lat', t: 'NVIDIA Reflex sur « Activé + Boost » ; images limitées « Personnalisé » un peu au-dessus de la fréquence de l’écran.', o: 'Images limitées « Personnalisé » un peu au-dessus de la fréquence de l’écran.' },
      { k: 'gpu', t: 'Échelle de rendu à 100 % (pas plus) ; ombres et qualité des effets en bas si la carte graphique limite.' }] },
    { id: 'lol', name: 'League of Legends', exe: ['league of legends.exe'], re: /league of legends/i, tips: [
      { k: 'any', t: 'Jeu léger : limitez les images à la fréquence de l’écran (Vidéo › Limite d’images) pour un PC plus frais et silencieux.' },
      { k: 'cpu', t: 'Le processeur limite surtout en combat d’équipe : fermez le navigateur et les logiciels de capture.' }] },
    { id: 'dota2', name: 'Dota 2', exe: ['dota2.exe'], re: /dota ?2/i, tips: [
      { k: 'cpu', t: 'Essayez le rendu Vulkan ou DirectX 11 (Options › Vidéo) : selon le PC, l’un tient mieux les combats.' },
      { k: 'any', t: 'Limitez les images à la fréquence de l’écran pour des temps d’image réguliers.' }] },
    { id: 'rl', name: 'Rocket League', exe: ['rocketleague.exe'], re: /rocket league/i, tips: [
      { k: 'lat', t: 'Vidéo : synchronisation verticale désactivée ; limite d’images à la fréquence de l’écran ou au-dessus.' },
      { k: 'gpu', t: 'Qualité du rendu « Haute performance » et effets météo désactivés sur une petite carte graphique.' }] },
    { id: 'cyberpunk', name: 'Cyberpunk 2077', exe: ['cyberpunk2077.exe'], re: /cyberpunk/i, tips: [
      { k: 'gpu', t: 'DLSS, FSR ou XeSS en mode Qualité ou Équilibré ; le ray tracing est le réglage de loin le plus coûteux.' },
      { k: 'cpu', t: 'Jeu › Densité de foule « Basse » si le processeur limite (grandes rues de la ville).' },
      { k: 'vram', t: 'Qualité des textures « Moyenne » si la mémoire vidéo dépasse 90 %.' }] },
    { id: 'eldenring', name: 'Elden Ring', exe: ['eldenring.exe'], re: /elden ring/i, tips: [
      { k: 'any', t: 'Le jeu est limité à 60 images par seconde : inutile de viser plus, cherchez plutôt des images régulières.' },
      { k: 'gpu', t: 'Qualité du ray tracing désactivée et ombres en « Moyen » : le gain le plus net.' }] },
    { id: 'bg3', name: 'Baldur’s Gate 3', exe: ['bg3.exe', 'bg3_dx11.exe'], re: /baldur/i, tips: [
      { k: 'cpu', t: 'Le processeur limite dans les villes (acte 3) : c’est le jeu, pas votre PC. Densité de foule et distance de détail en bas aident un peu.' },
      { k: 'gpu', t: 'Vulkan ou DirectX 11 se choisit au lancement ; DLSS ou FSR dans les options graphiques.' }] },
    { id: 'minecraft', name: 'Minecraft', exe: ['javaw.exe', 'minecraft.windows.exe'], re: /minecraft/i, tips: [
      { k: 'cpu', t: 'Distance d’affichage (en tronçons) : réglage principal ; 12 suffit souvent, au-delà le processeur s’essouffle.' },
      { k: 'any', t: 'Limitez les images à la fréquence de l’écran : le jeu chauffe inutilement en « Illimité ».' }] },
    { id: 'r6', name: 'Rainbow Six Siege', exe: ['rainbowsix.exe', 'rainbowsix_vulkan.exe', 'rainbowsix_be.exe'], re: /rainbow six/i, tips: [
      { k: 'lat', t: 'NVIDIA Reflex sur « Activé » ; synchronisation verticale désactivée.', o: 'Synchronisation verticale désactivée.' },
      { k: 'gpu', t: 'Qualité des ombres et occlusion ambiante en bas : gain important sans gêner la lisibilité.' }] },
    { id: 'pubg', name: 'PUBG: Battlegrounds', exe: ['tslgame.exe'], re: /pubg|battlegrounds/i, tips: [
      { k: 'gpu', t: 'Post-traitement, ombres et feuillage en « Très bas » : gain d’images et meilleure visibilité.' },
      { k: 'lat', t: 'NVIDIA Reflex sur « Activé » ; synchronisation verticale désactivée.', o: 'Synchronisation verticale désactivée.' }] }
  ];
  const base = p => String(p || '').split(/[\\/]/).pop().toLowerCase();
  /* Retrouve le jeu par le nom de son exe, sinon par son nom affiché. */
  function find(exe, name) {
    const e = base(exe);
    return (e && G.find(g => g.exe.indexOf(e) >= 0 && !(e === 'javaw.exe' && name && !g.re.test(name)))) || (name && G.find(g => g.re.test(name))) || null;
  }
  /* Conseils utiles d'après le rapport : ceux du cas trouvé (processeur, carte graphique, mémoire vidéo), sinon les généraux. */
  /* Conseils d'un jeu pour CE PC : nv = false quand aucune carte NVIDIA n'est présente. */
  const tipsFor = (g, nv) => g.tips.map(t => nv === false && t.o ? { k: t.k, t: t.o } : { k: t.k, t: t.t });
  function forReport(r, max, nv) {
    const g = find(r && r.exe, r && r.game); if (!g) return [];
    const tips = tipsFor(g, nv);
    const ids = (r.verdicts || []).map(v => v.id), want = [];
    if (ids.indexOf('cpu') >= 0) want.push('cpu');
    if (ids.indexOf('gpu') >= 0) want.push('gpu');
    if (ids.indexOf('vram') >= 0) want.push('vram');
    if (ids.indexOf('stutter') >= 0 || ids.indexOf('net') >= 0) want.push('lat');
    let L = tips.filter(t => want.indexOf(t.k) >= 0);
    if (!L.length) L = tips.filter(t => t.k === 'any' || t.k === 'lat');
    return L.slice(0, max || 2).map(t => t.t);
  }
  /* Jeu compétitif (viser, réagir vite) : le profil Compétitif n'est conseillé qu'avec un jeu de ce type. */
  const COMP = ['cs2', 'valorant', 'fortnite', 'apex', 'cod', 'overwatch', 'lol', 'dota2', 'rl', 'r6', 'pubg'];
  const COMP_RE = /marvel rivals|the finals|battlefield|halo infinite|splitgate|deadlock|tarkov|hunt: ?showdown|street fighter|tekken|mortal kombat|trackmania|\bosu!?|quake|team fortress|smite|paladins|ea sports fc|easports fc|\bfc ?2\d\b|naraka|delta force|black ops|modern warfare/i;
  const competitive = (exe, name) => { const g = find(exe, name); return g ? COMP.indexOf(g.id) >= 0 : COMP_RE.test(String(name || '')); };
  const api = { GAMES: G, competitive, find, tipsFor, forReport };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ZL_TIPS = api;
})(typeof window !== 'undefined' ? window : globalThis);
