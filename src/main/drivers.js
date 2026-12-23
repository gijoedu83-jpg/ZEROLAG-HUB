/* Pilotes : lecture locale + recherche et installation par Windows Update (moteur officiel de Windows).
   ZeroLag ne télécharge ni ne lance aucun installateur : Windows Update le fait.
   Garde-fous contre les conflits :
   - jamais pendant que le Boost a mis Windows Update en pause (sinon la recherche relancerait le service) ;
   - jamais si Windows Update installe déjà quelque chose (IsBusy) ;
   - une seule installation à la fois ; le Boost ne met pas Windows Update en pause pendant une installation ;
   - jamais de pilote de carte graphique (outil du fabricant, plus récent) ;
   - point de restauration avant d'installer (si la protection du système est active). */
'use strict';

function create({ backend, engine, log }) {
  let busy = false, prog = null, last = null, stream = null;
  const boostPaused = () => { const st = engine.boostState && engine.boostState(); const s = st && (st.state || st); return !!(s && (s.paused || []).some(n => /^(wuauserv|UsoSvc)$/i.test(n))); };

  async function scan() { return backend.ps('drvScan'); }

  async function search() {
    if (boostPaused()) return { ok: false, why: 'boost' };
    if (busy) return { ok: false, why: 'busy', prog };
    return backend.ps('wuDrivers');
  }

  function install(ids, eula) {
    ids = (Array.isArray(ids) ? ids : []).filter(x => /^[0-9a-f-]{36}$/i.test(String(x))).slice(0, 40);
    eula = (Array.isArray(eula) ? eula : []).filter(x => ids.indexOf(x) >= 0);
    if (!ids.length) return { ok: false, why: 'none' };
    if (!backend.isAdmin()) return { ok: false, why: 'admin' };
    if (boostPaused()) return { ok: false, why: 'boost' };
    if (busy) return { ok: false, why: 'busy' };
    busy = true; last = null; prog = { phase: 'rp', i: 0, n: ids.length, done: [] };
    (async () => { try {
    let rp = null; try { rp = await backend.ps('restorePoint', { force: 1 }); } catch (e) {}
    prog.rp = rp && rp.ok ? 'created' : rp && rp.code === 'LIMIT' ? 'recent' : 'off';
    stream = backend.psStream('wuInstall', { ids, eula }, o => {
      if (o.end) { last = Object.assign({ rp: prog.rp, done: prog.done }, o); return; }
      prog.i = o.i; prog.n = o.n; prog.t = o.t; prog.phase = o.phase;
      if (o.phase === 'done') { prog.done.push({ id: o.id, t: o.t, ok: !!o.ok, why: o.why || '', code: o.code || '', rb: !!o.rb }); if (o.ok && log) log('drv:' + o.id, 'Pilote : ' + o.t, 'installé par Windows Update'); }
    }, () => {
      busy = false; stream = null;
      if (!last) last = { ok: false, why: 'stop', rp: prog.rp, done: prog.done };
      prog = null;
    });
    } catch (e) { busy = false; stream = null; last = { ok: false, why: 'stop', rp: prog && prog.rp, done: (prog && prog.done) || [] }; prog = null; } })(); // lancement impossible : jamais bloqué sur « installation »
    return { ok: true, started: true };
  }

  const state = () => ({ busy, prog, last });
  /* Fermeture de l'app pendant une installation : Windows Update termine le pilote en cours de son côté. */
  const stop = () => { if (stream) stream.stop(); };
  return { scan, search, install, state, busy: () => busy, stop };
}

module.exports = { create };
