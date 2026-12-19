/* Surveillance légère des jeux : un « tasklist » toutes les 8 s (pas de service, pas de pilote, pas de WMI permanent).
 * Quand un exe de jeu connu apparaît → Boost automatique ; quand il disparaît → arrêt du Boost (s'il avait été lancé automatiquement). */
'use strict';

function parseTasklist(out) {
  const names = new Set();
  for (const l of String(out || '').split(/\r?\n/)) { const m = l.match(/^"([^"]+)"/); if (m) names.add(m[1].toLowerCase()); }
  return names;
}

function create({ engine, run, notify, onChange, intervalMs }) {
  let timer = null, games = [], gamesAt = 0, current = null, busy = false;
  const base = p => String(p).split('\\').pop().toLowerCase();

  async function tick() {
    if (busy) return; busy = true;
    try {
      const set = engine.settings();
      if (!set.autoBoost) { busy = false; return; }
      if (Date.now() - gamesAt > 60000) { games = engine.cachedGames(); gamesAt = Date.now(); } // liste en cache : aucune analyse disque en arrière-plan
      if (!games.length) { busy = false; return; }
      const r = await run('tasklist.exe', ['/fo', 'csv', '/nh']);
      const running = parseTasklist(r.out);
      const found = games.find(g => running.has(base(g.exe)));
      if (found && !current) {
        const st = engine.boostState();
        current = { exe: base(found.exe), name: found.name, auto: !st };
        if (!st) { await engine.boost(true); notify('Boost activé', found.name + ' détecté : PC en configuration jeu.'); onChange(); }
        if (engine.boostState()) await engine.boostGame(found.exe); // priorité Élevée sur le jeu (Boost auto ou manuel)
      } else if (!found && current) {
        const was = current; current = null;
        if (was.auto && engine.boostState()) { await engine.boost(false); notify('Boost arrêté', was.name + ' fermé : réglages rétablis.'); onChange(); }
      }
    } catch (e) { /* silencieux : on réessaie au prochain passage */ }
    busy = false;
  }
  return {
    start() { if (!timer) { timer = setInterval(tick, intervalMs || 8000); tick(); } },
    stop() { clearInterval(timer); timer = null; },
    refreshGames() { gamesAt = 0; },
    current: () => current,
    _tick: tick
  };
}
module.exports = { create, parseTasklist };
