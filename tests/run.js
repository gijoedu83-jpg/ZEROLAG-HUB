/* Tests hors Windows : catalogue, moteur (registre simulé), analyse reg.exe, règles des scripts PowerShell.
 * Lancer : node tests/run.js   (code de sortie 1 au moindre échec) */
'use strict';
const psLog = []; let memFree = 8;
const MB = 1048576;
const MON = { cpu: 40, cores: 16, ramTotal: 16000 * MB, ramFree: 6000 * MB, vramUsed: 3000 * MB, procs: [
  { i: 1, n: 'Discord', c: 2, m: 500 * MB, v: 200 * MB, g: 1, p: 'C:\\D\\Discord.exe' }, { i: 2, n: 'Discord', c: 1, m: 300 * MB, v: 100 * MB, g: 0, p: '' },
  { i: 3, n: 'svchost', c: 3, m: 100 * MB, v: 0, g: 0, p: 'C:\\Windows\\System32\\svchost.exe' }, { i: 4, n: 'cs2', c: 30, m: 3000 * MB, v: 2500 * MB, g: 80, p: 'C:\\G\\cs2.exe' }] };
const C = require('../src/shared/catalog');
const { createEngine } = require('../src/shared/engine');
const reg = require('../src/main/reg');
const PS = require('../src/main/ps-scripts');
const NATIVE = ['browsers'];

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ÉCHEC : ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (obtenu ' + JSON.stringify(a) + ', attendu ' + JSON.stringify(b) + ')');

function fakeBackend(admin) {
  const R = {}, data = {};
  let plan = C.POWER.balanced;
  const svc = { DiagTrack: 2, MapsBroker: 2 };
  const runSt = { WSearch: 1, wuauserv: 1, UsoSvc: 1, DoSvc: 1, TrustedInstaller: 0 };
  return {
    R, svc, runSt, getPlan: () => plan,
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
      if (f === 'sc.exe' && ['query', 'stop', 'start'].includes(a[0])) {
        if (!(a[1] in runSt)) return { code: 1060, out: '' };
        if (a[0] === 'query') return { code: 0, out: 'ÉTAT : ' + (runSt[a[1]] ? '4  RUNNING' : '1  STOPPED') };
        runSt[a[1]] = a[0] === 'start' ? 1 : 0; return { code: 0, out: '' };
      }
      if (f === 'sc.exe') {
        if (!(a[1] in svc)) return { code: 1060, out: '' };
        if (a[0] === 'qc') return { code: 0, out: '        TYPE_DEMARRAGE     : ' + svc[a[1]] + '   ' + ({ 2: 'AUTO_START', 3: 'DEMAND_START', 4: 'DISABLED' })[svc[a[1]]] }; // libellé français
        if (a[0] === 'config') svc[a[1]] = { disabled: 4, auto: 2, 'delayed-auto': 2, demand: 3 }[a[3]];
      }
      return { code: 0, out: '' };
    },
    async ps(name, p) { psLog.push([name, p]); if (name === 'dnsGet') return [{ idx: 1, static: '' }]; if (name === 'memFree') return { free: memFree, total: 16 }; if (name === 'setPriority') return { ok: true, prev: ['Normal'] }; if (name === 'monitor') return MON; if (name === 'processes') return [{ n: 'Discord', path: 'C:\\D\\Discord.exe' }, { n: 'claude', path: 'C:\\U\\claude.exe' }]; if (name === 'appProcs') return [{ n: 'claude', path: 'C:\\U\\claude.exe', desc: 'Claude' }, { n: 'msedgewebview2', path: 'C:\\P\\w.exe', desc: 'WebView' }, { n: 'explorer', path: 'C:\\Windows\\explorer.exe', desc: 'Explorateur' }, { n: 'Discord', path: 'C:\\D\\Discord.exe', desc: 'Discord' }]; return { ok: true }; },
    console() {}, async open() {}
  };
}

(async () => {
  console.log('Catalogue');
  const ids = new Set();
  for (const t of C.TWEAKS) {
    ok(!ids.has(t.id), 'id unique ' + t.id); ids.add(t.id);
    ok(C.TABS.find(x => x.id === 'optim').subs.some(s => s.id === t.sub), 'sous-onglet connu pour ' + t.id);
    ok(t.title && t.desc && t.gain, 'titre/desc/gain ' + t.id);
    if (!t.handler && t.kind === 'toggle') for (const o of t.ops) ok(/^HK(CU|LM)\\/.test(o.k) && o.n && /^REG_/.test(o.t) && o.v !== undefined, 'op valide ' + t.id + ' ' + o.n);
    if (t.kind === 'choice') ok(t.options.length === t.gain.length, 'gains par option ' + t.id);
    if (t.ops && t.ops.some(o => /^HKLM/.test(o.k))) ok(t.admin, 'HKLM => admin ' + t.id);
  }
  for (const p of C.PRESETS) for (const id in p.values) ok(C.byId(id), 'profil ' + p.id + ' : ' + id + ' existe');
  for (const a of C.ACTIONS) { ok(a.hidden || C.TABS.find(x => x.id === 'entretien').subs.some(s => s.id === a.sub), 'action sous-onglet ' + a.id); if (a.ps) ok(PS.names.includes(a.ps) || NATIVE.includes(a.ps), 'script ' + a.ps + ' existe'); if (a.scan) ok(PS.names.includes(a.scan) || NATIVE.includes(a.scan), 'script ' + a.scan); if (a.fix) ok(PS.names.includes(a.fix), 'script ' + a.fix); }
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

  console.log('Moteur : moniteur, services, résumé');
  const m = await E.monitor();
  const dc = m.apps.find(a => a.name === 'Discord');
  ok(dc && dc.n === 2 && dc.ram === 800 * MB && dc.vram === 300 * MB && dc.cpu === 3, 'processus regroupés par application');
  ok(m.apps[0].name === 'cs2', 'tri par processeur');
  ok(m.apps.find(a => a.name === 'svchost').sys && !dc.sys, 'processus Windows repérés');
  eq(m.ramUsed, 10000 * MB, 'mémoire utilisée');
  ok(!(await E.killProc('svchost')).ok && !(await E.killProc('explorer')).ok && !(await E.killProc('ZeroLag Hub')).ok, 'fermeture refusée : Windows / ZeroLag');
  ok(!(await E.killProc('a&b')).ok, 'nom de processus invalide refusé');
  ok((await E.killProc('Discord')).ok, 'fermeture d’une application');
  E.boostConfig({ close: ['discord'] });
  r = await E.boost(true);
  ok(r.state.before && r.state.before.ramUsed === 10000 * MB, 'mesure avant Boost');
  ok(r.state.freed && r.state.freed.ram === 800 * MB && r.state.freed.vram === 300 * MB, 'mémoire libérée = conso des applis fermées');
  ok(/1 appli fermée/.test(r.summary) && /800 Mo RAM et 300 Mo VRAM libérés/.test(r.summary), 'résumé de notification : ' + r.summary);
  ok(!b.runSt.WSearch && !b.runSt.wuauserv && r.state.paused.length === 4, 'indexation et Windows Update en pause');
  await E.boost(false);
  ok(b.runSt.WSearch && b.runSt.wuauserv && b.runSt.UsoSvc && b.runSt.DoSvc, 'services relancés à l’arrêt');
  b.runSt.TrustedInstaller = 1; r = await E.boost(true);
  ok(b.runSt.wuauserv && r.steps.some(x => /installation/.test(x)), 'pas de pause pendant une installation de mise à jour');
  await E.boost(false); b.runSt.TrustedInstaller = 0; E.boostConfig({ close: [] });
  r = await E2.boost(true); ok(r.steps.some(x => /droits administrateur/.test(x)) && E2.boostState().paused.length === 0, 'sans admin : pas de pause, message clair'); await E2.boost(false);

  console.log('Moteur : applications à fermer');
  let cands = await E.closeCandidates();
  const cl = cands.find(c => c.id === 'proc:claude');
  ok(cl && cl.name === 'Claude' && cl.running, 'application hors catalogue proposée (Claude)');
  ok(!cands.some(c => /webview2|explorer/i.test(c.id)), 'assistants et processus Windows exclus');
  ok(cands.filter(c => /discord/i.test(c.id)).length === 1, 'Discord une seule fois (catalogue)');
  ok(E.setClose('proc:explorer', true, { exe: 'explorer' }).ok === false, 'processus Windows refusé');
  E.setClose('proc:claude', true, { name: 'Claude', exe: 'claude', path: 'C:\\U\\claude.exe' });
  ok(E.boostConfig().close.includes('proc:claude'), 'Claude coché');
  r = await E.boost(true); ok(r.state.closed.some(c => c.id === 'proc:claude' && c.path), 'Claude fermé par le Boost'); await E.boost(false);
  E.addCloseExe('C:\\Jeux\\Stremio\\stremio.exe');
  cands = await E.closeCandidates(); ok(cands.some(c => c.id === 'proc:stremio' && !c.running), 'application ajoutée retenue même fermée');
  E.setClose('proc:stremio', false); E.setClose('proc:claude', false);
  ok(!(await E.closeCandidates()).some(c => c.id === 'proc:stremio') && E.boostConfig().close.length === 0, 'décocher retire l’application ajoutée');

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
  ok(C.TWEAKS.filter(t => t.kind === 'toggle' && t.id !== 'gameMode' && t.id !== 'hibernate' && t.sub !== 'services').every(t => st3[t.id] === false), 'plus aucune optimisation active');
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

  console.log('Services (onglet)');
  const SV = C.TWEAKS.filter(t => t.sub === 'services');
  ok(SV.length >= 20, 'services listés (' + SV.length + ')');
  for (const t of SV) { ok(t.handler === 'svc' && t.admin && t.services.length === 1 && t.svcDefault[t.services[0]], 'service bien défini ' + t.id); ok(C.SVC_Q[t.q], 'question pour ' + t.id); ok(!/WSearch|SysMain|Winmgmt|RpcSs|Dhcp|Dnscache|EventLog|BFE|mpssvc|WinDefend|wuauserv|AudioSrv|Schedule|CryptSvc|LanmanWorkstation|nsi|Netman|WlanSvc|Power|PlugPlay/.test(t.services[0]), 'service sensible exclu ' + t.id); }
  for (const k in C.SVC_Q) { ok(SV.some(t => t.q === k), 'question utilisée ' + k); if (C.SVC_Q[k].hw) ok(['printer', 'scanner', 'bluetooth', 'biometric', 'smartcard', 'sensor'].includes(C.SVC_Q[k].hw), 'indice matériel ' + k); }
  ok(PS.names.includes('svcHw') && !/"/.test(PS.S.svcHw), 'script svcHw');
  const b5 = fakeBackend(true); Object.assign(b5.svc, { Spooler: 2, bthserv: 3 }); b5.runSt.Spooler = 1; const E5 = createEngine(b5);
  const st5 = await E5.states();
  ok(!Object.keys(st5).some(id => id.startsWith('svc_')), 'services non lus par défaut (lenteur)');
  const l5 = await E5.svcList();
  const sp = l5.find(x => x.id === 'svc_Spooler'), bt = l5.find(x => x.id === 'svc_bthserv'), ab = l5.find(x => x.id === 'svc_wisvc');
  ok(sp.start === 'auto' && sp.run && bt.start === 'demand' && !bt.run && ab.start === null, 'svcList : type, en cours, absent');
  await E5.apply([{ id: 'svc_Spooler', value: true }]);
  ok(b5.svc.Spooler === 4 && b5.runSt.Spooler === 0, 'service désactivé et arrêté');
  ok((await E5.svcList()).find(x => x.id === 'svc_Spooler').saved, 'réglage d’avant enregistré');
  await E5.apply([{ id: 'svc_Spooler', value: false }]);
  ok(b5.svc.Spooler === 2, 'service rétabli à l’identique (automatique)');
  await E5.apply([{ id: 'svc_wisvc', value: true }]);
  ok(!('wisvc' in b5.svc), 'service absent ignoré');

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
  const w = W.create({ engine, run: async () => ({ code: 0, out: procs }), notify: t => notes.push(t), onChange: () => {}, minRunMs: 0 });
  await w._tick(); chk(!boost, 'pas de jeu → pas de Boost');
  procs = '"cs2.exe","9"'; await w._tick(); chk(boost, 'jeu lancé → Boost auto'); chk(prio[0] === 'C:\\G\\cs2.exe', 'priorité demandée pour le jeu');
  procs = ''; await w._tick(); chk(!boost, 'jeu fermé → Boost arrêté');
  boost = { at: 2 }; procs = '"cs2.exe","9"'; await w._tick(); procs = ''; await w._tick();
  chk(boost, 'Boost manuel jamais arrêté automatiquement');
  // alertes : application > 10 % sur 2 mesures de suite → une seule notification ; jamais pour le jeu ni Windows
  let mon = { apps: [{ name: 'OneDrive', cpu: 14 }, { name: 'svchost', cpu: 30, sys: true }, { name: 'cs2', cpu: 60 }] };
  const notes2 = [];
  const eng2 = { settings: () => ({ autoBoost: true, bgAlert: true }), cachedGames: () => [{ name: 'CS2', exe: 'C:\\G\\cs2.exe' }], boostState: () => ({ at: 1 }), boost: async () => ({ ok: true }), boostGame: async () => ({ ok: true }), monitor: async () => mon };
  const w2 = W.create({ engine: eng2, run: async () => ({ code: 0, out: '"cs2.exe","9"' }), notify: (t, x) => notes2.push(x), onChange: () => {} });
  for (let i = 0; i < 12; i++) await w2._tick();
  chk(notes2.length === 1 && /OneDrive/.test(notes2[0]), 'alerte unique pour l’application gourmande (' + notes2.length + ')');
  // « Jouer » : Boost lié au jeu → arrêté à sa fermeture, même sans Boost automatique ; un simple lanceur (< 1 min) ne l'arrête pas
  let bst = null, pr3 = '';
  const eng3 = { settings: () => ({ autoBoost: false }), cachedGames: () => [], boostState: () => bst, boost: async on => { bst = on ? { at: 1 } : null; return { ok: true }; }, boostGame: async () => ({}), clearGame: () => { if (bst) delete bst.game; }, monitor: async () => null };
  const w3 = W.create({ engine: eng3, run: async () => ({ code: 0, out: pr3 }), notify: () => {}, onChange: () => {}, minRunMs: 0 });
  bst = { at: 1, game: 'rl.exe', gameAt: Date.now() }; await w3._tick(); pr3 = '"rl.exe","5"'; await w3._tick(); pr3 = ''; await w3._tick();
  chk(!bst, 'Jouer : Boost arrêté à la fermeture du jeu');
  const w4 = W.create({ engine: eng3, run: async () => ({ code: 0, out: pr3 }), notify: () => {}, onChange: () => {} });
  bst = { at: 1, game: 'launcher.exe', gameAt: Date.now() }; pr3 = '"launcher.exe","5"'; await w4._tick(); pr3 = ''; await w4._tick();
  chk(bst && !bst.game, 'lanceur fermé en moins d’1 min : Boost conservé (manuel)');
  console.log(f ? 'watcher : ' + f + ' échec(s)' : 'watcher : 9 réussis');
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

/* Bitdefender bloque une ligne de commande PowerShell qui vise les profils des navigateurs (comportement de voleur de données).
   Le nettoyage des navigateurs est fait par l'application (browsers.js) : aucun script PowerShell ne doit les nommer. */
(async () => {
  const PS = require('../src/main/ps-scripts');
  const BRW = require('../src/main/browsers');
  const fs = require('fs'), os = require('os'), path = require('path');
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC : ' + m); } };
  for (const n of PS.names) ok(!/User Data|Cookies|cookies\.sqlite|Mozilla|Login Data|History/i.test(PS.build(n, {})), 'script ' + n + ' nomme un profil de navigateur');
  ok(require('../src/main/backend-win').NATIVE.includes('browsers'), 'navigateurs traités sans PowerShell');
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'zlb-')), L = path.join(T, 'L'), R = path.join(T, 'R');
  const put = (p, n) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.alloc(n)); };
  const ch = path.join(L, 'Google', 'Chrome', 'User Data');
  put(path.join(ch, 'Default', 'Cache', 'a'), 100); put(path.join(ch, 'Default', 'History'), 30); put(path.join(ch, 'Default', 'Network', 'Cookies'), 7);
  put(path.join(ch, 'Default', 'Bookmarks'), 5); put(path.join(ch, 'Default', 'Login Data'), 9); put(path.join(ch, 'Profile 2', 'Code Cache', 'js', 'b'), 50);
  put(path.join(ch, 'ShaderCache', 'c'), 20); put(path.join(L, 'Microsoft', 'Edge', 'User Data', 'Default', 'Cache', 'x'), 40);
  put(path.join(L, 'Mozilla', 'Firefox', 'Profiles', 'p1', 'cache2', 'e'), 60); put(path.join(R, 'Mozilla', 'Firefox', 'Profiles', 'p1', 'cookies.sqlite'), 8);
  const env = { LOCALAPPDATA: L, APPDATA: R };
  const procs = BRW.parseTasklist('"msedge.exe","12","Console","1","10 Ko"\r\n"explorer.exe","3"');
  ok(procs.has('msedge') && procs.has('explorer'), 'lecture de tasklist');
  const by = r => Object.fromEntries(r.list.map(x => [x.n, x]));
  let r = by(await BRW.scan({ mode: 'cache' }, { env, procs }));
  ok(r.Chrome.bytes === 170 && r.Edge.bytes === 40 && r.Edge.open && r.Firefox.bytes === 60, 'mesure du cache ' + JSON.stringify(r));
  ok(by(await BRW.scan({ mode: 'history' }, { env, procs })).Chrome.bytes === 200, 'mesure avec historique');
  ok(by(await BRW.scan({ mode: 'deep' }, { env, procs })).Firefox.bytes === 68, 'mesure complète Firefox');
  r = await BRW.scan({ mode: 'cache', go: true }, { env, procs });
  ok(r.freed === 230 && fs.existsSync(path.join(ch, 'Default', 'Cache')) && !fs.existsSync(path.join(ch, 'Default', 'Cache', 'a')), 'nettoyage du cache ' + r.freed);
  ok(fs.existsSync(path.join(ch, 'Default', 'History')) && fs.existsSync(path.join(ch, 'Default', 'Network', 'Cookies')), 'cache seul : historique et cookies gardés');
  ok(fs.existsSync(path.join(L, 'Microsoft', 'Edge', 'User Data', 'Default', 'Cache', 'x')), 'navigateur ouvert ignoré');
  await BRW.scan({ mode: 'deep', go: true }, { env, procs: new Set() });
  ok(!fs.existsSync(path.join(ch, 'Default', 'History')) && !fs.existsSync(path.join(ch, 'Default', 'Network', 'Cookies')) && !fs.existsSync(path.join(R, 'Mozilla', 'Firefox', 'Profiles', 'p1', 'cookies.sqlite')), 'mode complet');
  ok(fs.existsSync(path.join(ch, 'Default', 'Bookmarks')) && fs.existsSync(path.join(ch, 'Default', 'Login Data')), 'favoris et mots de passe jamais touchés');
  fs.rmSync(T, { recursive: true, force: true });
  console.log(bad ? 'navigateurs : ' + bad + ' échec(s)' : 'navigateurs sans PowerShell : OK');
  if (bad) process.exitCode = 1;
})();

/* Test de débit : seule connexion en ligne, vers speed.cloudflare.com uniquement, données aléatoires en mémoire. */
(async () => {
  const ST = require('../src/main/speedtest');
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC : ' + m); } };
  const urls = []; let upBytes = 0;
  const fake = async (url, opt) => {
    urls.push(url); const m = url.match(/bytes=(\d+)/), n = m ? +m[1] : 0;
    if (opt && opt.body) upBytes += opt.body.length;
    await new Promise(r => setTimeout(r, 2));
    return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(n) };
  };
  const r = await ST.run({ fetch: fake, budgetMs: 1e9 });
  ok(r.ok && r.down > 0 && r.up > 0 && r.ping >= 0 && typeof r.jitter === 'number', 'résultat complet ' + JSON.stringify(r));
  ok(urls.every(u => u.startsWith('https://speed.cloudflare.com/')), 'seul speed.cloudflare.com est contacté');
  ok(upBytes <= 2.6e7, 'envoi limité à ~25 Mo (' + upBytes + ')');
  const dl = urls.reduce((t, u) => t + (+((u.match(/bytes=(\d+)/) || [])[1] || 0)), 0);
  ok(dl <= 1.05e8, 'réception limitée à ~100 Mo (' + dl + ')');
  const e = await ST.run({ fetch: async () => { throw new Error('bloqué'); } });
  ok(!e.ok && /connexion bloquée/.test(e.msg), 'connexion bloquée gérée');
  const app = require('fs').readFileSync(require('path').join(__dirname, '../src/renderer/app.js'), 'utf8');
  ok(!/\bfetch\(|XMLHttpRequest|WebSocket/.test(app), 'aucune connexion depuis l’interface');
  console.log(bad ? 'test de débit : ' + bad + ' échec(s)' : 'test de débit : OK');
  if (bad) process.exitCode = 1;
})();
