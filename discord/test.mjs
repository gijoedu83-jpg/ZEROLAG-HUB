/* Contrôle du bot sans réseau : signature, chaque bouton, limites de Discord, mise à jour du salon. */
import fs from 'node:fs';
import bot, * as B from './bot.js';
let ok = 0, ko = 0; const t = (c, m, d) => { c ? ok++ : (ko++, console.log('ÉCHEC', m, d === undefined ? '' : JSON.stringify(d).slice(0, 300))); };
const doc = fs.readFileSync(process.argv[2], 'utf8');
/* limites : 40 éléments, 4 000 caractères, 5 boutons par rangée, libellés de 80, identifiants uniques */
const borne = (m, nom) => { let n = 0, car = 0; const ids = []; (function va(l) { for (const c of l) { n++; if (c.type === 10) { car += c.content.length; t(c.content.trim(), nom + ' : texte vide'); }
  if (c.type === 1) t(c.components.length >= 1 && c.components.length <= 5, nom + ' : rangée', c.components.length);
  if (c.type === 2) { t((c.label || '').length > 0 && c.label.length <= 80, nom + ' : libellé', c.label); t(c.style === 5 ? /^https:/.test(c.url) && !c.custom_id : c.custom_id && !c.url, nom + ' : bouton', c); }
  if (c.type === 3) { t(c.options.length <= 25 && c.options.every(o => o.label.length <= 100), nom + ' : menu'); }
  if (c.custom_id) ids.push(c.custom_id); if (c.components) va(c.components); if (c.component) va([c.component]); } })(m.components);
  t(n <= 40, nom + ' : éléments', n); t(car <= 4000, nom + ' : caractères', car); t(new Set(ids).size === ids.length, nom + ' : identifiants en double', ids); return [n, car]; };
const R = B.resume(doc); console.log('titres :', R.titres.join(' | ')); t(R.titres.length >= 3 && !/<|raw\.github/.test(R.texte), 'description nettoyée', R.texte.slice(0, 200));
console.log('panneau', borne(B.panneau('1.1.17', R.titres), 'panneau')); console.log('nouveautés', borne(B.nouveautes({ v: '1.1.17', ...R }), 'nouveautés'));
for (let i = 0; i < 4; i++) borne(B.guide(i, '1.1.17'), 'guide ' + i); for (const k of [undefined, ...Object.keys(B.AIDE)]) borne(B.aide(k), 'aide ' + k); for (const k of ['', 'fixe', 'solo', 'mixte', 'portable']) borne(B.profil(k), 'profil ' + k);
const F = B.formulaire(); t(F.components.length <= 5 && F.title.length <= 45 && F.components.every(l => l.type === 18 && l.label.length <= 45 && (l.description || '').length <= 100), 'formulaire');
/* signature */
const kp = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']), hex = b => Buffer.from(b).toString('hex');
const kv = new Map(), env = { CLE: hex(await crypto.subtle.exportKey('raw', kp.publicKey)), HOOK: 'https://discord.test/hook', AVIS: 'https://discord.test/avis', KV: { get: async k => kv.get(k) || null, put: async (k, v) => { kv.set(k, v); } } };
const envoie = async (o, faux) => { const corps = JSON.stringify(o), ts = '1700000000', s = hex(await crypto.subtle.sign('Ed25519', kp.privateKey, new TextEncoder().encode(ts + corps))); return bot.fetch(new Request('https://x.test/', { method: 'POST', body: faux ? corps + ' ' : corps, headers: { 'x-signature-ed25519': s, 'x-signature-timestamp': ts } }), env); };
t((await envoie({ type: 1 }, true)).status === 401, 'signature fausse refusée'); t((await bot.fetch(new Request('https://x.test/', { method: 'POST', body: '{}' }), env)).status === 401, 'sans signature refusée');
t((await (await envoie({ type: 1 })).json()).type === 1, 'contrôle de Discord');
/* faux réseau : GitHub et Discord */
let version = '1.1.17', posts = [], suppr = [], absent = false, panne = false;
globalThis.fetch = async (u, o = {}) => { u = String(u); if (u.endsWith('latest.yml')) return panne ? new Response('', { status: 503 }) : new Response('version: ' + version + '\nfiles:\n'); if (u.includes('raw.githubusercontent')) return new Response(doc);
  if (o.method === 'POST') { const b = JSON.parse(o.body); borne(b, 'envoi'); posts.push([u, b]); return Response.json({ id: 'm' + posts.length }); } if (o.method === 'DELETE') { suppr.push(u); return new Response(null, { status: 204 }); } return new Response('{}', { status: absent ? 404 : 200 }); };
await B.veille(env); t(posts.length === 1 && JSON.parse(kv.get('etat')).v === '1.1.17', 'premier message'); t(await B.veille(env) === 'à jour' && posts.length === 1, 'rien à faire');
version = '1.1.18'; await B.veille(env); t(posts.length === 2 && suppr.length === 1 && suppr[0].endsWith('/m1') && JSON.stringify(posts[1]).includes('ZeroLag-Hub-Setup-1.1.18.exe'), 'nouvelle version : message remplacé', suppr);
version = '1.1.9'; await B.veille(env); t(posts.length === 2, 'jamais de retour en arrière'); version = '1.1.18'; absent = true; await B.veille(env); t(posts.length === 3, 'message effacé : renvoyé'); absent = false;
panne = true; await B.veille(env); t(posts.length === 3 && JSON.parse(kv.get('etat')).v === '1.1.18', 'GitHub en panne : rien ne change'); panne = false;
/* boutons */
const clic = async (id, d = {}, prive = false) => (await envoie({ type: 3, data: { custom_id: id, ...d }, message: { flags: prive ? 64 | 32768 : 32768 }, member: { user: { id: '42' } } })).json();
const vus = []; (function va(l) { for (const c of l) { if (c.custom_id) vus.push(c.custom_id); if (c.components) va(c.components); } })(posts[2][1].components); console.log('boutons du salon :', vus.join(', '));
for (const id of vus) { const r = await clic(id); t(id === 'avis' ? r.type === 9 : r.type === 4 && r.data.flags & 64, 'bouton ' + id, r); if (r.type === 4) borne(r.data, id); }
t((await clic('g:1', {}, true)).type === 7 && (await clic('p:solo', {}, true)).type === 7 && (await clic('a:choix', { values: ['compteur'] }, true)).type === 7, 'même message mis à jour'); t((await clic('inconnu')).type === 4, 'ancien bouton');
const cmd = await (await envoie({ type: 2, data: { name: 'zerolag' } })).json(); t(cmd.type === 4 && cmd.data.flags & 64, 'commande /zerolag');
/* formulaire : mentions neutralisées, envois répétés freinés */
const f = { type: 5, member: { user: { id: '42' } }, data: { custom_id: 'avis:ok', components: [{ type: 18, component: { custom_id: 'genre', values: ['bug'] } }, { type: 18, component: { custom_id: 'texte', value: '@everyone ``` essai de message' } }, { type: 18, component: { custom_id: 'pc', value: '' } }] } };
let n = posts.length; const a1 = await (await envoie(f)).json(); t(posts.length === n + 1 && posts[n][0].startsWith('https://discord.test/avis') && posts[n][1].allowed_mentions.parse.length === 0 && !/``` essai/.test(JSON.stringify(posts[n][1])), 'avis envoyé', posts[n]); t(/Merci/.test(JSON.stringify(a1)), 'remerciement'); await envoie(f); t(posts.length === n + 1, 'envoi répété freiné');
console.log(ok + ' réussis, ' + ko + ' échec(s)'); process.exit(ko ? 1 : 0);
