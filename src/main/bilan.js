/* Messages d'une partie, réduits au nécessaire : rien au lancement si le compteur FPS affiche déjà « BOOST », un seul message à la fin
 * (arrêt du Boost et rapport ensemble), et pendant un test du Boost, seulement les messages du test. */
'use strict';
const WAIT = 9000; // le rapport arrive au plus 5 s après l'arrêt du Boost ; sans rapport, l'arrêt est annoncé seul
function create({ notify, wanted, counter, testing, reporting, now, later }) {
  now = now || Date.now; later = later || setTimeout;
  let pend = null, said = 0; // arrêt en attente du rapport ; dernier message de fin de partie
  const drop = () => { const p = pend; pend = null; if (p) clearTimeout(p.t); return p; };
  return {
    start(name, r, key) {
      if (!r || r.already || !wanted() || (name && testing(key)) || counter(key)) return false;
      notify(name ? 'Boost : ' + name : 'Boost activé', r.summary || (r.steps || []).join(' · '), 'boost'); return true;
    },
    stop(name) {
      if (!wanted() || (said && now() - said < WAIT)) return; // rapport ou résultat du test déjà affiché pour cette partie
      const tell = () => { pend = null; notify('Boost arrêté', name ? name + ' est fermé : tout est rétabli.' : 'Tout est rétabli.', 'boost'); };
      drop(); if (name && reporting()) pend = { t: later(tell, WAIT) }; else tell();
    },
    /* Rapport de partie ou résultat d'un test : remplace « Boost arrêté » s'il attendait. */
    end(title, body, kind) { const was = drop(); said = now(); notify(title, (was ? 'Boost arrêté, tout est rétabli. ' : '') + body, kind); }
  };
}
module.exports = { create };
