/* Suivi des FPS par jeu, réglages annulés, test du Boost, notifications.   node tests/suivi.test.js */
'use strict';
const fs = require('fs'), path = require('path'), TR = require('../src/shared/trend'), C = require('../src/shared/catalog'), { createEngine } = require('../src/shared/engine');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ÉCHEC suivi : ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (' + JSON.stringify(a) + ' au lieu de ' + JSON.stringify(b) + ')');
const DAY = 864e5, NOW = Date.now(), R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
function backend(admin, init) {
  const reg = {}, data = Object.assign({}, init), log = [];
  let plan = C.POWER.balanced;
  return { reg, log, data, admin, store: { get: k => (data[k] === undefined ? null : JSON.parse(JSON.stringify(data[k]))), set: (k, v) => { if (v === null) delete data[k]; else data[k] = JSON.parse(JSON.stringify(v)); } }, isAdmin() { return this.admin; },
    async regGet(k, n) { return reg[k + '|' + n] || null; }, async regSet(k, n, type, d) { reg[k + '|' + n] = { type, data: d }; }, async regDel(k, n) { delete reg[k + '|' + n]; },
    async run(f, a) { if (f === 'powercfg.exe') { if (a[0] === '/getactivescheme') return { code: 0, out: 'GUID : ' + plan + ' (x)' }; if (a[0] === '/setactive') plan = a[1]; if (a[0] === '-duplicatescheme') return { code: 1, out: '' }; return { code: 0, out: '' }; } return { code: f === 'sc.exe' ? 1060 : 0, out: '' }; },
    async ps(n) { log.push(n); return n === 'winUpdAt' ? { ok: true, d: '2026-12-21' } : n === 'dnsGet' ? [] : n === 'nicGet' ? { list: [] } : null; }, console() {}, async open() {}, setPlan: p => { plan = p; } };
}
const V = 'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion|', win = (b, u) => { b.reg[V + 'CurrentBuildNumber'] = { data: '26100' }; b.reg[V + 'UBR'] = { data: u }; };
/* Parties : F = FPS, L = 1% low, une par jour, la dernière hier. */
const parties = (F, o = {}) => F.map((f, i) => Object.assign({ at: NOW - (F.length - i) * DAY, g: 'Jeu', x: 'jeu.exe', f, l: Math.round(f * (o.lr || 0.5)), s: 5, d: 20 * 6e4, vd: 'gpu' }, typeof o.each === 'function' ? o.each(i) : o.each));
const rapport = (at, fps, low1, o = {}) => ({ v: 2, at, dur: o.dur || 20 * 6e4, game: o.game || 'Jeu', exe: 'C:\\j\\jeu.exe', fps: { fps, low1, long: 5 }, pc: o.pc, cap: o.cap, verdicts: [{ id: o.vd || 'gpu', t: 'La carte graphique limite' }] });

(async () => {
  // ---------- suivi : baisse durable
  { const d = TR.drop(parties([200, 202, 198, 201, 199, 203, 172, 174, 171, 173])); ok(d && d.k === 'avg' && d.n === 4 && d.pct >= 13 && d.pct <= 15 && d.since === NOW - 4 * DAY, 'baisse nette repérée, datée du bon jour ' + JSON.stringify(d && [d.k, d.n, d.pct])); }
  ok(!TR.drop(parties([200, 202, 198, 201, 172, 203, 201, 199, 200, 202])), 'une seule mauvaise partie : rien');
  ok(!TR.drop(parties([200, 202, 198, 201, 199, 172, 171])), 'deux parties seulement depuis la baisse : on attend');
  ok(!TR.drop(parties([200, 160, 210, 150, 190, 155, 205, 162, 198, 158])), 'jeu irrégulier depuis toujours : rien');
  ok(!TR.drop(parties([172, 174, 171, 173, 200, 202, 198, 201])), 'des images en plus : jamais une alerte');
  ok(!TR.drop(parties([200, 202, 198, 201, 199, 192, 194, 191, 193])), 'baisse de 4 % : rien');
  ok(!TR.drop(parties([200, 202, 198, 201, 144, 144, 144, 144], { each: i => (i > 3 ? { c: 144 } : {}) })), 'images plafonnées depuis (limite choisie) : pas une baisse');
  ok(!TR.drop(parties([200, 202, 198, 201, 120, 118, 121, 119], { each: i => (i > 3 ? { vd: 'bat' } : {}) })), 'parties sur batterie écartées');
  ok(!TR.drop(parties([200, 202, 198, 201, 120, 118, 121, 119], { each: i => (i > 3 ? { d: 3 * 6e4 } : {}) })), 'parties de moins de 5 minutes écartées');
  { const d = TR.drop(parties([200, 202, 198, 201, 199, 200, 198, 201], { each: i => ({ l: i < 4 ? 120 : 80 }) })); ok(d && d.k === 'low' && d.pct === 33, 'moyenne stable mais pires moments en baisse : signalé ' + JSON.stringify(d && [d.k, d.pct])); }
  ok(!TR.drop(parties([200, 202, 198, 201, 199].concat(Array(12).fill(172)))), 'nouvelle habitude depuis plus de 8 parties : le message disparaît');
  ok(!TR.drop([]) && !TR.drop(null) && !TR.drop(parties([200, 100, 100])), 'trop peu de parties');
  { // au hasard, bruit de ± 5 % sans vraie baisse : presque jamais d'alerte ; vraie baisse de 15 % : presque toujours
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, bruit = (n, m) => Array.from({ length: n }, () => Math.round(m * (0.95 + rnd() * 0.1))); let faux = 0, vus = 0;
    for (let i = 0; i < 2000; i++) { if (TR.drop(parties(bruit(14, 180)))) faux++; if (TR.drop(parties(bruit(8, 180).concat(bruit(5, 153))))) vus++; }
    ok(faux < 10 && vus > 1950, 'fausses alertes ' + faux + ' / 2000, vraies baisses vues ' + vus + ' / 2000'); }

  // ---------- suivi : ce qui a changé
  { const a = { at: 100, x: 'jeu.exe', gn: 'NVIDIA GeForce RTX 4070', gv: '1', win: '26100.1' }, b = { at: 200, x: 'jeu.exe', gn: 'NVIDIA GeForce RTX 4070', gv: '2', win: '26100.2' }, tw = id => !!C.byId(id), t = (h, x, y) => TR.changes(x || a, y || b, h, tw).map(c => c.t);
    eq(t([]), ['pilote NVIDIA', 'mise à jour de Windows'], 'pilote et Windows');
    eq(t([{ at: 150, id: 'hags', title: 'Planification GPU', what: '' }], { at: 100 }, { at: 200 }), ['« Planification GPU »'], 'anciennes parties sans pilote noté : pas de faux changement');
    eq(t([{ at: 150, id: 'tempClean', title: 'Nettoyage' }, { at: 151, id: 'boost', title: 'Boost' }, { at: 152, id: 'session', title: 'Rapport' }, { at: 153, id: 'exe:gpu:C:\\x\\autre.exe', title: 'GPU' }], { at: 100, x: 'jeu.exe' }, { at: 200, x: 'jeu.exe' }), [], 'nettoyage, Boost et réglages d’un autre jeu : pas des changements');
    eq(t([{ at: 160, id: 'preset', title: 'Profil', what: 'Compétitif' }, { at: 159, id: 'hags', title: 'a' }, { at: 158, id: 'widgets', title: 'b' }], { at: 100 }, { at: 200 }), ['profil Compétitif'], 'profil : une seule ligne');
    eq(t([], { at: 1, gn: 'NVIDIA A', gv: '1' }, { at: 2, gn: 'AMD Radeon B', gv: '9' }), ['carte graphique'], 'nouvelle carte graphique'); }
  { let L = []; for (let i = 0; i < 60; i++) L = TR.add(L, { at: i, g: 'A', f: 1 }); L = TR.add(L, { at: 99, g: 'b', f: 1 }); ok(L.length === 41 && L[0].g === 'b' && L[1].at === 59, '40 parties gardées par jeu, les plus récentes'); for (let k = 0; k < 20; k++) for (let i = 0; i < 40; i++) L = TR.add(L, { at: 1e3 + i, g: 'g' + k, f: 1 }); ok(L.length === 300 && JSON.stringify(L).length < 60000, '300 parties au plus en tout'); }

  // ---------- suivi : moteur
  { const b = backend(true, { sessions: [rapport(NOW - DAY, 200, 100), rapport(NOW - 2 * DAY, 201, 99), { v: 1, at: 5, dur: 1e6, game: 'Vieux', verdicts: [{ id: 'gpu' }] }], gamesCache: [{ exe: 'C:\\j\\jeu.exe', name: 'Jeu', store: 'Steam' }] }), e = createEngine(b);
    eq(e.trend().map(r => r.f), [200, 201], 'premiers points repris des rapports déjà gardés');
    let told = []; for (const [i, f] of [202, 199, 201, 171, 172, 170, 173].entries()) { const d = e.addSession(rapport(NOW + i * 1000, f, 90, { pc: { gn: 'NVIDIA X', gv: i < 3 ? '1' : '2', win: '26100.1' } })); if (d) told.push(i); }
    eq(told, [5], 'baisse dite une seule fois, dès la troisième partie'); ok(b.data.trend.length === 9 && b.data.trend[0].gv === '2' && !JSON.stringify(b.data.trend).includes('C:\\'), 'points gardés sans chemin de fichier');
    ok(!e.addSession({ v: 2, at: 1, dur: 1e6, game: 'Jeu', fps: null, verdicts: [{ id: 'gpu', t: '' }] }) && b.data.trend.length === 9, 'partie sans FPS : rapport gardé, pas de point'); e.renameGame('C:\\j\\jeu.exe', 'Mon jeu'); ok(e.trend().every(r => r.g === 'Mon jeu'), 'jeu renommé : le suivi suit'); }

  // ---------- réglages annulés
  const def = (b, id) => { for (const o of C.byId(id).ops) { const k = o.k + '|' + o.n; if (o.def === undefined || o.def === null) delete b.reg[k]; else b.reg[k] = { type: o.t, data: o.def }; } };
  { const b = backend(true); win(b, 1000); const e = createEngine(b); eq(await e.drift(), [], 'installation neuve : rien'); ok(!b.log.includes('winUpdAt'), 'aucune lecture de date sans raison');
    const rs = await e.apply([{ id: 'hags', value: true }, { id: 'widgets', value: true }, { id: 'powerPlan', value: 1 }, { id: 'mouseAccel', value: true }]); ok(rs.every(r => r.ok), 'réglages posés ' + JSON.stringify(rs.filter(r => !r.ok))); eq(await e.drift(), [], 'tout est en place');
    await e.states(); const n = Object.keys(b.reg).length; b.regGet = async (k, x) => { if (!/CurrentVersion$/.test(k)) throw new Error('relu'); return b.reg[k + '|' + x] || null; }; eq(await e.drift(), [], 'ouverture de l’app : la lecture qui vient d’être faite suffit'); void n; }
  { const b = backend(true); win(b, 1000); const e = createEngine(b); await e.apply([{ id: 'hags', value: true }, { id: 'widgets', value: true }, { id: 'powerPlan', value: 1 }, { id: 'mouseAccel', value: true }, { id: 'dns', value: 1 }]); await e.drift(); ok(!('dns' in b.data.wanted), 'DNS jamais suivi (dépend du réseau)');
    const e2 = createEngine(b); def(b, 'hags'); let d = await e2.drift(); eq(d.map(x => [x.id, x.v, !!x.win]), [['hags', true, false]], 'changé dehors, même Windows'); ok(!b.log.includes('winUpdAt'), 'même Windows : pas de lecture de date');
    win(b, 1500); b.setPlan(C.POWER.balanced); const e3 = createEngine(b); d = await e3.drift(); eq(d.map(x => x.id).sort(), ['hags', 'powerPlan'], 'après une mise à jour'); eq(d.find(x => x.id === 'powerPlan').v, 1, 'choix retenu, pas seulement oui / non'); ok(d.every(x => x.win && x.d === '2026-12-21'), 'date de la mise à jour');
    await createEngine(b).drift(); eq(b.log.filter(x => x === 'winUpdAt').length, 1, 'date lue une seule fois par version de Windows');
    await e3.apply(d.map(x => ({ id: x.id, value: x.v }))); eq(await e3.drift(), [], 'remis : le message disparaît'); def(b, 'widgets'); const e4 = createEngine(b); eq((await e4.drift()).map(x => x.id), ['widgets'], 'autre réglage annulé ensuite'); e4.driftKeep(['widgets']); eq(await createEngine(b).drift(), [], '« Garder ainsi » : plus signalé');
    await e4.apply([{ id: 'mouseAccel', value: false }]); eq(await createEngine(b).drift(), [], 'annulé dans ZeroLag : normal'); }
  { const b = backend(true); win(b, 1); const e = createEngine(b); await e.apply([{ id: 'hags', value: true }]); def(b, 'hags'); eq(await createEngine(b).drift(), [], 'jamais vu en place : refusé par Windows, pas annulé'); }
  { const b = backend(true); win(b, 1); const e = createEngine(b); await e.apply([{ id: 'hags', value: true }]); await e.drift(); def(b, 'hags'); b.data.boostState = { at: 1 }; ok((await createEngine(b).drift()) === null, 'pendant un Boost : rien n’est jugé'); }
  { const b = backend(true); win(b, 1); await createEngine(b).apply([{ id: 'hags', value: true }, { id: 'widgets', value: true }]); delete b.data.wanted; def(b, 'widgets'); eq(await createEngine(b).drift(), [], 'première fois après la mise à jour de ZeroLag : rien d’ancien n’est réclamé'); eq(Object.keys(b.data.wanted), ['hags'], 'seuls les réglages encore en place sont suivis'); def(b, 'hags'); eq((await createEngine(b).drift()).map(x => x.id), ['hags'], 'puis suivi normal'); }
  { const b = backend(true); win(b, 1); const e = createEngine(b); await e.snapshot(); await e.apply([{ id: 'hags', value: true }]); await e.drift(); await e.restoreOriginal(); eq(await createEngine(b).drift(), [], 'PC d’origine restauré : rien à remettre'); await e.apply([{ id: 'hags', value: true }]); await e.drift(); await e.windowsDefaults(); eq(await createEngine(b).drift(), [], 'valeurs de Windows remises : rien à remettre'); }
  { const b = backend(true); b.data.wanted = { nexistepas: { v: true, ok: 1 }, hags: { v: true, ok: 1, w: '' } }; const get = b.regGet; b.regGet = async (k, n) => { if (/Graphics/i.test(k)) throw new Error('refusé'); return get(k, n); }; const d = await createEngine(b).drift(); eq(d, [], 'réglage illisible ou retiré : rien'); ok(!('nexistepas' in b.data.wanted), 'réglage disparu de ZeroLag oublié'); }

  // ---------- test du Boost : calcul
  { const p = (f, l, s, o) => Object.assign({ f, l, s, d: 20 * 6e4, vd: 'cpu' }, o), r = (a, b) => TR.result(a, b);
    { const x = r(p(187, 71, 5), p(196, 96, 2)); ok(x.id === 'gain' && x.main === 'low' && x.pct === 35, 'gain dans les pires moments ' + JSON.stringify(x)); } { const x = r(p(100, 60, 0), p(109, 62, 0)); ok(x.id === 'gain' && x.main === 'avg' && x.pct === 9, 'gain en moyenne'); }
    ok(r(p(187, 71, 5), p(189, 74, 5)).id === 'none' && r(p(187, 71, 5), p(189, 74, 5)).pct === 0, 'écart faible : aucun gain annoncé'); ok(r(p(187, 71, 5), p(170, 60, 5)).id === 'loss', 'moins fluide'); ok(r(p(187, 71, 5), p(170, 90, 5)).id === 'none', 'résultats contraires : rien d’affirmé');
    ok(r(p(144, 120, 0, { c: 144 }), p(144, 121, 0, { c: 144 })).id === 'cap' && r(p(144, 90, 0, { c: 144 }), p(144, 120, 0, { c: 144 })).id === 'gain', 'images plafonnées : dit, sauf vrai gain dans les pires moments'); ok(/batterie/.test(r(p(100, 60, 0, { vd: 'bat' }), p(150, 90, 0)).d), 'batterie d’un seul côté : prévenu');
    ok(r(p(100, 60, 1), p(100, 60, 3)).ratio === 1 && r(p(100, 60, 20), p(100, 60, 5)).ratio === 4 && r(p(100, 60, 5), p(100, 60, 20)).ratio === -4 && r(p(100, 60, 9), p(100, 60, 0)).ratio === 99, 'saccades : rapport, hasard écarté'); }

  // ---------- test du Boost : du début à la fin, avec le vrai enregistreur et la vraie surveillance
  { const b = backend(true, { gamesCache: [{ exe: 'C:\\j\\jeu.exe', name: 'Jeu' }, { exe: 'C:\\a\\autre.exe', name: 'Autre' }], settings: { autoBoost: true } }), e = createEngine(b); let bs = null, out = ''; e.boostState = () => bs; let boosts = 0; e.boost = async on => { bs = on ? { at: ++boosts } : null; return { ok: true }; };
    const W = require('../src/main/watcher').create({ engine: e, run: async () => ({ code: 0, out }), notify() {}, onChange() {}, minRunMs: 0 });
    const RealNow = Date.now; let skew = 0; Date.now = () => RealNow() + skew; const reps = [], said = []; let fpsNow = [100, 60];
    const S = require('../src/main/session').create({ engine: e, ps: async () => null, gameKey: () => ((W.current() || W.playing()) || {}).key || '', gameName: () => ((W.current() || W.playing()) || {}).name || '', gameExe: () => ((W.current() || W.playing()) || {}).exe, pcSig: async () => ({ gn: 'NVIDIA X', gv: '9', win: '1.2' }),
      fpsStart: exe => ({ h: { exe, alive: () => true, sample: () => fpsNow[0], long: () => 0, live: () => null, stop: () => ({ fps: fpsNow[0], low1: fpsNow[1], med: 10, frames: 9, long: 3, pause: 0 }) } }), gap: 45000, onReport: r => reps.push(r),
      onTest: (r, o) => { if (!r) { said.push('vu:' + o.boost); return false; } const x = e.boostTestAdd(r, o.boost, o.key); if (!x) return false; said.push(x.s); return true; } });
    const joue = async (exe, min) => { out = '"' + exe + '","9"'; for (let i = 0; i <= min * 6 + 1; i++) { await W._tick(); S._tick(); skew += 10000; } out = ''; for (let i = 0; i < 6; i++) { await W._tick(); S._tick(); skew += 10000; } };
    ok(e.boostTestStart('C:\\j\\jeu.exe').step === 'off' && !e.boostTestStart('C:\\pas\\la.exe'), 'test commencé, jeu inconnu refusé'); e.boostTestStart('C:\\j\\jeu.exe');
    await joue('jeu.exe', 4); eq(said, ['vu:false', 'short'], 'partie de 4 minutes : à refaire'); ok(boosts === 0, 'première partie : le Boost automatique attend');
    await joue('autre.exe', 12); ok(boosts === 1 && e.boostTest().step === 'off', 'un autre jeu garde son Boost automatique et ne compte pas'); said.length = 0;
    await joue('jeu.exe', 12); eq(said, ['vu:false', 'next'], 'partie sans Boost mesurée'); ok(e.boostTest().step === 'on' && e.boostTest().off.f === 100 && boosts === 1, 'résultat gardé'); ok(!reps.length && !e.sessions().length, 'rapports désactivés : la partie du test ne s’y ajoute pas');
    b.data.settings.autoBoost = false; fpsNow = [112, 80]; said.length = 0; await joue('autre.exe', 12); ok(boosts === 1, 'Boost automatique coupé : les autres jeux restent sans Boost'); await joue('jeu.exe', 12); eq(said, ['vu:true', 'done'], 'partie avec Boost mesurée'); ok(boosts === 2 && bs === null, 'Boost activé pour le jeu testé seulement, puis arrêté');
    const T = e.boostTest(), r = TR.result(T.off, T.on); ok(T.step === 'done' && r.id === 'gain' && r.pct === 33, 'résultat ' + JSON.stringify([T.step, r.id, r.pct])); said.length = 0; await joue('jeu.exe', 12); ok(!said.length && !S._sess(), 'test fini : plus rien n’est mesuré');
    e.boostTestStart('C:\\j\\jeu.exe'); skew += 8 * DAY; ok(e.boostTest() === null, 'test oublié depuis plus de 7 jours : abandonné'); Date.now = RealNow; }

  // ---------- notifications : jamais deux messages qui s'écrasent
  { let t = 0, timers = [], shown = []; const step = to => { for (;;) { const n = timers.filter(x => !x.off && x.at <= to).sort((a, b) => a.at - b.at)[0]; if (!n) break; n.off = 1; t = n.at; n.f(); } t = to; }, realC = global.clearTimeout; global.clearTimeout = x => { if (x && x.f) x.off = 1; else realC(x); };
    const N = require('../src/main/notes').create({ now: () => t, later: (f, ms) => { const x = { f, at: t + ms }; timers.push(x); return x; }, open: n => { shown.push([n.title, t]); return { close: () => shown.push(['x', t]) }; }, fallback() {} });
    N.notify('A', 'a'); N.notify('A', 'a'); step(1000); N.notify('B', 'b', 'warn'); step(3900); eq(shown, [['A', 0]], 'le premier reste affiché, le doublon est ignoré'); step(4100); eq(shown.map(x => x[0]), ['A', 'x', 'B'], 'le suivant arrive après 4 secondes'); ok(shown[2][1] === 4000, 'au bon moment ' + shown[2][1]); step(60000); eq(shown.length, 4, 'fermé à la fin');
    shown = []; N.notify('1', ''); for (const k of ['2', '3', '4', '5']) N.notify(k, '', k === '2' ? 'warn' : ''); step(200000); eq(shown.map(x => x[0]).filter(x => x !== 'x'), ['1', '2', '4', '5'], 'trop de messages : les alertes et les plus récents d’abord'); N.notify('6', ''); N.notify('7', ''); N.clear(); step(300000); ok(!shown.some(x => x[0] === '7'), 'fermeture de l’app : rien ne reste en attente');
    // Notification avec réponse : 20 s à l'écran, au moins 12 s si une autre attend, un seul choix pris en compte
    { const M = require('../src/main/notes'), got = []; let last = null; shown = []; const Q = M.create({ now: () => t, later: (f, ms) => { const x = { f, at: t + ms }; timers.push(x); return x; }, open: n => { last = n; shown.push([n.title, t]); return { close: () => shown.push(['x', t]) }; }, fallback() {} }), acts = { ok: 'Ajouter', no: 'Ignorer', on: k => got.push(k) };
      const a = t; Q.notify('Q1', '', '', acts); step(a + 19000); eq(shown.length, 1, 'encore affichée après 19 s'); const q1 = last; q1.pick('ok'); eq([got, shown.map(x => x[0])], [['ok'], ['Q1', 'x']], 'choix pris, fenêtre fermée'); q1.pick('no'); eq(got, ['ok'], 'deuxième clic sans effet');
      const b = t; Q.notify('Q2', '', '', acts); step(b + 1000); Q.notify('Suivante', 'b'); step(b + 11900); ok(shown[shown.length - 1][0] === 'Q2', 'une autre attend : la question garde 12 s'); step(b + 12100); ok(shown[shown.length - 1][0] === 'Suivante', 'puis la suivante'); step(b + 90000); eq(got, ['ok'], 'sans réponse : aucun choix fait à la place de l’utilisateur');
      { const c = t; shown = []; Q.notify('Q4', '', '', acts); step(c + 18000); last.hold(true); step(c + 40000); eq(shown.length, 1, 'souris dessus : décompte en pause'); Q.notify('Derrière', ''); step(c + 50000); eq(shown.length, 1, 'même si une autre attend'); last.hold(false); step(c + 54900); eq(shown.length, 1, 'souris partie : encore 5 s'); step(c + 55100); eq(shown.map(x => x[0]), ['Q4', 'x', 'Derrière'], 'puis la suivante'); step(t + 60000);
        const d = t; shown = []; Q.notify('Q5', '', '', acts); step(d + 2000); last.hold(true); step(d + 9000); last.hold(false); step(d + 27000); eq(shown.length, 1, 'les 18 s restantes sont gardées'); step(d + 28500); eq(shown.length, 2, 'puis fermée'); const g = t; Q.notify('Q6', '', '', acts); step(g + 1000); last.hold(true); step(g + 62000); eq(shown[shown.length - 1][0], 'x', 'souris oubliée dessus : fermée après une minute'); eq(got, ['ok'], 'toujours aucun choix à sa place'); }
      Q.notify('Z', ''); Q.notify('Q3', '', '', acts); for (const k of ['m1', 'm2', 'm3', 'm4']) Q.notify(k, ''); shown = []; step(t + 200000); ok(shown.some(x => x[0] === 'Q3'), 'question gardée même si beaucoup de messages attendent'); }
    global.clearTimeout = realC; const L = require('../src/main/notes').life; ok(L('Cache DNS vidé', '') === 5500 && L('x'.repeat(40), 'y'.repeat(140), 'warn') === 11000, 'durée selon la longueur'); }
  { const notes = []; let bs = { at: 1 }; const w = require('../src/main/watcher').create({ engine: { settings: () => ({ autoBoost: true }), cachedGames: () => [{ name: 'Jeu', exe: 'C:\\j\\jeu.exe' }], boostState: () => bs, boost: async () => { bs = null; return { ok: true }; }, monitor: async () => ({ apps: [{ name: 'Alpha', cpu: 20 }, { name: 'Beta', cpu: 15 }, { name: 'jeu', cpu: 60 }] }) }, run: async () => ({ code: 0, out: '"jeu.exe","9"' }), notify: (t, x) => notes.push(t + ' | ' + x), onChange() {} });
    for (let i = 0; i < 12; i++) await w._tick(); ok(notes.length === 1 && /Alpha \(20 %\) et Beta \(15 %\) chargent/.test(notes[0]), 'plusieurs applications gourmandes : un seul message ' + notes.join('§')); }

  // ---------- divers
  { const P = require('../src/main/pcsig'), K = 'Class\\\\{4d36e968-e325-11ce-bfc1-08002be10318}\\\\', l = [['Microsoft Remote Display Adapter', '1'], ['AMD Radeon(TM) Graphics', '31.0'], ['NVIDIA GeForce RTX 4070', '32.0.15.6614']]; void K;
    const s = await P.read(async (k, n) => { const x = l[+k.slice(-4)]; return x ? { data: n === 'DriverDesc' ? x[0] : x[1] } : null; }, async () => '26100.4652'); eq(s, { gn: 'NVIDIA GeForce RTX 4070', gv: '32.0.15.6614', win: '26100.4652' }, 'carte dédiée retenue, écran virtuel ignoré'); eq(await P.read(async () => { throw new Error('x'); }, async () => { throw new Error('y'); }), {}, 'lecture impossible : rien, sans erreur'); }
  { const m = R('src/main/main.js'); ok(/clipboard\.write\(\[new ClipboardItem\(/.test(m) && !/clipboard\.write(Image|HTML|RTF|Bookmark|Buffer)|\bc\.write\(\{|clipboard\.write\(\{/.test(m), 'presse-papiers : écriture d’Electron 45, l’ancienne ne copie rien'); }
  { const m = R('src/main/main.js'), i = m.indexOf('copyImage:'), f = m.slice(i, i + 420); ok(/base64,\[A-Za-z0-9\+\/\]\+=\*\$/.test(f) && /12e6/.test(f), 'image copiée : contenu contrôlé avant le presse-papiers'); ok(!/hostname|userInfo|USERNAME|COMPUTERNAME/i.test(R('src/renderer/share-card.js')), 'image partagée : aucun nom de personne ni de PC');
    ok(/pcSig: \(\) => require\('\.\/pcsig'\)/.test(m) && /onTest: testStep/.test(m) && /drift: \(\) => engine\.drift\(\)/.test(m), 'fonctions branchées dans l’app'); }
  console.log('suivi : ' + pass + ' réussis' + (fail ? ', ' + fail + ' échecs' : '')); if (fail) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
