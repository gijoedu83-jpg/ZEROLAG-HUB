/* Écran allumé pendant la partie : à la manette, Windows ne compte pas toujours les boutons comme une activité.
 * Demande officielle de Windows (celle des lecteurs vidéo), sans réglage modifié : rendue dès que le jeu ou le Boost s'arrête. */
'use strict';
function create(blocker) {
  let id = null;
  return {
    set(on) { if (on && id === null) id = blocker.start('prevent-display-sleep'); else if (!on && id !== null) { try { blocker.stop(id); } catch (e) {} id = null; } },
    on: () => id !== null
  };
}
module.exports = { create };
