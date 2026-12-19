/* Tests hors Windows : catalogue, moteur (registre simulé), analyse reg.exe, règles des scripts PowerShell.
 * Lancer : node tests/run.js   (code de sortie 1 au moindre échec) */
'use strict';
const psLog = []; let memFree = 8;
const C = require('../src/shared/catalog');
const { createEngine } = require('../src/shared/engine');
const reg = require('../src/main/reg');
const PS = require('../src/main/ps-scripts');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ÉCHEC : ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (obtenu ' + JSON.stringify(a) + ', attendu ' + JSON.stringify(b) + ')');

function fakeBackend(admin) {
  const R = {}, data = {};
  let plan = C.POWER.balanced;
  const svc = { DiagTrack: 2, MapsBroker: 2 };
  return {
    R, svc, getPlan: () => plan,
    store: { get: k => (data[k] === undefined ? null : JSON.parse(JSON.stringify(data[k]))), set: (k, v) => { if (v === null) delete data[k]; else data[k] = v; } },
    isAdmin: () => admin,
    async regGet(k, n) { return R[k + '|' + n] ? Object.assign({}, R[k + '|' + n]) : null; },
    async regSet(k, n, t, d) { R[k + '|' + n] = { type: t, data: d }; },
    async regDel(k, n) { delete R[k + '|' + n]; },
    async run(f, a) {
      if (f === 'powercfg.exe') {
        if (a[0] === '/getactivescheme') return { code: 0, out: 'GUID : ' + plan + ' (x)' };
        if (a[0] === '/list') return { code: 0, out: '' };
        if (a[0] === '-duplicatescheme') return { code: 0, out: 'GUID : 11111111-2222-3333-4444-555555555555 (Ultimate)' };
        if (a[0] === '/setactive') { plan = a[1]; return { code: 0, out: '' }; }
      }
      if (f === 'sc.exe') {
        if (!(a[1] in svc)) return { code: 1060, out: '' };
        if (a[0] === 'qc') return { code: 0, out: 'START_TYPE : ' + svc[a[1]] + '  X' };
        if (a[0] === 'config') svc[a[1]] = { disabled: 4, auto: 2, 'delayed-auto': 2, demand: 3 }[a[3]];
      }
      return { code: 0, out: '' };
    },
    async ps(name, p) { psLog.push([name, p]); if (name === 'dnsGet') return [{ idx: 1, static: '' }]; if (name === 'memFree') return { free: memFree, total: 16 }; if (name === 'setPriority') return { ok: true, prev: ['Normal'] }; return { ok: true }; },
    console() {}, async open() {}
  };
}

(async () => {
  console.log('Catalogue');
  const ids = new Set();
  for (const t of C.TWEAKS) {
    ok(!ids.has(t.id), 'id unique ' + t.id); ids.add(t.id);
    ok(C.TABS[0].subs.some(s => s.id === t.sub), 'sous-onglet connu pour ' + t.id);
    ok(t.title && t.desc && t.gain, 'titre/desc/gain ' + t.id);
    if (!t.handler && t.kind === 'toggle') for (const o of t.ops) ok(/^HK(CU|LM)\\/.test(o.k) && o.n && /^REG_/.test(o.t) && o.v !== undefined, 'op valide ' + t.id + ' ' + o.n);
    if (t.kind === 'choice') ok(t.options.length === t.gain.length, 'gains par option ' + t.id);
    if (t.ops && t.ops.some(o => /^HKLM/.test(o.k))) ok(t.admin, 'HKLM => admin ' + t.id);
  }
  for (const p of C.PRESETS) for (const id in p.values) ok(C.byId(id), 'profil ' + p.id + ' : ' + id + ' existe');
  for (const a of C.ACTIONS) { ok(a.hidden || C.TABS[1].subs.some(s => s.id === a.sub), 'action sous-onglet ' + a.id); if (a.ps) ok(PS.names.includes(a.ps), 'script ' + a.ps + ' existe'); if (a.scan) ok(PS.names.includes(a.scan), 'script ' + a.scan); if (a.fix) ok(PS.names.includes(a.fix), 'script ' + a.fix); }
  for (const a of C.APPS) ok(a.m instanceof RegExp && a.procs.length && a.tips.length, 'appli ' + a.id);

  console.log('Moteur : bascule + sauvegarde/restauration');
  const b = fakeBackend(true), E = createEngine(b);
  let st = await E.states();
  eq(st.gameMode, true, 'mode jeu : valeur absente = activé (comportement Windows)');
  eq(st.gameDvr, false, 'Game DVR : absent = non optimisé');
  b.R['HKCU\\Control Panel\\Mouse|MouseSpeed'] = { type: 'REG_SZ', data: '1' };
  b.R['HKCU\\Control Panel\\Mouse|MouseThreshold1'] = { type: 'REG_SZ', data: '6' };
  let r = await E.apply([{ id: 'mouseAccel', value: true }, { id: 'gameDvr', value: true }]);
  ok(r.every(x => x.ok), 'application réussie');
  st = await E.states(['mouseAccel', 'gameDvr']);
  eq([st.mouseAccel, st.gameDvr], [true, true], 'état après application');
  await E.apply([{ id: 'mouseAccel', value: false }, { id: 'gameDvr', value: false }]);
  eq(b.R['HKCU\\Control Panel\\Mouse|MouseSpeed'], { type: 'REG_SZ', data: '1' }, 'valeur d’origine restaurée');
  ok(!b.R['HKCU\\Control Panel\\Mouse|MouseThreshold2'], 'valeur absente avant = supprimée après');
  ok(!b.R['HKCU\\System\\GameConfigStore|GameDVR_Enabled'], 'Game DVR : retour à l’absence');
  eq(Object.keys(E.backups()), [], 'sauvegardes consommées');
  await E.apply([{ id: 'menuDelay', value: true }]);
  b.R['HKCU\\Control Panel\\Desktop|MenuShowDelay'].data = '50';
  await E.apply([{ id: 'menuDelay', value: true }]);
  await E.apply([{ id: 'menuDelay', value: false }]);
  ok(!b.R['HKCU\\Control Panel\\Desktop|MenuShowDelay'], 'double application : la 1re sauvegarde est gardée');

  console.log('Moteur : droits administrateur');
  const b2 = fakeBackend(false), E2 = createEngine(b2);
  r = await E2.apply([{ id: 'hags', value: true }]);
  eq([r[0].ok, r[0].code], [false, 'ADMIN'], 'HKLM refusé sans admin');
  ok(!b2.R['HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers|HwSchMode'], 'rien écrit sans admin');

  console.log('Moteur : alimentation, services, DNS, profils');
  eq((await E.states(['powerPlan'])).powerPlan, 0, 'plan équilibré');
  await E.apply([{ id: 'powerPlan', value: 2 }]);
  eq(b.getPlan(), '11111111-2222-3333-4444-555555555555', 'plan ultime dupliqué et actif');
  eq((await E.states(['powerPlan'])).powerPlan, 2, 'état ultime reconnu');
  await E.apply([{ id: 'powerPlan', value: 0 }]);
  eq(b.getPlan(), C.POWER.balanced, 'retour équilibré');
  await E.apply([{ id: 'telemetry', value: true }]);
  eq(b.svc.DiagTrack, 4, 'DiagTrack désactivé');
  eq((await E.states(['telemetry'])).telemetry, true, 'état service');
  await E.apply([{ id: 'telemetry', value: false }]);
  eq(b.svc.DiagTrack, 2, 'DiagTrack rétabli (automatique)');
  eq((await E.states(['dns'])).dns, 0, 'DNS automatique');

  console.log('Moteur : jeux et boost');
  const exe = 'C:\\Jeux\\cs2.exe';
  await E.apply([{ id: 'exe:gpu:' + exe, value: true }]);
  eq((await E.exeStates(exe))['exe:gpu:' + exe], true, 'préférence GPU par jeu');
  E.boostConfig({ close: [] });
  r = await E.boost(true);
  ok(r.ok && E.boostState(), 'boost activé');
  eq(b.getPlan(), '11111111-2222-3333-4444-555555555555', 'boost : plan ultime');
  ok(!('flushDns' in E.boostConfig()), 'vidage DNS absent du Boost');
  ok(!r.state.lowMem, 'mémoire suffisante : pas d’alerte');
  ok((await E.boostGame(exe)).ok, 'priorité élevée sur le jeu');
  ok(psLog.some(x => x[0] === 'setPriority' && x[1].n === 'cs2' && x[1].c === 'High'), 'setPriority cs2 High');
  ok((await E.boostGame(exe)).already, 'priorité appliquée une seule fois');
  psLog.length = 0;
  await E.boost(false);
  ok(psLog.some(x => x[0] === 'setPriority' && x[1].c === 'Normal'), 'priorité d’origine rétablie');
  ok(!(await E.boostGame(exe)).ok, 'pas de priorité hors Boost');
  memFree = 1; r = await E.boost(true); ok(r.state.lowMem && r.steps.some(s => /Mémoire faible/.test(s)), 'mémoire faible : alerte');
  await E.boost(false); memFree = 8;
  E.boostConfig({ priority: false }); await E.boost(true); ok(!(await E.boostGame(exe)).ok, 'priorité désactivée respectée'); await E.boost(false); E.boostConfig({ priority: true });
  eq(b.getPlan(), C.POWER.balanced, 'boost arrêté : plan rétabli');
  ok(E.history().length > 5, 'historique rempli');

  console.log('Profil d’origine et valeurs Windows');
  const b3 = fakeBackend(true), E3 = createEngine(b3);
  b3.R['HKCU\\Control Panel\\Desktop|MenuShowDelay'] = { type: 'REG_SZ', data: '200' };
  b3.svc.MapsBroker = 3;
  await E3.snapshot();
  await E3.apply(C.PRESETS[3].values ? Object.keys(C.PRESETS[3].values).map(id => ({ id, value: C.PRESETS[3].values[id] })) : []);
  ok(b3.getPlan() !== C.POWER.balanced && b3.svc.DiagTrack === 4, 'profil Compétitif appliqué');
  let rr = await E3.restoreOriginal();
  ok(rr.ok && !rr.partial, 'restauration complète');
  eq(b3.R['HKCU\\Control Panel\\Desktop|MenuShowDelay'], { type: 'REG_SZ', data: '200' }, 'valeur personnelle d’origine retrouvée (200, pas 400)');
  eq([b3.getPlan(), b3.svc.DiagTrack], [C.POWER.balanced, 2], 'alimentation et service d’origine');
  ok(!b3.R['HKCU\\System\\GameConfigStore|GameDVR_Enabled'], 'valeur absente à l’origine supprimée');
  const st3 = await E3.states();
  ok(C.TWEAKS.filter(t => t.kind === 'toggle' && t.id !== 'gameMode' && t.id !== 'hibernate').every(t => st3[t.id] === false), 'plus aucune optimisation active');
  eq((await E3.snapshot()).existing, true, 'la photo d’origine n’est jamais écrasée');
  await E3.apply([{ id: 'menuDelay', value: true }]);
  rr = await E3.windowsDefaults();
  eq(b3.R['HKCU\\Control Panel\\Desktop|MenuShowDelay'], { type: 'REG_SZ', data: '400' }, 'défaut Windows (400)');
  eq(b3.svc.MapsBroker, 2, 'service remis à son défaut Windows');
  const b4 = fakeBackend(false), E4 = createEngine(b4); await E4.snapshot();
  rr = await E4.restoreOriginal(); ok(rr.partial && rr.skipped > 0, 'sans admin : restauration partielle signalée');

  console.log('reg.exe');
  const out = '\r\nHKEY_CURRENT_USER\\Control Panel\\Mouse\r\n    MouseSpeed    REG_SZ    1\r\n    GPU Priority    REG_DWORD    0x8\r\n    Vide    REG_SZ    \r\n    Mask    REG_BINARY    9e1e0780\r\n    Big    REG_DWORD    0xffffffff\r\n';
  eq(reg.parseQuery(out, 'MouseSpeed'), { type: 'REG_SZ', data: '1' }, 'REG_SZ');
  eq(reg.parseQuery(out, 'GPU Priority'), { type: 'REG_DWORD', data: 8 }, 'nom avec espace + DWORD');
  eq(reg.parseQuery(out, 'Vide'), { type: 'REG_SZ', data: '' }, 'chaîne vide');
  eq(reg.parseQuery(out, 'Mask'), { type: 'REG_BINARY', data: '9E1E0780' }, 'binaire');
  eq(reg.parseQuery(out, 'Big').data, 4294967295, 'DWORD maximal');
  eq(reg.addArgs('HKLM\\X', 'N', 'REG_DWORD', 4294967295), ['add', 'HKLM\\X', '/v', 'N', '/t', 'REG_DWORD', '/d', '0xffffffff', '/f'], 'reg add DWORD en hexadécimal');

  console.log('Scripts PowerShell');
  for (const n of PS.names) {
    const s = PS.build(n, { items: [{ key: 'a"b', name: "c'd" }], servers: ['1.1.1.1'], exe: 'C:\\x.exe' });
    ok(s.indexOf('"') < 0, n + ' : aucun guillemet double');
    ok(!/EncodedCommand|ExecutionPolicy|Invoke-Expression|\biex\b|DownloadString|Net\.WebClient|Invoke-WebRequest/i.test(s), n + ' : aucune construction suspecte');
    ok(s.length < 30000, n + ' : longueur de ligne de commande');
  }
  ok(/FromBase64String\('[A-Za-z0-9+/=]+'\)/.test(PS.build('regFix', { items: [] })), 'paramètres en base64');

  console.log('\n' + pass + ' réussis, ' + fail + ' échecs');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });

/* Détection automatique des jeux (watcher) */
(async () => {
  await new Promise(r => setTimeout(r, 300));
  const W = require('../src/main/watcher');
  let f = 0; const chk = (c, m) => { if (!c) { f++; console.log('  ÉCHEC watcher : ' + m); } };
  chk(W.parseTasklist('"cs2.exe","1","Console","1","10 Ko"\r\n"explorer.exe","2"').has('cs2.exe'), 'lecture tasklist');
  let boost = null, procs = '', notes = [];
  const engine = { settings: () => ({ autoBoost: true }), cachedGames: () => [{ name: 'CS2', exe: 'C:\\G\\cs2.exe' }],
    boostState: () => boost, boost: async on => { boost = on ? { at: 1 } : null; return { ok: true }; }, boostGame: async e => { prio.push(e); return { ok: true }; } };
  const prio = [];
  const w = W.create({ engine, run: async () => ({ code: 0, out: procs }), notify: t => notes.push(t), onChange: () => {} });
  await w._tick(); chk(!boost, 'pas de jeu → pas de Boost');
  procs = '"cs2.exe","9"'; await w._tick(); chk(boost, 'jeu lancé → Boost auto'); chk(prio[0] === 'C:\\G\\cs2.exe', 'priorité demandée pour le jeu');
  procs = ''; await w._tick(); chk(!boost, 'jeu fermé → Boost arrêté');
  boost = { at: 2 }; procs = '"cs2.exe","9"'; await w._tick(); procs = ''; await w._tick();
  chk(boost, 'Boost manuel jamais arrêté automatiquement');
  console.log(f ? 'watcher : ' + f + ' échec(s)' : 'watcher : 6 réussis');
  if (f) process.exitCode = 1;
})();

/* PowerShell ignore la casse des variables : $N et $n sont la même variable. */
(() => {
  const PS = require('../src/main/ps-scripts');
  let bad = 0;
  for (const n of PS.names) {
    const vars = (PS.S[n].match(/\$[A-Za-z_]\w*/g) || []);
    const by = {};
    for (const v of vars) { const k = v.toLowerCase(); (by[k] = by[k] || new Set()).add(v); }
    for (const k in by) if (by[k].size > 1) { bad++; console.log('  ÉCHEC : ' + n + ' : variables ' + [...by[k]].join(' / ') + ' identiques pour PowerShell'); }
  }
  console.log(bad ? 'casse des variables : ' + bad + ' échec(s)' : 'casse des variables PowerShell : OK');
  if (bad) process.exitCode = 1;
})();

/* PowerShell 5.1 lit les fichiers en ANSI par défaut : Call of Duty® devenait « Call of DutyÂ® ». */
(() => {
  const PS = require('../src/main/ps-scripts');
  let bad = 0;
  for (const n of PS.names) for (const m of PS.S[n].match(/Get-Content[^|;)]*/g) || [])
    if (!/-Encoding UTF8/.test(m)) { bad++; console.log('  ÉCHEC : ' + n + ' : Get-Content sans -Encoding UTF8'); }
  console.log(bad ? 'encodage : ' + bad + ' échec(s)' : 'encodage des fichiers lus : OK');
  if (bad) process.exitCode = 1;
})();
