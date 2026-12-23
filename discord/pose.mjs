/* Pose ou met à jour le salon : NODE_USE_ENV_PROXY=1 node pose.mjs <étape> [serveur]
 * Étapes : voir | salon | service | bouton | essai. Aucun jeton ici : ceux de Discord et de Cloudflare sont ajoutés hors du programme.
 * Les adresses d'envoi (secrètes) restent dans pose.json, hors du dépôt. */
import fs from 'node:fs'; import * as B from './bot.js';
const F = process.env.POSE || './pose.json', E = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : {}, garde = () => fs.writeFileSync(F, JSON.stringify(E, null, 1), { mode: 0o600 });
const api = (base, auth) => async (m, u, b, h) => { const r = await fetch(base + u, { method: m, headers: { authorization: auth, 'user-agent': 'DiscordBot (https://github.com/gijoedu83-jpg/ZEROLAG-HUB, 1)', ...(b && !(b instanceof FormData) ? { 'content-type': 'application/json' } : {}), ...h }, body: b && !(b instanceof FormData) ? JSON.stringify(b) : b }), t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } if (!r.ok) throw new Error(m + ' ' + u.replace(/webhooks\/\S+/, 'webhooks/…') + ' : ' + r.status + ' ' + JSON.stringify(j).slice(0, 500)); return j; };
const D = api('https://discord.com/api/v10', 'Bot x'), C = api('https://api.cloudflare.com/client/v4', 'Bearer x');
const P = { voir: 1n << 10n, gerer: 1n << 4n, reagir: 1n << 6n, ecrire: 1n << 11n, liens: 1n << 14n, fichiers: 1n << 15n, lire: 1n << 16n, webhooks: 1n << 29n, commandes: 1n << 31n, filsPub: 1n << 35n, filsPriv: 1n << 36n, filsEcrire: 1n << 38n };
const somme = (...k) => k.reduce((s, x) => s | P[x], 0n).toString(), FERME = ['ecrire', 'filsPub', 'filsPriv', 'filsEcrire', 'commandes'];
export const INVITE = id => 'https://discord.com/oauth2/authorize?client_id=' + id + '&scope=bot+applications.commands&permissions=' + somme('voir', 'gerer', 'liens', 'fichiers', 'lire', 'webhooks', ...FERME);
const [etape, arg] = process.argv.slice(2), image = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');

if (etape === 'voir') {
  const a = await D('GET', '/applications/@me'), g = await D('GET', '/users/@me/guilds'); E.app = a.id; E.cle = a.verify_key; garde();
  console.log('application :', a.name, a.id, '\nserveurs :', g.map(x => x.name + ' ' + x.id + (x.owner ? ' (propriétaire)' : '')).join(' | ') || 'aucun', '\ninvitation :', INVITE(a.id));
  for (const x of g) { const c = await D('GET', '/guilds/' + x.id + '/channels'); console.log(x.name, ':', c.sort((p, q) => p.position - q.position).map(k => (k.type === 4 ? '[' + k.name + ']' : '#' + k.name)).join(' ')); }
}
if (etape === 'salon') { // un salon en lecture seule, un salon privé pour les messages reçus ; rien d'existant n'est modifié
  const g = arg, moi = (await D('GET', '/users/@me')).id, l = await D('GET', '/guilds/' + g + '/channels'); E.serveur = g;
  const rang = process.env.CATEGORIE ? { parent_id: process.env.CATEGORIE } : {}; // noms et catégorie au choix, pour suivre le style du serveur
  const cree = async (cle, corps) => { if (E[cle] && l.some(c => c.id === E[cle])) return console.log(cle + ' : déjà là'); const c = await D('POST', '/guilds/' + g + '/channels', corps); E[cle] = c.id; garde(); console.log(cle + ' créé : #' + c.name); };
  await cree('salon', { name: process.env.NOM || '⚡・zerolag-hub', type: 0, ...rang, topic: 'ZeroLag Hub : téléchargement, installation, nouveautés et aide. Gratuit, Windows 10 et 11.', permission_overwrites: [{ id: g, type: 0, allow: '0', deny: somme(...FERME) }, { id: moi, type: 1, allow: somme('voir', 'ecrire', 'liens', 'fichiers', 'lire', 'webhooks', 'gerer'), deny: '0' }] });
  await cree('prive', { name: process.env.NOM_PRIVE || '📬・retours-zerolag', type: 0, ...rang, topic: 'Bugs, idées et avis envoyés depuis le salon ZeroLag Hub. Visible des administrateurs seulement.', permission_overwrites: [{ id: g, type: 0, allow: '0', deny: somme('voir') }, { id: moi, type: 1, allow: somme('voir', 'ecrire', 'liens', 'webhooks', 'gerer'), deny: '0' }] });
  for (const [cle, salon, name] of [['hook', E.salon, 'ZeroLag Hub'], ['avis', E.prive, 'Retours ZeroLag']]) if (!E[cle]) { const w = await D('POST', '/channels/' + salon + '/webhooks', { name, avatar: image(process.env.LOGO) }); E[cle] = 'https://discord.com/api/v10/webhooks/' + w.id + '/' + w.token; garde(); console.log(cle + ' : prêt'); }
  await D('PUT', '/applications/' + E.app + '/commands', [{ name: 'zerolag', type: 1, description: 'Télécharger ZeroLag Hub, l’installer, trouver de l’aide' }]); await D('PATCH', '/users/@me', { avatar: image(process.env.LOGO) }).catch(e => console.log('photo du bot : ' + e.message.slice(0, 160)));
}
if (etape === 'service') {
  const c = (await C('GET', '/accounts')).result, k = E.compte = E.compte || c[0].id, w = '/accounts/' + k + '/workers', nom = 'zerolag-salon'; let s = await C('GET', w + '/subdomain').catch(() => null); if (!s || !s.result || !s.result.subdomain) s = await C('PUT', w + '/subdomain', { subdomain: 'zerolag-' + E.app.slice(-6) });
  if (!E.kv) { E.kv = (await C('POST', '/accounts/' + k + '/storage/kv/namespaces', { title: nom })).result.id; garde(); }
  /* Réglages : ceux de pose.json ; un secret absent d'ici (E.taverne) est gardé tel quel chez Cloudflare. La mémoire des votes est créée une seule fois. */
  const deja = await C('GET', w + '/scripts/' + nom + '/settings').then(r => r.result.bindings, () => []), avant = n => deja.some(b => b.name === n), f = new FormData(), module = (n, t) => f.set(n, new Blob([fs.readFileSync(new URL('./' + n, import.meta.url))], { type: t }), n);
  const bindings = [{ type: 'kv_namespace', name: 'KV', namespace_id: E.kv }, { type: 'plain_text', name: 'CLE', text: E.cle }, { type: 'secret_text', name: 'HOOK', text: E.hook }, { type: 'secret_text', name: 'AVIS', text: E.avis }, { type: 'durable_object_namespace', name: 'ETAT', class_name: 'Etat' }, ...(E.taverne ? [{ type: 'secret_text', name: 'TAVERNE', text: JSON.stringify(E.taverne) }] : [])];
  f.set('metadata', new Blob([JSON.stringify({ main_module: 'service.js', compatibility_date: '2026-07-01', bindings, keep_bindings: E.taverne ? [] : ['secret_text'], ...(avant('ETAT') ? {} : { migrations: { new_tag: 'v1', new_sqlite_classes: ['Etat'] } }) })], { type: 'application/json' }));
  for (const n of ['service.js', 'bot.js', 'taverne.js', 'questions.js']) module(n, 'application/javascript+module'); for (const n of ['joueurs', 'idees', 'hasard', 'musique', 'videos', 'comptoir']) module('img/' + n + '.jpg', 'application/octet-stream'); await C('PUT', w + '/scripts/' + nom, f); await C('POST', w + '/scripts/' + nom + '/subdomain', { enabled: true }); await C('PUT', w + '/scripts/' + nom + '/schedules', [{ cron: '*/15 * * * *' }]);
  E.url = 'https://' + nom + '.' + s.result.subdomain + '.workers.dev'; garde(); console.log('service en ligne :', E.url);
}
if (etape === 'bouton') { await D('PATCH', '/applications/@me', { interactions_endpoint_url: E.url }); console.log('boutons reliés au service'); }
if (etape === 'essai') { const l = await D('GET', '/channels/' + E.salon + '/messages?limit=5'), c = await D('GET', '/channels/' + E.salon); console.log('messages du salon :', l.length, l.map(m => m.author.username + ' ' + JSON.stringify(m.components).length + ' caractères').join(' | ')); console.log('écriture fermée à tous :', (BigInt(c.permission_overwrites.find(o => o.id === E.serveur).deny) & P.ecrire) !== 0n); }
