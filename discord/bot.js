/* Bot du salon Discord de ZeroLag Hub (service Cloudflare Workers, sans serveur à laisser allumé).
 * Réponses aux boutons et menus, et mise à jour du salon à chaque nouvelle version (scheduled).
 * Réglages du service : CLE (clé publique de l'application), HOOK (adresse d'envoi du salon, secrète),
 * AVIS (adresse d'envoi du salon privé, secrète), KV (version affichée et numéro du message). L'animation du serveur est dans taverne.js. */
import { taverne, entretien } from './taverne.js';
const DEPOT = 'gijoedu83-jpg/ZEROLAG-HUB', SITE = 'https://github.com/' + DEPOT, BRUT = 'https://raw.githubusercontent.com/' + DEPOT + '/main/';
const V2 = 1 << 15, PRIVE = 1 << 6, CYAN = 0x12d2ff, VERT = 0x2cff8c, ORANGE = 0xffb020;
const txt = content => ({ type: 10, content });
const trait = () => ({ type: 14, divider: true, spacing: 1 });
const img = (url, description) => ({ type: 12, items: [{ media: { url }, description }] });
const rang = (...c) => ({ type: 1, components: c });
const lien = (label, url, emoji) => ({ type: 2, style: 5, label, url, emoji: { name: emoji } });
const bouton = (custom_id, label, emoji, style = 2, disabled = false) => ({ type: 2, style, custom_id, label, disabled, ...(emoji ? { emoji: { name: emoji } } : {}) });
const boite = (accent_color, ...components) => ({ type: 17, accent_color, components });
export const exe = v => SITE + '/releases/download/v' + v + '/ZeroLag-Hub-Setup-' + v + '.exe';
export const zip = v => SITE + '/releases/download/v' + v + '/ZeroLag-Hub-Portable-' + v + '.zip';

/* Description de la version → texte Discord : partie « Nouveautés » et « Corrections », sans images ni balises. */
export function resume(md) {
  const i = md.indexOf('## Nouveautés'), j = md.indexOf('## Engagements'); let s = md.slice(i < 0 ? 0 : i, j < 0 ? undefined : j);
  s = s.replace(/<[^>]+>/g, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/^## Nouveautés\s*/, '').replace(/^## /gm, '### ').replace(/\n{3,}/g, '\n\n').trim();
  const titres = [...s.split(/^### Corrections/m)[0].matchAll(/^### (.+)$/gm)].map(m => m[1].trim());
  if (s.length > 3200) { s = s.slice(0, 3200); s = s.slice(0, Math.max(s.lastIndexOf('\n- '), s.lastIndexOf('\n\n'), 200)) + '\n\n…'; }
  return { titres, texte: s };
}

export function panneau(v, titres = []) {
  const quoi = titres.slice(0, 6).map(t => '- ' + t).join('\n');
  return { flags: V2, allowed_mentions: { parse: [] }, components: [
    boite(CYAN,
      img(BRUT + 'docs/images/pub-discord.png', 'ZeroLag Hub : le jeu d’abord. Le lanceur gratuit qui optimise Windows pour le jeu.'),
      txt('# ZeroLag Hub ' + v + '\nLe lanceur gratuit qui règle Windows et votre PC pour le jeu. **Tout est annulable**, rien n’est ajouté dans vos jeux et aucune donnée personnelle n’est envoyée.' + (quoi ? '\n### Nouveau dans la ' + v + '\n' + quoi : '')),
      rang(lien('Télécharger', exe(v), '⬇️'), lien('Version portable', zip(v), '📦'), lien('GitHub', SITE, '🔗')),
      trait(),
      txt('## Installer en 1 minute\n1. Cliquez sur **Télécharger**, puis ouvrez **ZeroLag-Hub-Setup-' + v + '.exe**.\n2. Si Windows affiche « Windows a protégé votre ordinateur » : **Informations complémentaires**, puis **Exécuter quand même**. L’app n’est pas signée, car la signature est payante.\n3. L’app s’ouvre toute seule. Sur l’Accueil, appliquez le profil marqué **Conseillé**.\n4. Lancez votre jeu : le **Boost** s’active, puis tout revient comme avant quand vous quittez.'),
      trait(),
      txt('## Une question ?\nLes réponses s’affichent pour vous seul.'),
      rang(bouton('g:0', 'Guide pas à pas', '🧭', 1), bouton('p', 'Quel profil ?', '🎯'), bouton('n', 'Nouveautés', '✨'), bouton('a', 'Aide', '🛟'), bouton('avis', 'Bug ou idée', '💬')),
      txt('-# Windows 10 et 11, 64 bits. Déjà installé ? La mise à jour se fait depuis le bouton de version, en bas à gauche de l’app. Pour être prévenu des nouvelles versions : clic droit sur ce salon › Notifications › Tous les messages.'))
  ] };
}

const GUIDE = [
  v => ['Télécharger', 'Prenez **ZeroLag-Hub-Setup-' + v + '.exe** avec le bouton ci-dessous.\n\nPréférez ce lien à une copie trouvée ailleurs : c’est le seul officiel.\n\nPas envie d’installer ? La version portable est un fichier .zip à décompresser, puis ouvrez **ZeroLag Hub.exe**.'],
  () => ['Ouvrir l’installateur', 'Pas besoin des droits administrateur.\n\nSi Windows affiche « Windows a protégé votre ordinateur » :\n1. cliquez sur **Informations complémentaires** ;\n2. puis sur **Exécuter quand même**.\n\nCet avertissement vient de l’absence de signature payante, pas d’un virus détecté. Si votre antivirus signale vraiment quelque chose, n’insistez pas et prévenez-nous avec **Bug ou idée**.'],
  () => ['Choisir un profil', 'Sur l’**Accueil**, l’app analyse votre PC et marque un profil **Conseillé**.\n- **Équilibré** : sans inconvénient.\n- **Performances** : pour un PC de jeu.\n- **Compétitif** : latence minimale.\n\nChaque changement est affiché avant d’être appliqué, et l’état d’origine de votre PC est enregistré.'],
  () => ['Jouer', 'Lancez votre jeu comme d’habitude, ou depuis **Jeux › Mes jeux**.\n\nLe **Boost** s’active avec le jeu et rend tout à la fermeture. Le **compteur FPS** se règle dans **Jeux › Compteur FPS**, et le bilan de chaque partie est dans **Rapports de partie**.\n\nBon jeu !']
];
export function guide(n, v) {
  n = Math.max(0, Math.min(GUIDE.length - 1, n | 0)); const [t, s] = GUIDE[n](v);
  return { flags: V2 | PRIVE, components: [boite(CYAN, txt('-# Étape ' + (n + 1) + ' sur ' + GUIDE.length + '\n## ' + t + '\n' + s),
    ...(n ? [] : [rang(lien('Télécharger', exe(v), '⬇️'), lien('Version portable', zip(v), '📦'))]),
    rang(bouton('g:' + (n - 1), 'Précédent', '◀️', 2, n === 0), bouton('g:' + (n + 1), 'Suivant', '▶️', 1, n === GUIDE.length - 1)))] };
}

export const AIDE = {
  smartscreen: ['Windows bloque l’installation', '🛡️', 'Cliquez sur **Informations complémentaires**, puis **Exécuter quand même**. L’installateur n’est pas signé (la signature est payante), donc Windows ne connaît pas encore son éditeur.\n\nTéléchargez toujours depuis ce salon ou depuis GitHub.'],
  antivirus: ['Mon antivirus signale l’app', '🚨', 'N’ajoutez pas d’exception au hasard. Vérifiez d’abord que le fichier vient bien de ce salon ou de GitHub, puis envoyez-nous le nom de l’antivirus et le texte exact de l’alerte avec **Bug ou idée**.'],
  compteur: ['Le compteur FPS ne s’affiche pas', '📊', '1. Dans **Jeux › Compteur FPS**, vérifiez qu’il est activé.\n2. Dans **Jeux › Mes jeux**, votre jeu doit être dans la liste, avec son compteur allumé.\n3. En jeu, choisissez **plein écran fenêtré** ou **fenêtré sans bordure**.\n4. Acceptez la **mesure sans mode administrateur** quand l’app la propose : sans elle, les FPS ne peuvent pas être lus.'],
  jeu: ['Mon jeu n’est pas dans la liste', '🎮', 'Dans **Jeux › Mes jeux**, cliquez sur **Actualiser**. S’il n’apparaît toujours pas, lancez le jeu, puis choisissez **Ajouter un jeu ouvert**.'],
  boost: ['Le Boost, ça fait quoi ?', '⚡', 'Pendant la partie, il libère le PC pour le jeu : alimentation, tâches de fond, applications que vous avez choisies de fermer. Tout est rendu à la fermeture du jeu.\n\nPour ne pas booster un jeu, éteignez son **Boost auto** dans **Jeux › Mes jeux**.'],
  retour: ['Revenir comme avant', '↩️', '**Réglages › Historique et restauration › Restaurer mon PC d’origine** remet exactement les réglages relevés au premier lancement. Vous pouvez aussi annuler un seul réglage.'],
  maj: ['Mettre à jour', '🔄', 'Cliquez sur le **bouton de version**, en bas à gauche de l’app. Vos réglages, vos jeux et vos rapports sont gardés. Avec la version portable, l’app vous amène à la page de téléchargement.'],
  anticheat: ['Est-ce risqué avec les anti-triches ?', '🎯', 'ZeroLag n’ajoute rien dans vos jeux et ne modifie pas leurs fichiers : le compteur est une fenêtre posée par-dessus, et les FPS sont lus par Windows.'],
  retirer: ['Désinstaller', '🗑️', 'Pour rendre aussi vos réglages Windows, utilisez d’abord **Restaurer mon PC d’origine** (Réglages › Historique et restauration).\n\nEnsuite : **Paramètres de Windows › Applications › ZeroLag Hub › Désinstaller**.']
};
export function aide(k) {
  const a = AIDE[k];
  return { flags: V2 | PRIVE, components: [boite(a ? CYAN : VERT, txt(a ? '## ' + a[0] + '\n' + a[2] : '## Aide\nChoisissez votre question.'),
    rang({ type: 3, custom_id: 'a:choix', placeholder: a ? 'Une autre question' : 'Votre question', options: Object.entries(AIDE).map(([value, x]) => ({ value, label: x[0], emoji: { name: x[1] }, default: value === k })) }),
    rang(bouton('avis', 'Je n’ai pas trouvé', '💬')))] };
}

const PROFILS = {
  fixe: ['Compétitif', 'PC fixe et jeux compétitifs : la latence passe avant tout. En échange, les animations de Windows, la transparence et l’accélération de la souris sont coupées, et la consommation augmente.'],
  solo: ['Performances', 'PC fixe et jeux solo : plus de réserve pour le jeu, et Windows garde son apparence. La consommation augmente un peu.'],
  mixte: ['Équilibré', 'Jeu et travail sur le même PC : les réglages utiles au jeu, sans inconvénient au quotidien.'],
  portable: ['Équilibré', 'PC portable : la batterie et la température comptent. Le Boost apporte le reste pendant la partie, puis rend tout.']
};
export function profil(k) {
  const p = PROFILS[k], b = (id, l, e) => bouton('p:' + id, l, e, k === id ? 1 : 2);
  return { flags: V2 | PRIVE, components: [boite(p ? VERT : CYAN, txt(p ? '## ' + p[0] + '\n' + p[1] + '\n\n-# L’app affine ce conseil avec votre vrai matériel : si elle marque un autre profil Conseillé sur l’Accueil, suivez-la.' : '## Quel profil pour vous ?\nVotre PC sert surtout à…'),
    rang(b('fixe', 'Jeux compétitifs', '🏆'), b('solo', 'Jeux solo', '🗺️'), b('mixte', 'Jeu et travail', '💼'), b('portable', 'PC portable', '💻')))] };
}

export const nouveautes = e => ({ flags: V2 | PRIVE, components: [boite(CYAN, txt('## Version ' + e.v + '\n' + (e.texte || 'Le détail est sur GitHub.')), rang(lien('Télécharger', exe(e.v), '⬇️'), lien('Tout lire', SITE + '/releases/tag/v' + e.v, '📖')))] });
export const formulaire = () => ({ custom_id: 'avis:ok', title: 'Bug, idée ou avis', components: [
  { type: 18, label: 'C’est…', component: { type: 3, custom_id: 'genre', options: [['bug', 'Un bug', '🐞'], ['idee', 'Une idée', '💡'], ['avis', 'Un avis', '⭐']].map(([value, label, name]) => ({ value, label, emoji: { name } })) } },
  { type: 18, label: 'Votre message', description: 'Pour un bug : ce que vous faisiez, et ce qui s’est passé.', component: { type: 4, custom_id: 'texte', style: 2, min_length: 10, max_length: 1500 } },
  { type: 18, label: 'Votre PC (facultatif)', description: 'Dans l’app : Mon PC › Configuration › Copier ma configuration.', component: { type: 4, custom_id: 'pc', style: 2, required: false, max_length: 1500 } }] });
const mot = (s, c = VERT) => ({ flags: V2 | PRIVE, components: [boite(c, txt(s))] });
const rep = (type, data) => Response.json({ type, data });
const octets = h => Uint8Array.from((h || '').match(/../g) || [], x => parseInt(x, 16));

async function signe(req, corps, cle) {
  try {
    const k = await crypto.subtle.importKey('raw', octets(cle), { name: 'Ed25519' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'Ed25519' }, k, octets(req.headers.get('x-signature-ed25519')), new TextEncoder().encode((req.headers.get('x-signature-timestamp') || '') + corps));
  } catch { return false; }
}
const etat = async env => JSON.parse(await env.KV.get('etat') || 'null') || { v: '1.1.17', titres: [], texte: '' };

async function avis(i, env) {
  const u = (i.member && i.member.user) || i.user, c = {}; for (const l of i.data.components) if (l.component) c[l.component.custom_id] = l.component.values ? l.component.values[0] : l.component.value;
  if (await env.KV.get('avis:' + u.id)) return mot('Votre message précédent vient d’arriver. Réessayez dans quelques minutes.', ORANGE);
  const cite = s => String(s || '').replace(/`/g, 'ʼ').slice(0, 1500), g = { bug: '🐞 Bug', idee: '💡 Idée', avis: '⭐ Avis' }[c.genre] || '💬 Message';
  const r = await fetch(env.AVIS + '?with_components=true', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ flags: V2, allowed_mentions: { parse: [] },
    components: [boite(c.genre === 'bug' ? ORANGE : VERT, txt('## ' + g + '\nDe <@' + u.id + '>'), txt('```\n' + cite(c.texte) + '\n```'), ...(c.pc ? [txt('**Son PC**\n```\n' + cite(c.pc) + '\n```')] : []))] }) });
  if (!r.ok) return mot('L’envoi n’a pas marché. Réessayez, ou écrivez sur GitHub : ' + SITE + '/issues', ORANGE);
  await env.KV.put('avis:' + u.id, '1', { expirationTtl: 300 });
  return mot('## Merci !\nVotre message est arrivé. Il n’est visible que par l’équipe du serveur.');
}

export async function repond(i, env, ctx) {
  if (i.type === 1) return Response.json({ type: 1 });
  if (i.type === 2 ? i.data.name === 'taverne' : String((i.data && i.data.custom_id) || '').startsWith('t:')) return taverne(i, env, ctx);
  const e = await etat(env);
  if (i.type === 2) { const p = panneau(e.v, e.titres); return rep(4, { ...p, flags: p.flags | PRIVE }); }
  if (i.type === 5) return rep(4, await avis(i, env));
  const id = (i.data && i.data.custom_id) || '', suite = !!(i.message && i.message.flags & PRIVE) ? 7 : 4; // dans une réponse privée : même message mis à jour
  if (id === 'avis') return rep(9, formulaire());
  if (id === 'n') return rep(4, nouveautes(e));
  if (id === 'a' || id === 'a:choix') return rep(suite, aide(i.data.values && i.data.values[0]));
  if (id === 'p' || id.startsWith('p:')) return rep(suite, profil(id.slice(2)));
  if (id.startsWith('g:')) return rep(suite, guide(+id.slice(2), e.v));
  return rep(4, mot('Ce bouton n’existe plus. Utilisez le dernier message du salon.', ORANGE));
}

/* Nouvelle version seulement : le rôle choisi par les membres intéressés est prévenu. */
const previent = (env, m) => { let r; try { r = JSON.parse(env.TAVERNE).zerolag; } catch {} return r ? { ...m, allowed_mentions: { parse: [], roles: [r] }, components: [txt('<@&' + r + '> une nouvelle version est arrivée.'), ...m.components] } : m; };
const num = v => String(v).split('.').reduce((n, x) => n * 1000 + (+x || 0), 0);
/* Toutes les 15 minutes : nouvelle version publiée, ou message effacé par erreur → message complet renvoyé en bas du salon, l'ancien est retiré. */
export async function veille(env) {
  const y = await fetch(SITE + '/releases/latest/download/latest.yml', { headers: { 'user-agent': 'zerolag-salon' } }); if (!y.ok) return 'version illisible';
  const v = ((await y.text()).match(/^version: (\d+\.\d+\.\d+)\s*$/m) || [])[1]; if (!v) return 'version illisible';
  const e = JSON.parse(await env.KV.get('etat') || 'null') || {};
  if (e.v && num(v) < num(e.v)) return 'version plus ancienne, ignorée';
  if (e.v === v && e.id) { const r = await fetch(env.HOOK + '/messages/' + e.id); if (r.status !== 404) return 'à jour'; }
  const d = await fetch(BRUT + 'docs/release-' + v + '.md'), n = d.ok ? resume(await d.text()) : { titres: [], texte: '' };
  const r = await fetch(env.HOOK + '?wait=true&with_components=true', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(e.v && e.v !== v ? previent(env, panneau(v, n.titres)) : panneau(v, n.titres)) });
  if (!r.ok) return 'envoi refusé ' + r.status + ' ' + (await r.text()).slice(0, 300);
  const m = await r.json(); await env.KV.put('etat', JSON.stringify({ v, id: m.id, titres: n.titres, texte: n.texte }));
  if (e.id) await fetch(env.HOOK + '/messages/' + e.id, { method: 'DELETE' });
  return 'message de la ' + v + ' envoyé';
}

export default {
  async fetch(req, env, ctx) {
    if (req.method !== 'POST') return new Response('ZeroLag Hub', { status: 200 });
    const corps = await req.text(); if (!await signe(req, corps, env.CLE)) return new Response('signature refusée', { status: 401 });
    return repond(JSON.parse(corps), env, ctx);
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(Promise.allSettled([veille(env), entretien(env, ev && ev.scheduledTime)]).then(l => console.log(l.map(x => x.value || String(x.reason)).join(' | ')))); }
};
