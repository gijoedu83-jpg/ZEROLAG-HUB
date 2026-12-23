/* Entrée du service Cloudflare : le bot, sa mémoire, et les images des panneaux. */
import bot from './bot.js'; import { Etat } from './taverne.js';
import joueurs from './img/joueurs.jpg'; import idees from './img/idees.jpg'; import hasard from './img/hasard.jpg'; import musique from './img/musique.jpg'; import videos from './img/videos.jpg'; import comptoir from './img/comptoir.jpg';
const IMAGES = { '/img/joueurs.jpg': joueurs, '/img/idees.jpg': idees, '/img/hasard.jpg': hasard, '/img/musique.jpg': musique, '/img/videos.jpg': videos, '/img/comptoir.jpg': comptoir };
export { Etat };
export default {
  async fetch(req, env, ctx) { const i = req.method === 'GET' && IMAGES[new URL(req.url).pathname]; return i ? new Response(i, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=604800' } }) : bot.fetch(req, env, ctx); },
  scheduled: (ev, env, ctx) => bot.scheduled(ev, env, ctx)
};
