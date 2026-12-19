/* Surveillance légère des jeux : un « tasklist » toutes les 8 s (pas de service, pas de pilote, pas de WMI permanent).
 * Quand un exe de jeu connu apparaît → Boost automatique ; quand il disparaît → arrêt du Boost (s'il avait été lancé automatiquement). */
'use strict';

function parseTasklist(out) {
  const names = new Set();
  for (const l of String(out || '').split(/\r?\n/)) { const m = l.match(/^"([^"]+)"/); if (m) names.add(m[1].toLowerCase()); }
  return names;
}

function create({ engine, run, notify, onChange, onBoost, intervalMs }) {
  let timer = null, games = [], gamesAt = 0, current = null, busy = false, n = 0;
  let hot = {}, told = {}; // alertes : application gourmande sur 2 mesures de suite, une seule notification par Boost
  const ALERT_EVERY = 4, ALERT_CPU = 10; // une mesure toutes les ~32 s, seulement pendant un Boost
  const base = p => String(p).split('\\').pop().toLowerCase();

  async function tick() {
    if (busy) return; busy = true;
    try {
      const set = engine.settings();
      n++;
      if (set.autoBoost) await detect();
      if (set.bgAlert !== false && engine.boostState() && n % ALERT_EVERY === 0) await alerts();
      else if (!engine.boostState()) { hot = {}; told = {}; }
    } catch (e) { /* silencieux : on réessaie au prochain passage */ }
    busy = false;
  }
  async function alerts() {
    const m = await engine.monitor(); if (!m) return;
    const game = current && current.exe.replace(/\.exe$/, '');
    const now = {};
    for (const a of m.apps) {
      const k = a.name.toLowerCase();
      if (a.sys || a.self || k === game || a.cpu < ALERT_CPU) continue;
      now[k] = 1;
      if (hot[k] && !told[k]) { told[k] = 1; notify('Application gourmande', a.name + ' utilise ' + Math.round(a.cpu) + ' % du processeur pendant le jeu. Mode jeu › Moniteur pour la fermer.', 'warn'); }
    }
    hot = now;
  }
  async function detect() {
      if (Date.now() - gamesAt > 60000) { games = engine.cachedGames(); gamesAt = Date.now(); } // liste en cache : aucune analyse disque en arrière-plan
      if (!games.length) return;
      const r = await run('tasklist.exe', ['/fo', 'csv', '/nh']);
      const running = parseTasklist(r.out);
      const found = games.find(g => running.has(base(g.exe)));
      if (found && !current) {
        const st = engine.boostState();
        current = { exe: base(found.exe), name: found.name, auto: !st };
        if (!st) { const r = await engine.boost(true); if (onBoost) onBoost(found.name, r); else notify('Boost activé', found.name + ' détecté : PC en configuration jeu.'); onChange(); }
        if (engine.boostState()) await engine.boostGame(found.exe); // priorité Élevée sur le jeu (Boost auto ou manuel)
      } else if (!found && current) {
        const was = current; current = null;
        if (was.auto && engine.boostState()) { await engine.boost(false); notify('Boost arrêté', was.name + ' fermé : réglages rétablis.'); onChange(); }
      }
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
