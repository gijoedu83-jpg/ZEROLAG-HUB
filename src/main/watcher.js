/* Surveillance légère des jeux : un « tasklist » toutes les 8 s (pas de service, pas de pilote, pas de WMI permanent).
 * Quand un exe de jeu connu apparaît → Boost automatique ; quand il disparaît → arrêt du Boost (s'il avait été lancé automatiquement). */
'use strict';

function parseTasklist(out) {
  const names = new Set();
  for (const l of String(out || '').split(/\r?\n/)) { const m = l.match(/^"([^"]+)"/); if (m) names.add(m[1].toLowerCase()); }
  return names;
}

function create({ engine, run, notify, onChange, onBoost, intervalMs, minRunMs }) {
  const MIN_RUN = minRunMs === undefined ? 60000 : minRunMs;
  let timer = null, games = [], gamesAt = 0, current = null, playing = null, busy = false, n = 0;
  let hot = {}, told = {}; // alertes : application gourmande sur 2 mesures de suite, une seule notification par Boost
  const ALERT_EVERY = 4, ALERT_CPU = 10; // une mesure toutes les ~32 s, seulement pendant un Boost
  const base = p => String(p).split('\\').pop().toLowerCase();

  async function tick() {
    if (busy) return; busy = true;
    try {
      const set = engine.settings();
      n++;
      const bs = engine.boostState();
      if (set.autoBoost || bs || (engine.boostConfig() || {}).ov === true) await detect(); else playing = null; // pendant un Boost (rapport de partie) ou surcouche : savoir si un jeu tourne
      if (set.bgAlert !== false && engine.boostState() && n % ALERT_EVERY === 0) await alerts();
      else if (!engine.boostState()) { hot = {}; told = {}; }
    } catch (e) { /* silencieux : on réessaie au prochain passage */ }
    busy = false;
  }
  async function alerts() {
    const apps = engine.procCpu ? await engine.procCpu() : ((await engine.monitor()) || {}).apps; if (!apps) return; // lecture légère en priorité basse
    const game = current && current.exe.replace(/\.exe$/, '');
    const now = {};
    for (const a of apps) {
      const k = a.name.toLowerCase();
      if (a.sys || a.self || k === game || a.cpu < ALERT_CPU) continue;
      now[k] = 1;
      if (hot[k] && !told[k]) { told[k] = 1; notify('Application gourmande', a.name + ' utilise ' + Math.round(a.cpu) + ' % du processeur pendant le jeu. Système › Moniteur pour la fermer.', 'warn'); }
    }
    hot = now;
  }
  async function detect() {
      if (Date.now() - gamesAt > 60000) { games = engine.cachedGames(); gamesAt = Date.now(); } // liste en cache : aucune analyse disque en arrière-plan
      const bs = engine.boostState();
      const linked = bs && bs.game ? bs.game : null; // Boost lancé par « Jouer »
      const list = games.slice(); if (linked && !list.some(g => base(g.exe) === linked)) list.push({ exe: linked, name: linked.replace(/\.exe$/, '') });
      if (!list.length) { playing = null; return; }
      const r = await run('tasklist.exe', ['/fo', 'csv', '/nh']);
      const running = parseTasklist(r.out);
      // Programme du jeu en cours : celui déclaré par le magasin ou son vrai programme (alt, ex. lanceur Epic → …-Shipping.exe)
      // Le vrai programme d'abord : le lanceur reste souvent ouvert pendant la partie
      const live = g => (g.alt || []).map(base).concat([base(g.exe)]).find(n => running.has(n));
      { const p = list.find(live); playing = p ? { exe: live(p), name: p.name, key: base(p.exe) } : null; }
      const found = (linked && running.has(linked) ? list.find(g => base(g.exe) === linked) : null) || (engine.settings().autoBoost ? list.find(g => live(g) && !(engine.settings().noAuto || []).includes(base(g.exe))) : null);
      // Jeu lancé par « Jouer » qui ne démarre jamais (lanceur fermé, erreur) : on ne bloque pas le Boost, il reste manuel après 3 min
      if (!found && !current && linked && Date.now() - (bs.gameAt || 0) > 180000) engine.clearGame();
      if (found && !current) {
        const st = engine.boostState();
        current = { exe: live(found) || base(found.exe), name: found.name, key: base(found.exe), at: Date.now(), auto: !st || (!!linked && base(found.exe) === linked) };
        if (!st) { const r = await engine.boost(true, found.exe); if (onBoost) onBoost(found.name, r); else notify('Boost activé', found.name + ' détecté : PC en configuration jeu.'); onChange(); }
        if (engine.boostState()) await engine.boostGame(String(found.exe).replace(/[^\\]+$/, live(found) || base(found.exe))); // priorité Élevée sur le jeu (Boost auto ou manuel)
      } else if (found && current && base(found.exe) === current.key && live(found) && live(found) !== current.exe) {
        // Le lanceur était seul au départ, le vrai jeu vient de démarrer : mesure et priorité passent sur lui
        current.exe = live(found);
        if (engine.boostState()) await engine.boostGame(String(found.exe).replace(/[^\\]+$/, current.exe));
      } else if (!found && current) {
        const was = current; current = null;
        // Disparu en moins d'une minute = simple lanceur (le vrai jeu tourne sous un autre nom) : le Boost reste actif, en manuel.
        if (Date.now() - was.at < MIN_RUN) { if (engine.boostState()) engine.clearGame(); return; }
        if (was.auto && engine.boostState()) { await engine.boost(false); notify('Boost arrêté', was.name + ' fermé : réglages rétablis.'); onChange(); }
      }
  }
  return {
    start() { if (!timer) { timer = setInterval(tick, intervalMs || 8000); tick(); } },
    stop() { clearInterval(timer); timer = null; },
    refreshGames() { gamesAt = 0; },
    current: () => current,
    playing: () => playing,
    _tick: tick
  };
}
module.exports = { create, parseTasklist };
