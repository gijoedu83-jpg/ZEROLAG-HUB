/* Surveillance légère des jeux : un « tasklist » toutes les 8 s (pas de service, pas de pilote, pas de WMI permanent).
 * Quand un exe de jeu connu apparaît → Boost automatique ; quand il disparaît → arrêt du Boost (s'il avait été lancé automatiquement). */
'use strict';

function parseTasklist(out) {
  const names = new Set(), pids = names.pids = {}; // pids : numéros des exemplaires ouverts, par programme
  for (const l of String(out || '').split(/\r?\n/)) { const m = l.match(/^"([^"]+)"(?:,"(\d+)")?/); if (m) { const n = m[1].toLowerCase(); names.add(n); if (m[2]) (pids[n] = pids[n] || []).push(+m[2]); } }
  return names;
}

function create({ engine, run, notify, onChange, onBoost, onEnd, onSeen, onTick, intervalMs, minRunMs }) {
  const MIN_RUN = minRunMs === undefined ? 60000 : minRunMs;
  let timer = null, games = [], gamesAt = 0, current = null, playing = null, busy = false, n = 0;
  let hot = {}, told = {}; // alertes : application gourmande sur 2 mesures de suite, une seule notification par Boost
  const HOLD_EVERY = 8, RX = 15; // pause de Windows Update revue toutes les ~64 s ; téléchargement signalé à partir de 15 Mb/s
  let rxHot = false, rxTold = false, appTold = false; // pendant une partie : une alerte au plus de chaque sorte
  const once = (k, days) => !engine.alertOnce || engine.alertOnce(k, days); // déjà dit récemment : on ne répète pas à chaque partie
  let left = null, runAt = -1, runSet = null; // jeu tout juste retenu : annoncé une fois fermé ; dernière liste des programmes lue
  let isGame = {}, hold = {}, askAt = 0; // programmes reconnus comme le jeu pendant ce Boost ; prochain passage où regarder qui dessine à l'écran
  /* Dossiers de jeux des magasins : ce qui s'y trouve n'est jamais « gourmand », sauf les applications connues (fond d'écran animé…). */
  const GAMEDIR = /\\(steamapps\\common|xboxgames|riot games|epic games(?!\\(launcher|epic online services))|gog games|gog galaxy\\games|ea games|origin games|ubisoft game launcher\\games|rockstar games(?!\\launcher)|hoyoplay\\games)\\/i;
  const ALERT_EVERY = 4, ALERT_CPU = 10; // une mesure toutes les ~32 s, seulement pendant un Boost
  const base = p => String(p).split('\\').pop().toLowerCase();

  /* Nom de programme trompeur : Java sert à bien d'autres logiciels que Minecraft, et Roblox peut rester près de l'horloge sans partie.
   * On regarde alors l'emplacement ou la fenêtre : une lecture quand un exemplaire s'ouvre ou se ferme, puis toutes les 2 min pour Roblox. */
  const PROBE = { 'javaw.exe': 'path', 'java.exe': 'path', 'robloxplayerbeta.exe': 'win' }, probes = {};
  const MC = /minecraft|4297127d64ec6/i, dir = p => String(p || '').toLowerCase().replace(/[^\\]*$/, '');
  async function probe(n, running) {
    const key = (running.pids[n] || []).slice().sort().join(), now = Date.now(), o = probes[n];
    if (!engine.procWin) return;
    if (o && o.key === key && (PROBE[n] === 'path' || (o.list && o.list.some(x => x.win) ? now - o.at < 120000 : now - o.since > 40000 && now - o.at < 120000))) return; // fenêtre pas encore là : relue à chaque passage pendant 40 s
    const l = await engine.procWin(n).catch(() => null);
    probes[n] = { key, at: now, since: o && o.key === key ? o.since : now, list: Array.isArray(l) ? l : null };
  }
  const really = (g, n) => { // sans réponse de Windows : le nom suffit, comme avant
    const l = (probes[n] || {}).list; if (!PROBE[n] || !l || !l.length) return true;
    return PROBE[n] === 'win' ? l.some(x => x.win) : l.some(x => !x.path || dir(x.path) === dir(g.exe) || (MC.test(g.exe) && MC.test(x.path)));
  };

  async function tick() {
    if (busy) return; busy = true;
    try {
      const set = engine.settings();
      n++;
      const bs = engine.boostState(), T = engine.boostTest ? engine.boostTest() : null;
      if (set.autoBoost || bs || (T && T.step !== 'done') || (engine.boostConfig() || {}).ov === true) await detect(); else playing = null; // pendant un Boost (rapport de partie) ou surcouche : savoir si un jeu tourne
      const back = ((engine.boostConfig && engine.boostConfig()) || {}).back === true;
      if ((set.bgAlert !== false || back) && engine.boostState() && n % ALERT_EVERY === 0) await alerts(set.bgAlert !== false);
      else if (!engine.boostState()) { hot = {}; told = {}; isGame = {}; hold = {}; askAt = 0; rxHot = rxTold = appTold = false; }
      if (engine.boostState() && engine.holdPause && n % HOLD_EVERY === 0) await engine.holdPause();
      if (left) await leaving();
    } catch (e) { /* silencieux : on réessaie au prochain passage */ }
    if (timer && onTick) onTick(playing);
    busy = false;
  }
  /* Jeu reconnu mais absent de la liste : une seule notification, une fois le jeu fermé (jamais pendant la partie). */
  async function leaving() {
    if (runAt !== n) { if (n % ALERT_EVERY) return; const r = await run('tasklist.exe', ['/fo', 'csv', '/nh']); if (!r.out) return; runSet = parseTasklist(r.out); }
    if (runSet.has(base(left))) return;
    const exe = left; left = null; if (engine.settings().bgAlert === false) return onChange(); // alertes coupées : la carte de l'Accueil suffit
    const g = ((await engine.gamesSeen()) || []).find(x => x.exe === exe); if (!g) return; // ajouté ou ignoré entre-temps
    if (onSeen) onSeen(g); else notify('Nouveau jeu reconnu', g.name + ' n’est pas dans votre liste. Ajoutez-le depuis l’Accueil.'); onChange();
  }
  async function alerts(tell) {
    const apps = engine.procCpu ? await engine.procCpu() : ((await engine.monitor()) || {}).apps; if (!apps) return; // lecture légère en priorité basse
    const mine = new Set([].concat(...[current, playing].filter(Boolean).map(g => [g.exe, g.key || g.exe])).map(x => x.replace(/\.exe$/, '')));
    if (tell && playing) { const busy = apps.rx >= RX; if (busy && rxHot && !rxTold) { rxTold = true; if (once('connexion', 1)) notify('Connexion occupée', 'Un téléchargement ou une vidéo prend ' + Math.round(apps.rx) + ' Mb/s pendant la partie : mettez-le en pause pour éviter les pics de ping.', 'warn'); } rxHot = busy; }
    const now = {}, heavy = [], known = k => !!(engine.knownApp && engine.knownApp(k));
    // Le jeu n'est pas toujours dans la liste : dossier de jeu, ou programme qui dessine le plus à l'écran (demandé une seule fois, quand un avertissement allait partir)
    const near = a => { const d = playing && playing.dir, p = String(a.path || '').toLowerCase(); return !!p && (GAMEDIR.test(p) || (!!d && d.split('\\').length > 3 && p.startsWith(d))); };
    let seen; const look = async () => { if (seen === undefined) { seen = null; if (engine.drawing) { if (n < askAt) seen = { wait: true }; else { seen = await engine.drawing().catch(() => null); if (!playing && !(seen && seen.top)) askAt = n + 4 * ALERT_EVERY; } } } return seen; };
    for (const a of apps) {
      const k = a.name.toLowerCase();
      if (a.sys || a.self || mine.has(k) || isGame[k] || a.cpu < ALERT_CPU) continue;
      now[k] = 1;
      if (!hot[k] || told[k]) continue;
      if (!known(k) && near(a)) { isGame[k] = 1; continue; }
      if (!playing || !known(k)) {
        const s = await look();
        if (s && (s.top === k || s.first === k)) { isGame[k] = 1; if (!playing && s.top === k && engine.gameSeen && engine.gameSeen(a.path)) { left = a.path; onChange(); } continue; } // c'est le jeu : ni avertissement, ni mise en retrait
        if (!playing && !(s && s.top)) continue; // aucun jeu en vue (bureau, chargement) : rien à signaler pour l'instant
        if (s && !s.top && (hold[k] = (hold[k] || 0) + 1) < 3) continue; // partie qui charge, rien à l'écran : ce programme est peut-être le vrai jeu, on attend
      }
      told[k] = 1;
      const low = playing && engine.backAdd ? await engine.backAdd(a.name).catch(() => false) : false; // gourmand deux fois de suite : il passe après le jeu
      if (!low) heavy.push({ k, t: a.name + ' (' + Math.round(a.cpu) + ' %)' }); // déjà mise en retrait par ZeroLag : rien à faire pour le joueur, donc rien à dire
    }
    hot = now;
    // Une seule alerte par partie, et la même application n'est pas signalée deux fois en 7 jours
    const L = tell && !appTold ? heavy.filter(x => once(x.k, 7)).slice(0, 3) : [];
    if (L.length) { appTold = true; const one = L.length === 1, names = L.map(x => x.t).join(', ').replace(/, ([^,]*)$/, ' et $1');
      notify(one ? 'Application gourmande' : 'Applications gourmandes', names + (one ? ' charge' : ' chargent') + ' le processeur. Mon PC › Moniteur pour ' + (one ? 'la' : 'les') + ' fermer.', 'warn'); }
  }
  async function detect() {
      if (Date.now() - gamesAt > 60000) { games = engine.cachedGames(); gamesAt = Date.now(); } // liste en cache : aucune analyse disque en arrière-plan
      const bs = engine.boostState();
      const linked = bs && bs.game ? bs.game : null; // Boost lancé par « Jouer »
      const list = games.slice(); if (linked && !list.some(g => base(g.exe) === linked)) list.push({ exe: linked, name: linked.replace(/\.exe$/, '') });
      if (!list.length) { playing = null; return; }
      const r = await run('tasklist.exe', ['/fo', 'csv', '/nh']);
      const running = parseTasklist(r.out); if (running.size) { runAt = n; runSet = running; } // liste vide : lecture ratée
      for (const n in PROBE) { if (running.has(n) && list.some(g => base(g.exe) === n)) await probe(n, running); else delete probes[n]; }
      // Programme du jeu en cours : celui déclaré par le magasin ou son vrai programme (alt, ex. lanceur Epic → …-Shipping.exe)
      // Le vrai programme d'abord : le lanceur reste souvent ouvert pendant la partie
      const live = g => (g.alt || []).map(base).concat([base(g.exe)], (g.also || []).map(base)).find(n => running.has(n) && really(g, n)); // also : autres versions du jeu (DirectX 11, Vulkan…)
      { const p = list.find(live); playing = p ? { exe: live(p), name: p.name, key: base(p.exe), dir: dir(p.exe) } : null; }
      if (bs && playing && engine.netPrio) await engine.netPrio(playing.key).catch(() => {}); // Boost déjà actif : la priorité réseau suit le jeu en cours
      // Test du Boost : première partie sans Boost (le Boost automatique attend), deuxième avec, même si le Boost automatique est désactivé
      const T = engine.boostTest ? engine.boostTest() : null, set = engine.settings(), auto = g => { const k = base(g.exe); return T && T.step !== 'done' && k === T.key ? T.step === 'on' : !!set.autoBoost && !(set.noAuto || []).includes(k); };
      const found = (linked && running.has(linked) ? list.find(g => base(g.exe) === linked && really(g, linked)) : null) || (set.autoBoost || (T && T.step === 'on') ? list.find(g => auto(g) && live(g)) : null);
      // Jeu lancé par « Jouer » qui ne démarre jamais (lanceur fermé, erreur) : on ne bloque pas le Boost, il reste manuel après 3 min
      // hold : client du jeu encore ouvert (League of Legends : la partie démarre bien après) : le Boost l'attend
      if (!found && !current && linked && Date.now() - (bs.gameAt || 0) > 180000 && !list.some(g => base(g.exe) === linked && g.hold && running.has(base(g.hold)))) engine.clearGame();
      if (found && !current) {
        const st = engine.boostState();
        current = { exe: live(found) || base(found.exe), name: found.name, key: base(found.exe), at: Date.now(), auto: !st || (!!linked && base(found.exe) === linked) };
        if (!st) { const r = await engine.boost(true, found.exe); if (onBoost) onBoost(found.name, r, found.exe); else notify('Boost activé', found.name + ' détecté : PC en configuration jeu.'); onChange(); }
      } else if (found && current && base(found.exe) === current.key && live(found) && live(found) !== current.exe) {
        current.exe = live(found); // le lanceur était seul au départ, le vrai jeu vient de démarrer : la mesure passe sur lui
      } else if (!found && current) {
        const was = current; current = null;
        // Disparu en moins d'une minute = simple lanceur (le vrai jeu tourne sous un autre nom) : le Boost reste actif, en manuel.
        if (Date.now() - was.at < MIN_RUN) { if (engine.boostState()) engine.clearGame(); return; }
        if (was.auto && engine.boostState()) { await engine.boost(false); if (onEnd) onEnd(was.name); else notify('Boost arrêté', was.name + ' fermé : réglages rétablis.'); onChange(); }
      }
  }
  return {
    start() { if (!timer) { timer = setInterval(tick, intervalMs || 8000); tick(); } },
    stop() { clearInterval(timer); timer = null; playing = null; if (onTick) onTick(null); },
    refreshGames() { gamesAt = 0; },
    current: () => current,
    playing: () => playing,
    _tick: tick
  };
}
module.exports = { create, parseTasklist };
