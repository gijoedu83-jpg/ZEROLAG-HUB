/* Le Tavernier : partie du bot qui anime un serveur Discord (recherche de joueurs, idées avec vote, coin du hasard).
 * Réglages du service : TAVERNE (secret, JSON : adresses d'envoi, salons, jeux, rôles) et ETAT (objet durable, mémoire exacte des votes et des équipes).
 * Un panneau n'est posé que si son salon est réglé (joueurs, idees, hasard). Sans TAVERNE, rien de tout cela n'est actif. */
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
  async fetch(req) { const q = await req.json(); return Response.json(await this[({ frein: 1, garde: 1, lit: 1, ote: 1, vote: 1, statut: 1, vient: 1, part: 1, complet: 1, panneau: 1, perimes: 1 })[q.op] ? q.op : 'rien'](q)); }
  rien() { return null; }
  async frein({ cle, ms, t }) { const d = await this.m.get('f:' + cle) || 0; if (t - d < ms) return { attendre: Math.ceil((ms - (t - d)) / 1000) }; await this.m.put('f:' + cle, t); return {}; }
  async garde({ cle, v }) { await this.m.put(cle, v); return v; }
  async lit({ cle }) { return await this.m.get(cle) || null; }
  async ote({ cle }) { const v = await this.m.get(cle) || null; await this.m.delete(cle); return v; }
  async vote({ cle, u, s }) { const v = await this.m.get(cle); if (!v || v.statut) return v || null; if (v.v[u] === s) delete v.v[u]; else v.v[u] = s; await this.m.put(cle, v); return v; }
  async statut({ cle, statut }) { const v = await this.m.get(cle); if (!v) return null; v.statut = statut; await this.m.put(cle, v); return v; }
  async vient({ cle, u }) { const v = await this.m.get(cle); if (!v) return null; if (v.j.includes(u)) return { ...v, deja: true }; if (v.j.length >= v.total) return { ...v, plein: true }; v.j.push(u); await this.m.put(cle, v); return { ...v, vientDeRemplir: v.j.length === v.total }; }
  async part({ cle, u }) { const v = await this.m.get(cle); if (!v) return null; if (!v.j.includes(u)) return { ...v, absent: true }; v.j = v.j.filter(x => x !== u); const rappel = v.rappel; delete v.rappel; await this.m.put(cle, v); return { ...v, ancienRappel: rappel }; }
  async complet({ cle, id }) { const v = await this.m.get(cle); if (!v) return null; v.rappel = id; await this.m.put(cle, v); return v; }
  async panneau({ nom, id }) { const a = await this.m.get('p:' + nom) || null; await this.m.put('p:' + nom, id); return { ancien: a }; }
  async perimes({ t }) { const l = []; for (const [k, v] of await this.m.list({ prefix: 'a:' })) if (t - v.t > JOUR) { l.push({ id: k.slice(2), rappel: v.rappel }); await this.m.delete(k); } for (const [k, v] of await this.m.list({ prefix: 'f:' })) if (t - v > JOUR) await this.m.delete(k); return l; }
}
const memoire = env => async (op, q) => (await env.ETAT.get(env.ETAT.idFromName('taverne')).fetch('https://etat/', { method: 'POST', body: JSON.stringify({ op, ...q }) })).json();
const regle = env => { try { return JSON.parse(env.TAVERNE); } catch { return null; } };

/* ---- messages ---- */
const jeu = (T, k) => T.jeux.find(x => x.k === k), salon = (T, id) => 'https://discord.com/channels/' + T.serveur + '/' + id;
const boutonsJeux = T => rang(...T.jeux.slice(0, 4).map(x => bouton('t:jeu:' + x.k, x.nom, x.emoji)), bouton('t:jeu:autre', 'Autre jeu', '🎮'));
const boutonsHasard = () => [rang(bouton('t:h:jeu', 'On joue à quoi ?', '🎰', 1), bouton('t:h:equipes', 'Faire des équipes', '⚔️')), rang(bouton('t:h:piece', 'Pile ou face', '🪙'), bouton('t:h:des', 'Lancer les dés', '🎲'))];
export const PANNEAUX = {
  joueurs: T => [image(T.url + '/img/joueurs.jpg', 'Qui joue ce soir ? Trouve ton équipage en deux clics.'), txt('Choisis ton jeu, dis l’heure et le nombre de joueurs : l’annonce prévient ceux qui y jouent.'), boutonsJeux(T), txt('-# Une annonce s’efface toute seule au bout de 24 h.')],
  idees: T => [image(T.url + '/img/idees.jpg', 'La boîte à idées. Propose, vote, on décide ensemble.'), txt('Une envie, un jeu, un salon qui manque ? Propose, tout le monde vote.'), rang(bouton('t:idee', 'Proposer une idée', '💡', 1))],
  hasard: T => [image(T.url + '/img/hasard.jpg', 'Le coin du hasard. Un jeu au hasard, des équipes, un défi.'), txt('Impossible de choisir ? Laisse faire le hasard.'), ...boutonsHasard(), txt('-# Tape **/taverne** dans n’importe quel salon pour retrouver tous ces boutons.')]
};
const panneau = (T, nom) => ({ flags: V2, allowed_mentions: muet, components: [boite(FEU, ...PANNEAUX[nom](T))] });
export const menu = T => ({ flags: V2 | PRIVE, allowed_mentions: muet, components: [boite(FEU, txt('## La taverne\nTout est à portée de main, d’où que tu sois.'), trait(), txt('**Trouver des joueurs**'), boutonsJeux(T), txt('**Laisser faire le hasard**'), ...boutonsHasard(), txt('**Donner ton avis**'), rang(bouton('t:idee', 'Proposer une idée', '💡'), lien('Voir les idées', salon(T, T.idees.salon), '🗳️'), lien('Voir les annonces', salon(T, T.joueurs.salon), '👥')))] });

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

/* ---- formulaires ---- */
const court = (custom_id, o) => ({ type: 4, custom_id, style: 1, ...o }), long = (custom_id, o) => ({ type: 4, custom_id, style: 2, ...o }), champ = (label, component, description) => ({ type: 18, label, ...(description ? { description } : {}), component });
const nombres = (a, b, f) => Array.from({ length: b - a + 1 }, (_, k) => ({ value: String(a + k), label: f(a + k) }));
export const formAnnonce = (T, k) => { const x = jeu(T, k); return { custom_id: 't:annonce:' + (x ? k : 'autre'), title: x ? 'Trouver des joueurs : ' + x.nom : 'Trouver des joueurs', components: [
  ...(x ? [] : [champ('Quel jeu ?', court('nom', { min_length: 2, max_length: 40 }))]), champ('Quand ?', court('heure', { min_length: 2, max_length: 40, placeholder: '21 h 30, maintenant, samedi 15 h…' })),
  champ('Combien de joueurs cherches-tu ?', { type: 3, custom_id: 'places', options: nombres(1, 9, n => n + (n > 1 ? ' joueurs' : ' joueur')) }, 'Sans te compter.'), champ('Un mot de plus ?', long('texte', { required: false, max_length: 200, placeholder: 'Mode de jeu, niveau, micro…' }))] }; };
export const formIdee = () => ({ custom_id: 't:idee:ok', title: 'Proposer une idée', components: [champ('Ton idée, en une phrase', court('titre', { min_length: 5, max_length: 90 })), champ('Les détails', long('texte', { required: false, max_length: 600 }))] });
export const formEquipes = () => ({ custom_id: 't:equipes', title: 'Faire des équipes', components: [champ('Les joueurs', long('noms', { min_length: 3, max_length: 600, placeholder: 'Un nom par ligne, ou séparés par des virgules' })), champ('Combien d’équipes ?', { type: 3, custom_id: 'n', options: nombres(2, 6, n => n + ' équipes') })] });

/* ---- envois ---- */
const appel = async (url, methode, corps) => { const r = await fetch(url, { method: methode, ...(corps ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) } : {}) }); return r; };
const envoie = async (hook, corps) => { const r = await appel(hook + '?wait=true&with_components=true', 'POST', corps); if (!r.ok) throw new Error('envoi ' + r.status + ' ' + (await r.text()).slice(0, 300)); return (await r.json()).id; };
const corrige = (hook, id, corps) => appel(hook + '/messages/' + id + '?with_components=true', 'PATCH', { components: corps.components, allowed_mentions: muet });
const efface = (hook, id) => id && appel(hook + '/messages/' + id, 'DELETE');
/* Panneau remis en bas du salon : le nouveau d'abord, l'ancien ensuite. */
async function descend(env, T, nom) { const id = await envoie(T[nom].hook, panneau(T, nom)), { ancien } = await memoire(env)('panneau', { nom, id }), vieux = ancien || T[nom].panneau; if (vieux && vieux !== id) await efface(T[nom].hook, vieux); return id; }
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
      const nom = quoi === 'idee' ? 'idees' : 'joueurs', f = await M('frein', { cle: nom + ':' + u, ms: 12e4, t }); if (f.attendre) return rep(4, prive('Doucement, moussaillon ! Réessaie dans ' + f.attendre + ' secondes.'));
      if (quoi === 'idee') { const d = { titre: net(c.titre, 90, 1), texte: net(c.texte, 600, 10), auteur: u, v: {}, t }, id = await envoie(T.idees.hook, idee(d)); await M('garde', { cle: 'i:' + id, v: d }); }
      else { const x = jeu(T, arg), a = { k: x ? arg : 'autre', nom: net(c.nom, 40, 1), heure: net(c.heure, 40, 1), total: Math.min(9, Math.max(1, +c.places || 1)) + 1, texte: net(c.texte, 200, 3), auteur: u, j: [u], t }, id = await envoie(T.joueurs.hook, annonce(T, a)); await M('garde', { cle: 'a:' + id, v: a }); }
      plus(descend(env, T, nom)); return i.channel_id === T[nom].salon ? rep(6) : rep(4, prive('C’est en ligne : ' + salon(T, T[nom].salon), VERT));
    }
    if (quoi === 'jeu') return rep(9, formAnnonce(T, arg)); if (quoi === 'idee') return rep(9, formIdee());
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
    if (quoi === 'gerer') { const d = await M('lit', { cle: 'i:' + carte }); if (!d) return rep(4, prive('Cette idée n’est plus au vote.')); const c = chef(i); if (!c && d.auteur !== u) return rep(4, prive('Réservé à l’équipe et à l’auteur de l’idée.')); return rep(4, prive('**' + d.titre + '**\nQue faire de cette idée ?', OR, rang(...(c ? [bouton('t:s:r:' + carte, 'Retenir', '✅', 3), bouton('t:s:n:' + carte, 'Refuser', '❌'), bouton('t:s:v:' + carte, 'Remettre au vote', '🗳️')] : []), bouton('t:s:x:' + carte, 'Supprimer', '🗑️', 4)))); }
    if (quoi === 's') {
      const d = await M('lit', { cle: 'i:' + cible }), c = chef(i); if (!d) return rep(7, prive('Cette idée n’existe plus.')); if (!c && !(arg === 'x' && d.auteur === u)) return rep(7, prive('Réservé à l’équipe.'));
      if (arg === 'x') { await M('ote', { cle: 'i:' + cible }); plus(efface(T.idees.hook, cible)); return rep(7, prive('Idée supprimée.', ROUGE)); }
      const n = await M('statut', { cle: 'i:' + cible, statut: arg === 'v' ? null : arg }); plus(corrige(T.idees.hook, cible, idee(n))); return rep(7, prive(arg === 'v' ? 'L’idée est de nouveau au vote.' : arg === 'r' ? 'L’idée est retenue.' : 'L’idée est refusée.', VERT));
    }
  } catch (e) { console.log(String(e.message || e)); return rep(4, prive(PANNE, ROUGE)); }
  return rep(4, prive('Ce bouton n’existe plus.'));
}

/* Toutes les 15 minutes : annonces de plus de 24 h retirées, panneaux effacés par erreur remis. */
export async function entretien(env) {
  const T = regle(env); if (!T || !env.ETAT) return 'taverne absente'; const M = memoire(env), l = await M('perimes', { t: Date.now() }), dit = [];
  for (const a of l) { await efface(T.joueurs.hook, a.id); await efface(T.joueurs.hook, a.rappel); } if (l.length) dit.push(l.length + ' annonce(s) retirée(s)');
  for (const nom of Object.keys(PANNEAUX).filter(x => T[x])) { const id = await M('lit', { cle: 'p:' + nom }) || T[nom].panneau, r = id ? await fetch(T[nom].hook + '/messages/' + id) : { status: 404 }; if (r.status === 404) { await descend(env, T, nom); dit.push('panneau ' + nom + ' remis'); } }
  return dit.join(', ') || 'taverne en ordre';
}
