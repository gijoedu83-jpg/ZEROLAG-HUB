/* Le Tavernier : partie du bot qui anime un serveur Discord (recherche de joueurs, idées avec vote, coin du hasard, juke-box, vidéos avec vote, question du comptoir).
 * Réglages du service : TAVERNE (secret, JSON : adresses d'envoi, salons, jeux, rôles) et ETAT (objet durable, mémoire exacte des votes et des équipes).
 * Un panneau n'est posé que si son salon est réglé (joueurs, idees, hasard, musique, videos) ; la question du comptoir, si « comptoir » est réglé. Sans TAVERNE, rien de tout cela n'est actif. */
import { QUESTIONS } from './questions.js';
const V2 = 1 << 15, PRIVE = 1 << 6, FEU = 0xff7a2f, VERT = 0x2fbf71, OR = 0xf2b63d, ROUGE = 0xd9534f, JOUR = 864e5;
const txt = content => ({ type: 10, content }), trait = () => ({ type: 14, divider: true, spacing: 1 }), rang = (...c) => ({ type: 1, components: c });
const bouton = (custom_id, label, emoji, style = 2, disabled = false) => ({ type: 2, style, custom_id, disabled, ...(label ? { label } : {}), ...(emoji ? { emoji: { name: emoji } } : {}) });
const lien = (label, url, emoji) => ({ type: 2, style: 5, label, url, emoji: { name: emoji } });
const boite = (accent_color, ...components) => ({ type: 17, accent_color, components: components.filter(Boolean) });
const image = (url, description) => ({ type: 12, items: [{ media: { url }, description }] });
const rep = (type, data) => Response.json(data ? { type, data } : { type });
const muet = { parse: [] };
const prive = (s, c = FEU, ...suite) => ({ flags: V2 | PRIVE, allowed_mentions: muet, components: [boite(c, txt(s), ...suite)] });
/* Texte d'un membre : ni mise en forme, ni lien masqué, ni mention, lignes limitées. */
export const net = (s, n = 400, lignes = 6) => String(s || '').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n).split(/\s*\n\s*/).filter(Boolean).slice(0, lignes).join('\n').replace(/([\\*_~`|>#\[\]()<@:-])/g, '\\$1');
const cite = s => s.split('\n').map(l => '> ' + l).join('\n');
const champs = i => { const c = {}; for (const l of i.data.components || []) if (l.component) c[l.component.custom_id] = l.component.values ? l.component.values[0] : l.component.value; return c; };
const qui = i => (i.member && i.member.user) || i.user, chef = i => { const p = BigInt((i.member && i.member.permissions) || 0); return [3n, 5n, 13n].some(b => p >> b & 1n); };
const hasard = n => { const m = Math.floor(2 ** 32 / n) * n, t = new Uint32Array(1); do crypto.getRandomValues(t); while (t[0] >= m); return t[0] % n; };
const melange = l => { l = [...l]; for (let k = l.length - 1; k > 0; k--) { const j = hasard(k + 1); [l[k], l[j]] = [l[j], l[k]]; } return l; };

/* ---- mémoire exacte (objet durable) ---- */
export class Etat {
  constructor(etat) { this.m = etat.storage; }
  async fetch(req) { const q = await req.json(); return Response.json(await this[({ frein: 1, garde: 1, lit: 1, ote: 1, vote: 1, statut: 1, vient: 1, part: 1, complet: 1, panneau: 1, perimes: 1, classement: 1, sacre: 1, question: 1, posee: 1 })[q.op] ? q.op : 'rien'](q)); }
  rien() { return null; }
  async frein({ cle, ms, t }) { const d = await this.m.get('f:' + cle) || 0; if (t - d < ms) return { attendre: Math.ceil((ms - (t - d)) / 1000) }; await this.m.put('f:' + cle, t); return {}; }
  async garde({ cle, v }) { await this.m.put(cle, v); return v; }
  async lit({ cle }) { return await this.m.get(cle) || null; }
  async ote({ cle }) { const v = await this.m.get(cle) || null; await this.m.delete(cle); return v; }
  async vote({ cle, u, s, fixe }) { const v = await this.m.get(cle); if (!v || v.statut) return v || null; if (v.v[u] === s && !fixe) delete v.v[u]; else v.v[u] = s; await this.m.put(cle, v); return v; }
  async statut({ cle, statut }) { const v = await this.m.get(cle); if (!v) return null; v.statut = statut; await this.m.put(cle, v); return v; }
  async vient({ cle, u }) { const v = await this.m.get(cle); if (!v) return null; if (v.j.includes(u)) return { ...v, deja: true }; if (v.j.length >= v.total) return { ...v, plein: true }; v.j.push(u); await this.m.put(cle, v); return { ...v, vientDeRemplir: v.j.length === v.total }; }
  async part({ cle, u }) { const v = await this.m.get(cle); if (!v) return null; if (!v.j.includes(u)) return { ...v, absent: true }; v.j = v.j.filter(x => x !== u); const rappel = v.rappel; delete v.rappel; await this.m.put(cle, v); return { ...v, ancienRappel: rappel }; }
  async complet({ cle, id }) { const v = await this.m.get(cle); if (!v) return null; v.rappel = id; await this.m.put(cle, v); return v; }
  /* Vidéos en course : celles partagées depuis la dernière perle, la plus aimée d'abord, puis la plus ancienne. */
  async classement({ n, semaine }) { if (semaine && await this.m.get('perle:semaine') === semaine) return null; const d = await this.m.get('perle:depuis') || 0, l = []; for (const [k, v] of await this.m.list({ prefix: 'm:' })) { const p = Object.keys(v.v).length; if (v.t > d && p) l.push({ id: k.slice(2), auteur: v.auteur, texte: v.texte, p, t: v.t }); } return l.sort((a, b) => b.p - a.p || a.t - b.t).slice(0, n); }
  async sacre({ semaine, t }) { await this.m.put('perle:semaine', semaine); if (t) await this.m.put('perle:depuis', t); return {}; }
  /* Question du comptoir : une par jour prévu, dans l'ordre de la liste ; notée une fois envoyée, pour réessayer si l'envoi échoue. */
  async question({ jour }) { const c = await this.m.get('comptoir') || { n: -1 }; return c.jour === jour ? null : { n: c.n + 1, ancien: c.id }; }
  async posee({ jour, id, n, t }) { const c = await this.m.get('comptoir'); if (c && c.id) await this.m.delete('c:' + c.id); await this.m.put('comptoir', { jour, id, n }); await this.m.put('c:' + id, { n, v: {}, t }); return {}; }
  async panneau({ nom, id }) { const a = await this.m.get('p:' + nom) || null; await this.m.put('p:' + nom, id); return { ancien: a }; }
  async perimes({ t }) { const l = []; for (const [k, v] of await this.m.list({ prefix: 'a:' })) if (t - v.t > JOUR) { l.push({ id: k.slice(2), rappel: v.rappel }); await this.m.delete(k); } for (const [k, v] of await this.m.list({ prefix: 'm:' })) if (t - v.t > 30 * JOUR) await this.m.delete(k); for (const [k, v] of await this.m.list({ prefix: 'f:' })) if (t - v > JOUR) await this.m.delete(k); return l; }
}
const memoire = env => async (op, q) => (await env.ETAT.get(env.ETAT.idFromName('taverne')).fetch('https://etat/', { method: 'POST', body: JSON.stringify({ op, ...q }) })).json();
const regle = env => { try { return JSON.parse(env.TAVERNE); } catch { return null; } };

/* ---- messages ---- */
const jeu = (T, k) => T.jeux.find(x => x.k === k), salon = (T, id) => 'https://discord.com/channels/' + T.serveur + '/' + id;
const boutonsJeux = T => rang(...T.jeux.slice(0, 4).map(x => bouton('t:jeu:' + x.k, x.nom, x.emoji)), bouton('t:jeu:autre', 'Autre jeu', '🎮'));
const boutonsHasard = () => [rang(bouton('t:h:jeu', 'On joue à quoi ?', '🎰', 1), bouton('t:h:equipes', 'Faire des équipes', '⚔️')), rang(bouton('t:h:piece', 'Pile ou face', '🪙'), bouton('t:h:des', 'Lancer les dés', '🎲'))];
/* Ambiances : des morceaux précis (titre et artiste), trouvés par n'importe quel lecteur de musique. */
const SONS = {
  jeu: ['Gaming', '🎮', ['TheFatRat Unity', 'Alan Walker Fade', 'Vicetone Nevada', 'Different Heaven Nekozilla', 'DEAF KEV Invincible', 'Elektronomia Sky High', 'Tobu Candyland', 'TheFatRat Monody']],
  chill: ['Chill', '🌙', ['Kavinsky Nightcall', 'Petit Biscuit Sunset Lover', 'Nujabes Feather', 'Tycho Awake', 'ODESZA A Moment Apart', 'Bonobo Kerala', 'Khruangbin White Gloves', 'Joji Slow Dancing in the Dark']],
  fete: ['Soirée', '🎉', ['Stardust Music Sounds Better With You', 'Avicii Levels', 'Bob Sinclar World Hold On', 'Martin Solveig Hello', 'David Guetta Titanium', 'Benny Benassi Satisfaction', 'Justice D.A.N.C.E.', 'Daft Punk Around the World']],
  rap: ['Rap FR', '🎤', ['Orelsan La Quête', 'Nekfeu On verra', 'PNL Au DD', 'IAM Demain c’est loin', 'Suprême NTM Ma Benz', 'Booba 92i Veyron', 'SCH Fusil', 'Orelsan Basique']],
  an2000: ['Années 2000', '💿', ['Daft Punk One More Time', 'Linkin Park In the End', 'Eminem Without Me', 'Gorillaz Feel Good Inc', 'The Killers Mr. Brightside', 'Britney Spears Toxic', 'Modjo Lady', 'Outkast Hey Ya']]
};
const boutonsSons = () => rang(...Object.entries(SONS).map(([k, x], n) => bouton('t:son:' + k, x[0], x[1], n ? 2 : 1)));
const son = (T, k, n, ici) => { const [nom, emoji, l] = SONS[k]; n = Number.isInteger(n) ? (n + 1) % l.length : hasard(l.length); return { ...prive('## ' + emoji + ' Ambiance ' + nom + '\nInstalle-toi en vocal, copie cette ligne et envoie-la ' + (ici ? 'ici' : 'dans <#' + T.musique.salon + '>') + ' :\n```\nm!play ' + l[n].replace(/’/g, "'") + '\n```', VERT, rang(bouton('t:son:' + k + ':' + n, 'Un autre morceau', '🔁'))) }; };
export const PANNEAUX = {
  musique: T => [image(T.url + '/img/musique.jpg', 'Le juke-box. Choisis l’ambiance, monte le son.'), txt('Rejoins une table vocale, puis écris ta commande ici.\n`m!play titre ou lien` : lancer un morceau\n`m!pause` : mettre en pause\n`m!skip` : passer au suivant\n`m!q` : voir la file'), trait(), txt('**Pas d’idée ? Choisis une ambiance.**'), boutonsSons()],
  videos: T => [image(T.url + '/img/videos.jpg', 'Les perles du bar. Partage, vote, la meilleure gagne.'), txt('Un TikTok, un Insta, un YouTube ? Partage le lien, le bar vote.'), rang(bouton('t:video', 'Partager une vidéo', '📎', 1), bouton('t:rang', 'Le classement', '🏆')), txt('-# La perle de la semaine est sacrée chaque dimanche à 20 h.')],
  joueurs: T => [image(T.url + '/img/joueurs.jpg', 'Qui joue ce soir ? Trouve ton équipage en deux clics.'), txt('Choisis ton jeu, dis l’heure et le nombre de joueurs : l’annonce prévient ceux qui y jouent.'), boutonsJeux(T), txt('-# Une annonce s’efface toute seule au bout de 24 h.')],
  idees: T => [image(T.url + '/img/idees.jpg', 'La boîte à idées. Propose, vote, on décide ensemble.'), txt('Une envie, un jeu, un salon qui manque ? Propose, tout le monde vote.'), rang(bouton('t:idee', 'Proposer une idée', '💡', 1))],
  hasard: T => [image(T.url + '/img/hasard.jpg', 'Le coin du hasard. Un jeu au hasard, des équipes, un défi.'), txt('Impossible de choisir ? Laisse faire le hasard.'), ...boutonsHasard(), txt('-# Tape **/taverne** dans n’importe quel salon pour retrouver tous ces boutons.')]
};
const panneau = (T, nom) => ({ flags: V2, allowed_mentions: muet, components: [boite(FEU, ...PANNEAUX[nom](T))] });
export const menu = T => ({ flags: V2 | PRIVE, allowed_mentions: muet, components: [boite(FEU, txt('## La taverne\nTout est à portée de main, d’où que tu sois.'), trait(), txt('**Trouver des joueurs**'), boutonsJeux(T), txt('**Laisser faire le hasard**'), ...boutonsHasard(), ...(T.musique ? [txt('**Mettre de la musique**'), boutonsSons()] : []), ...(T.videos ? [txt('**Partager une vidéo**'), rang(bouton('t:video', 'Partager une vidéo', '📎'), bouton('t:rang', 'Le classement', '🏆'))] : []), txt('**Donner ton avis**'), rang(bouton('t:idee', 'Proposer une idée', '💡'), lien('Voir les idées', salon(T, T.idees.salon), '🗳️'), lien('Voir les annonces', salon(T, T.joueurs.salon), '👥')))] });

export function annonce(T, a) {
  const x = jeu(T, a.k), nom = x ? x.nom : a.nom, emoji = x ? x.emoji : '🎮', reste = a.total - a.j.length, voc = x ? x.vocal : T.vocal;
  return { flags: V2, allowed_mentions: { parse: [], roles: x && x.role ? [x.role] : [] }, components: [...(x && x.role ? [txt('<@&' + x.role + '>')] : []), boite(reste ? FEU : VERT,
    txt('## ' + emoji + ' ' + nom + '\n🕘 **' + a.heure + '**\n' + (reste ? '<@' + a.auteur + '> cherche encore **' + reste + ' joueur' + (reste > 1 ? 's' : '') + '**.' : '**L’équipage est au complet !**') + (a.texte ? '\n' + cite(a.texte) : '')), trait(),
    txt('**L’équipage : ' + a.j.length + ' sur ' + a.total + '**\n' + a.j.map(u => '🏴‍☠️ <@' + u + '>').join('\n')),
    rang(bouton('t:vient', 'Je viens', '✅', 3, !reste), bouton('t:part', 'Me retirer'), ...(voc ? [lien(x ? 'Vocal ' + nom : 'Vocal', salon(T, voc), '🔊')] : []), bouton('t:clore', 'Clore', '🗑️')))] };
}
export function idee(d) {
  const l = Object.values(d.v), p = l.filter(x => x > 0).length, c = l.length - p, n = Math.round(5 * p / (l.length || 1)), carres = l.length ? '🟩'.repeat(p && c ? Math.min(4, Math.max(1, n)) : n) + '🟥'.repeat(p && c ? 5 - Math.min(4, Math.max(1, n)) : 5 - n) + '  ' + p + ' pour, ' + c + ' contre' : '-# Aucun vote pour l’instant, donne le premier.';
  const st = { r: ['✅ **Idée retenue**', VERT], n: ['❌ **Idée non retenue**', ROUGE] }[d.statut];
  return { flags: V2, allowed_mentions: muet, components: [boite(st ? st[1] : OR, txt('## ' + d.titre + (d.texte ? '\n' + d.texte : '') + '\n-# Proposée par <@' + d.auteur + '>'), txt((st ? st[0] + '\n' : '') + carres),
    rang(bouton('t:v:1', String(p), '👍', 3, !!st), bouton('t:v:-1', String(c), '👎', 2, !!st), bouton('t:gerer', '', '⚙️')))] };
}

/* Lien d'une vidéo : sites connus seulement, adresse reconstruite sans les codes de suivi. Renvoie [adresse d'origine, adresses à essayer pour l'aperçu]. */
export async function video(s) {
  s = String(s || '').trim(); let u; try { u = new URL((s.match(/https?:\/\/\S+/i) || [/\s/.test(s) ? '' : 'https://' + s])[0]); } catch { return null; }
  if (u.username || u.password || u.port) return null; const h = () => u.hostname.toLowerCase().replace(/^(www|m|mobile)\./, ''); let m;
  if (h() === 'vm.tiktok.com' || h() === 'vt.tiktok.com' || (h() === 'tiktok.com' && /^\/t\/\w+/.test(u.pathname))) { /* lien court : TikTok donne l'adresse complète */
    m = u.pathname.match(/^\/(?:t\/)?\w{4,20}/); if (!m) return null; const court = 'https://' + u.hostname.toLowerCase() + m[0] + '/';
    try { const r = await fetch(court, { redirect: 'manual', signal: AbortSignal.timeout(1200) }), v = new URL(r.headers.get('location') || '', court); if (/(^|\.)tiktok\.com$/.test(v.hostname) && /^\/@[\w.-]*\/(video|photo)\/\d+/.test(v.pathname)) u = v; else return [court, [court]]; } catch { return [court, [court]]; } }
  const p = u.pathname, d = (o, ...x) => [o, [...x, o]];
  if (h() === 'tiktok.com') return (m = p.match(/^\/@[\w.-]*\/(?:video|photo)\/\d{5,25}/)) && d('https://www.tiktok.com' + m[0], 'https://www.tnktok.com' + m[0]);
  if (h() === 'instagram.com') return (m = p.match(/^\/(?:(?!share\/)[\w.]+\/)?(reels?|p|tv)\/([\w-]{5,40})/)) ? d('https://www.instagram.com/' + m[1].replace('reels', 'reel') + '/' + m[2] + '/', 'https://www.kkinstagram.com/' + m[1].replace('reels', 'reel') + '/' + m[2] + '/') : (m = p.match(/^\/share\/(?:[a-z]+\/)?[\w-]{5,40}/)) && d('https://www.instagram.com' + m[0] + '/');
  if (h() === 'x.com' || h() === 'twitter.com') return (m = p.match(/^\/\w{1,20}\/status\/\d{2,25}/)) && d('https://x.com' + m[0], 'https://fixupx.com' + m[0]);
  if (h() === 'youtube.com' || h() === 'youtu.be') { const id = h() === 'youtu.be' ? p.slice(1).split('/')[0] : p === '/watch' ? u.searchParams.get('v') : (p.match(/^\/(?:shorts|live)\/([\w-]+)/) || [])[1], t = u.searchParams.get('t'); return /^[\w-]{6,15}$/.test(id || '') ? d(p.startsWith('/shorts/') ? 'https://www.youtube.com/shorts/' + id : 'https://www.youtube.com/watch?v=' + id + (/^\w{1,9}$/.test(t || '') ? '&t=' + t : '')) : null; }
  if (h() === 'clips.twitch.tv') return (m = p.match(/^\/[\w-]{5,100}/)) && d('https://clips.twitch.tv' + m[0]); if (h() === 'twitch.tv') return (m = p.match(/^\/(?:\w{2,30}\/clip\/[\w-]{5,100}|videos\/\d+)/)) && d('https://www.twitch.tv' + m[0]);
  if (h() === 'fb.watch') return (m = p.match(/^\/[\w-]{5,40}/)) && d('https://fb.watch' + m[0] + '/'); if (h() === 'facebook.com') return p === '/watch' || p === '/watch/' ? (/^\d+$/.test(u.searchParams.get('v') || '') ? d('https://www.facebook.com/watch/?v=' + u.searchParams.get('v')) : null) : (m = p.match(/^\/(?:reel\/\d+|share\/[rv]\/\w{5,40}|[\w.]+\/videos\/\d+)/)) && d('https://www.facebook.com' + m[0] + '/');
  return null;
}
const COEURS = { r: '😂', f: '🔥', c: '❤️' };
const texteVideo = (v, url) => '<@' + v.auteur + '>' + (v.texte ? ' : « ' + v.texte + ' »' : ' partage une vidéo') + '\n[Voir la vidéo](' + url + ')';
const boutonsVideo = v => rang(...Object.entries(COEURS).map(([k, e]) => bouton('t:m:' + k, String(Object.values(v.v).filter(x => x === k).length), e)), lien('Ouvrir', v.url, '↗️'), bouton('t:m:x', '', '🗑️'));
const voix = n => '**' + n + ' vote' + (n > 1 ? 's' : '') + '**';
export const classement = (T, l) => prive(l.length ? '## 🏆 Le classement\n' + l.map((x, k) => (['🥇', '🥈', '🥉'][k] || '**' + (k + 1) + '.**') + ' <@' + x.auteur + '> : ' + voix(x.p) + ', [voir](' + salon(T, T.videos.salon) + '/' + x.id + ')' + (x.texte ? '\n-# ' + x.texte : '')).join('\n') + '\n\nLa perle de la semaine est sacrée dimanche à 20 h.' : '## 🏆 Le classement\nAucune vidéo n’a encore de vote cette semaine. À toi d’ouvrir le bal !', OR);
const perle = (T, x) => ({ flags: V2, allowed_mentions: { parse: [], users: [x.auteur] }, components: [boite(OR, txt('## 🏆 La perle de la semaine\n<@' + x.auteur + '> gagne avec ' + voix(x.p) + ' !' + (x.texte ? '\n' + cite(x.texte) : '')), rang(lien('Revoir la vidéo', salon(T, T.videos.salon) + '/' + x.id, '🎬')), txt('-# Prochaine perle dimanche à 20 h.'))] });

export function question(T, d) {
  const l = Object.values(d.v), q = QUESTIONS[d.n % QUESTIONS.length], barre = (k, c) => { const x = l.filter(y => y === k).length, r = x ? Math.max(1, Math.round(8 * x / l.length)) : 0; return c.repeat(r) + '⬛'.repeat(8 - r) + '  ' + x; };
  return { flags: V2, allowed_mentions: muet, components: [boite(FEU, image(T.url + '/img/comptoir.jpg', 'La question du comptoir. Deux réponses, un seul camp.'), txt('## Tu préfères…'), txt(q[0][0] + ' **' + q[0][2] + '**\n' + barre('a', '🟦')), txt(q[1][0] + ' **' + q[1][2] + '**\n' + barre('b', '🟧')),
    txt('-# ' + (l.length ? l.length + ' vote' + (l.length > 1 ? 's' : '') + '. Dis-nous pourquoi juste en dessous !' : 'Aucun vote pour l’instant, lance le débat !')), rang(bouton('t:c:a', q[0][1], q[0][0], 1), bouton('t:c:b', q[1][1], q[1][0], 1)))] };
}

/* ---- formulaires ---- */
const court = (custom_id, o) => ({ type: 4, custom_id, style: 1, ...o }), long = (custom_id, o) => ({ type: 4, custom_id, style: 2, ...o }), champ = (label, component, description) => ({ type: 18, label, ...(description ? { description } : {}), component });
const nombres = (a, b, f) => Array.from({ length: b - a + 1 }, (_, k) => ({ value: String(a + k), label: f(a + k) }));
export const formAnnonce = (T, k) => { const x = jeu(T, k); return { custom_id: 't:annonce:' + (x ? k : 'autre'), title: x ? 'Trouver des joueurs : ' + x.nom : 'Trouver des joueurs', components: [
  ...(x ? [] : [champ('Quel jeu ?', court('nom', { min_length: 2, max_length: 40 }))]), champ('Quand ?', court('heure', { min_length: 2, max_length: 40, placeholder: '21 h 30, maintenant, samedi 15 h…' })),
  champ('Combien de joueurs cherches-tu ?', { type: 3, custom_id: 'places', options: nombres(1, 9, n => n + (n > 1 ? ' joueurs' : ' joueur')) }, 'Sans te compter.'), champ('Un mot de plus ?', long('texte', { required: false, max_length: 200, placeholder: 'Mode de jeu, niveau, micro…' }))] }; };
export const formIdee = () => ({ custom_id: 't:idee:ok', title: 'Proposer une idée', components: [champ('Ton idée, en une phrase', court('titre', { min_length: 5, max_length: 90 })), champ('Les détails', long('texte', { required: false, max_length: 600 }))] });
export const formVideo = () => ({ custom_id: 't:video:ok', title: 'Partager une vidéo', components: [champ('Le lien', court('url', { min_length: 8, max_length: 500, placeholder: 'https://www.tiktok.com/…' }), 'TikTok, Instagram, YouTube, X, Twitch ou Facebook.'), champ('Un mot de plus ?', court('texte', { required: false, max_length: 150 }))] });
export const formEquipes = () => ({ custom_id: 't:equipes', title: 'Faire des équipes', components: [champ('Les joueurs', long('noms', { min_length: 3, max_length: 600, placeholder: 'Un nom par ligne, ou séparés par des virgules' })), champ('Combien d’équipes ?', { type: 3, custom_id: 'n', options: nombres(2, 6, n => n + ' équipes') })] });

/* ---- envois ---- */
const appel = async (url, methode, corps) => { const r = await fetch(url, { method: methode, ...(corps ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) } : {}) }); return r; };
const envoie = async (hook, corps) => { const r = await appel(hook + '?wait=true&with_components=true', 'POST', corps); if (!r.ok) throw new Error('envoi ' + r.status + ' ' + (await r.text()).slice(0, 300)); return (await r.json()).id; };
const corrige = (hook, id, corps) => appel(hook + '/messages/' + id + '?with_components=true', 'PATCH', { components: corps.components, allowed_mentions: muet });
const efface = (hook, id) => id && appel(hook + '/messages/' + id, 'DELETE');
/* Panneau remis en bas du salon : le nouveau d'abord, l'ancien ensuite. */
async function descend(env, T, nom) { const id = await envoie(T[nom].hook, panneau(T, nom)), { ancien } = await memoire(env)('panneau', { nom, id }), vieux = ancien || T[nom].panneau; if (vieux && vieux !== id) await efface(T[nom].hook, vieux); return id; }
/* L'aperçu vient d'un autre site : s'il n'apparaît pas, l'adresse suivante est essayée (la dernière est toujours celle d'origine). */
async function apercu(T, id, v, urls) { for (const url of urls.slice(1)) { await new Promise(f => setTimeout(f, T.pause || 7000)); const r = await fetch(T.videos.hook + '/messages/' + id); if (!r.ok || ((await r.json()).embeds || []).length) return; await appel(T.videos.hook + '/messages/' + id + '?with_components=true', 'PATCH', { content: texteVideo(v, url), allowed_mentions: muet }); } }
/* Jour et heure de Paris ; date du jour si le rendez-vous est arrivé, sinon rien. */
const paris = t => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t)).map(x => [x.type, x.value])); return { jour: p.weekday, h: +p.hour, date: p.year + '-' + p.month + '-' + p.day }; };
export const dimanche = t => { const p = paris(t); return p.jour === 'Sun' && p.h >= 20 ? p.date : null; };
export const comptoir = t => { const p = paris(t); return ['Mon', 'Wed', 'Sat'].includes(p.jour) && p.h >= 18 && p.h < 23 ? p.date : null; };
const PANNE = 'Le Tavernier a renversé une chope. Réessaie dans un instant.', FINI = 'Cette annonce est terminée.';

/* ---- réponses ---- */
export async function taverne(i, env, ctx) {
  const T = regle(env); if (!T || !env.ETAT) return rep(4, prive('La taverne est fermée pour l’instant.'));
  const M = memoire(env), u = qui(i).id, plus = p => ctx.waitUntil(p.catch(e => console.log(String(e.message || e)))), t = Date.now(); if (i.type === 2) return rep(4, menu(T));
  const [, quoi, arg, cible] = i.data.custom_id.split(':'), carte = i.message && i.message.id;
  try {
    if (i.type === 5) {
      const c = champs(i);
      if (quoi === 'equipes') {
        const noms = [...new Set(String(c.noms || '').split(/[\n,;]+/).map(s => net(s, 40, 1)).filter(Boolean))].slice(0, 30), n = +c.n || 2; if (noms.length < n) return rep(4, prive('Il faut au moins ' + n + ' joueurs pour ' + n + ' équipes.'));
        const eq = Array.from({ length: n }, () => []); melange(noms).forEach((x, k) => eq[k % n].push(x)); return rep(4, { flags: V2, allowed_mentions: muet, components: [boite(FEU, txt('## ⚔️ Les équipes'), ...eq.map((l, k) => txt('**Équipe ' + (k + 1) + '**\n' + l.join(', '))), txt('-# Tirées au sort pour <@' + u + '>'))] });
      }
      let v; if (quoi === 'video') { v = await video(c.url); if (!v) return rep(4, prive('Je ne reconnais pas ce lien. J’accepte les vidéos TikTok, Instagram, YouTube, X, Twitch et Facebook.\nPour le reste, colle ton lien directement dans <#' + T.videos.salon + '>.')); }
      const nom = { idee: 'idees', video: 'videos' }[quoi] || 'joueurs', f = await M('frein', { cle: nom + ':' + u, ms: v ? 2e4 : 12e4, t }); if (f.attendre) return rep(4, prive('Doucement, moussaillon ! Réessaie dans ' + f.attendre + ' secondes.'));
      if (quoi === 'idee') { const d = { titre: net(c.titre, 90, 1), texte: net(c.texte, 600, 10), auteur: u, v: {}, t }, id = await envoie(T.idees.hook, idee(d)); await M('garde', { cle: 'i:' + id, v: d }); }
      else if (v) { const d = { auteur: u, texte: net(c.texte, 150, 1), url: v[0], v: {}, t }, id = await envoie(T.videos.hook, { content: texteVideo(d, v[1][0]), allowed_mentions: muet, components: [boutonsVideo(d)] }); await M('garde', { cle: 'm:' + id, v: d }); plus(apercu(T, id, d, v[1])); }
      else { const x = jeu(T, arg), a = { k: x ? arg : 'autre', nom: net(c.nom, 40, 1), heure: net(c.heure, 40, 1), total: Math.min(9, Math.max(1, +c.places || 1)) + 1, texte: net(c.texte, 200, 3), auteur: u, j: [u], t }, id = await envoie(T.joueurs.hook, annonce(T, a)); await M('garde', { cle: 'a:' + id, v: a }); }
      plus(descend(env, T, nom)); return i.channel_id === T[nom].salon ? rep(6) : rep(4, prive('C’est en ligne : ' + salon(T, T[nom].salon), VERT));
    }
    if (quoi === 'jeu') return rep(9, formAnnonce(T, arg)); if (quoi === 'idee') return rep(9, formIdee());
    if (quoi === 'video' && T.videos) return rep(9, formVideo()); if (quoi === 'rang' && T.videos) return rep(4, classement(T, await M('classement', { n: 5 })));
    if (quoi === 'son' && T.musique && Object.hasOwn(SONS, arg)) return rep(cible ? 7 : 4, son(T, arg, cible ? +cible : null, i.channel_id === T.musique.salon));
    if (quoi === 'm' && T.videos) {
      const d = await M('lit', { cle: 'm:' + carte }); if (arg === 'x') { if (d ? d.auteur !== u && !chef(i) : !chef(i)) return rep(4, prive('Seuls l’équipe et la personne qui l’a partagée peuvent retirer cette vidéo.')); plus((async () => { await M('ote', { cle: 'm:' + carte }); await efface(T.videos.hook, carte); })()); return rep(6); }
      if (!d) return rep(4, prive('Le vote est terminé pour cette vidéo.')); if (!Object.hasOwn(COEURS, arg)) return rep(6); if (d.auteur === u) return rep(4, prive('On ne vote pas pour sa propre vidéo, moussaillon !'));
      const n = await M('vote', { cle: 'm:' + carte, u, s: arg }); return n ? rep(7, { components: [boutonsVideo(n)] }) : rep(4, prive('Le vote est terminé pour cette vidéo.'));
    }
    if (quoi === 'h') {
      if (arg === 'equipes') return rep(9, formEquipes()); const pub = (s, ...suite) => rep(4, { flags: V2, allowed_mentions: muet, components: [boite(FEU, txt(s + '\n-# Demandé par <@' + u + '>'), ...suite)] });
      if (arg === 'jeu') { const x = T.jeux[hasard(T.jeux.length)]; return pub('## 🎰 Ce sera ' + x.emoji + ' ' + x.nom + ' !', rang(bouton('t:h:jeu', 'Relancer', '🔁'), bouton('t:jeu:' + x.k, 'Chercher des joueurs', '👥', 1))); }
      if (arg === 'piece') return pub('## 🪙 ' + (hasard(2) ? 'Pile' : 'Face') + ' !', rang(bouton('t:h:piece', 'Relancer', '🔁')));
      if (arg === 'des') { const a = hasard(6) + 1, b = hasard(6) + 1; return pub('## 🎲 ' + a + ' et ' + b + ' : ' + (a + b) + (a === b ? ', un double !' : ''), rang(bouton('t:h:des', 'Relancer', '🔁'))); }
    }
    if (quoi === 'vient') {
      const a = await M('vient', { cle: 'a:' + carte, u }); if (!a) return rep(4, prive(FINI)); if (a.deja) return rep(4, prive('Tu fais déjà partie de l’équipage.')); if (a.plein) return rep(4, prive('L’équipage est déjà au complet.'));
      if (a.vientDeRemplir) plus((async () => { const x = jeu(T, a.k), v = x ? x.vocal : T.vocal; const id = await envoie(T.joueurs.hook, { flags: V2, allowed_mentions: { parse: [], users: a.j }, components: [txt('🏴‍☠️ Équipage au complet pour **' + (x ? x.nom : a.nom) + '** (' + a.heure + ') : ' + a.j.map(y => '<@' + y + '>').join(' ') + (v ? '\nRendez-vous dans <#' + v + '>.' : ''))] }); await M('complet', { cle: 'a:' + carte, id }); await descend(env, T, 'joueurs'); })());
      return rep(7, annonce(T, a));
    }
    if (quoi === 'part') { const a = await M('part', { cle: 'a:' + carte, u }); if (!a) return rep(4, prive(FINI)); if (a.absent) return rep(4, prive('Tu n’es pas dans cet équipage.')); if (a.ancienRappel) plus(efface(T.joueurs.hook, a.ancienRappel)); if (!a.j.length) { plus((async () => { await M('ote', { cle: 'a:' + carte }); await efface(T.joueurs.hook, carte); })()); return rep(6); } return rep(7, annonce(T, a)); }
    if (quoi === 'clore') { const a = await M('lit', { cle: 'a:' + carte }); if (a && a.auteur !== u && !chef(i)) return rep(4, prive('Seul <@' + a.auteur + '> peut clore cette annonce.')); plus((async () => { await M('ote', { cle: 'a:' + carte }); await efface(T.joueurs.hook, carte); if (a && a.rappel) await efface(T.joueurs.hook, a.rappel); })()); return rep(6); }
    if (quoi === 'v') { const d = await M('vote', { cle: 'i:' + carte, u, s: arg === '1' ? 1 : -1 }); return d ? rep(7, idee(d)) : rep(4, prive('Cette idée n’est plus au vote.')); }
    if (quoi === 'c' && (arg === 'a' || arg === 'b')) { const d = await M('vote', { cle: 'c:' + carte, u, s: arg, fixe: true }); return d ? rep(7, question(T, d)) : rep(4, prive('Cette question est terminée, la prochaine arrive bientôt.')); }
    if (quoi === 'gerer') { const d = await M('lit', { cle: 'i:' + carte }); if (!d) return rep(4, prive('Cette idée n’est plus au vote.')); const c = chef(i); if (!c && d.auteur !== u) return rep(4, prive('Réservé à l’équipe et à l’auteur de l’idée.')); return rep(4, prive('**' + d.titre + '**\nQue faire de cette idée ?', OR, rang(...(c ? [bouton('t:s:r:' + carte, 'Retenir', '✅', 3), bouton('t:s:n:' + carte, 'Refuser', '❌'), bouton('t:s:v:' + carte, 'Remettre au vote', '🗳️')] : []), bouton('t:s:x:' + carte, 'Supprimer', '🗑️', 4)))); }
    if (quoi === 's') {
      const d = await M('lit', { cle: 'i:' + cible }), c = chef(i); if (!d) return rep(7, prive('Cette idée n’existe plus.')); if (!c && !(arg === 'x' && d.auteur === u)) return rep(7, prive('Réservé à l’équipe.'));
      if (arg === 'x') { await M('ote', { cle: 'i:' + cible }); plus(efface(T.idees.hook, cible)); return rep(7, prive('Idée supprimée.', ROUGE)); }
      const n = await M('statut', { cle: 'i:' + cible, statut: arg === 'v' ? null : arg }); plus(corrige(T.idees.hook, cible, idee(n))); return rep(7, prive(arg === 'v' ? 'L’idée est de nouveau au vote.' : arg === 'r' ? 'L’idée est retenue.' : 'L’idée est refusée.', VERT));
    }
  } catch (e) { console.log(String(e.message || e)); return rep(4, prive(PANNE, ROUGE)); }
  return rep(4, prive('Ce bouton n’existe plus.'));
}

/* Toutes les 15 minutes : annonces de plus de 24 h retirées, panneaux effacés par erreur remis, perle de la semaine le dimanche soir, question du comptoir à 18 h. */
export async function entretien(env, quand) {
  const T = regle(env); if (!T || !env.ETAT) return 'taverne absente'; const t = +quand || Date.now(), M = memoire(env), l = await M('perimes', { t }), dit = [];
  for (const a of l) { await efface(T.joueurs.hook, a.id); await efface(T.joueurs.hook, a.rappel); } if (l.length) dit.push(l.length + ' annonce(s) retirée(s)');
  for (const nom of Object.keys(PANNEAUX).filter(x => T[x])) { const id = await M('lit', { cle: 'p:' + nom }) || T[nom].panneau, r = id ? await fetch(T[nom].hook + '/messages/' + id) : { status: 404 }; if (r.status === 404) { await descend(env, T, nom); dit.push('panneau ' + nom + ' remis'); } }
  const jour = T.comptoir && comptoir(t), q = jour && await M('question', { jour });
  if (q) { const id = await envoie(T.comptoir.hook, question(T, { n: q.n, v: {} })); await M('posee', { jour, id, n: q.n, t }); if (q.ancien) await efface(T.comptoir.hook, q.ancien); dit.push('question du comptoir posée'); }
  const semaine = T.videos && dimanche(t), course = semaine && await M('classement', { n: 10, semaine });
  if (course) { let x = null; for (const c of course) { if ((await fetch(T.videos.hook + '/messages/' + c.id)).status !== 404) { x = c; break; } await M('ote', { cle: 'm:' + c.id }); } /* vidéo effacée à la main : la suivante gagne */
    if (x) { await envoie(T.videos.hook, perle(T, x)); dit.push('perle de la semaine sacrée'); } await M('sacre', { semaine, t: x ? t : 0 }); if (x) await descend(env, T, 'videos'); }
  return dit.join(', ') || 'taverne en ordre';
}
