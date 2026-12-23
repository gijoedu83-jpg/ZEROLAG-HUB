/* Tests hors Windows : catalogue, moteur (registre simulé), analyse reg.exe, règles des scripts PowerShell.
 * Lancer : node tests/run.js   (code de sortie 1 au moindre échec) */
'use strict';
const psLog = []; let memFree = 8;
const MB = 1048576;
const MON = { cpu: 40, cores: 16, ramTotal: 16000 * MB, ramFree: 6000 * MB, vramUsed: 3000 * MB, procs: [
  { i: 1, n: 'Discord', c: 2, m: 500 * MB, v: 200 * MB, g: 1, p: 'C:\\D\\Discord.exe' }, { i: 2, n: 'Discord', c: 1, m: 300 * MB, v: 100 * MB, g: 0, p: '' },
  { i: 3, n: 'svchost', c: 3, m: 100 * MB, v: 0, g: 0, p: 'C:\\Windows\\System32\\svchost.exe' }, { i: 4, n: 'cs2', c: 30, m: 3000 * MB, v: 2500 * MB, g: 80, p: 'C:\\G\\cs2.exe' }] };
const fs = require('fs'), path = require('path');
const C = require('../src/shared/catalog');
const { createEngine } = require('../src/shared/engine');
const reg = require('../src/main/reg');
const PS = require('../src/main/ps-scripts');
const NATIVE = ['browsers'];

let pass = 0, fail = 0;
let procsExtra = [];
let pfSt = { auto: false, set: [{ n: 'C:\\pagefile.sys', i: 1024, m: 2048 }], use: [] };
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
    async ps(name, p) { psLog.push([name, p]); if (name === 'dnsGet') return [{ idx: 1, static: '' }]; if (name === 'pfGet') return pfSt; if (name === 'pfAuto') { pfSt = { auto: true, set: [], use: [{ n: 'C:\\pagefile.sys', a: 8192 }] }; return { ok: true }; } if (name === 'pfRestore') { pfSt = { auto: !!p.auto, set: p.set || [], use: [] }; return { ok: true }; } if (name === 'wlanScan') return { names: p.on ? p.names : ['Wi-Fi'] }; if (name === 'processes' && procsExtra.length) return procsExtra; if (name === 'memFree') return { free: memFree, total: 16 }; if (name === 'setPriority') return { ok: true, prev: ['Normal'] }; if (name === 'monitor') return MON; if (name === 'processes') return [{ n: 'Discord', path: 'C:\\D\\Discord.exe' }, { n: 'claude', path: 'C:\\U\\claude.exe' }]; if (name === 'appProcs') return [{ n: 'claude', path: 'C:\\U\\claude.exe', desc: 'Claude' }, { n: 'msedgewebview2', path: 'C:\\P\\w.exe', desc: 'WebView' }, { n: 'explorer', path: 'C:\\Windows\\explorer.exe', desc: 'Explorateur' }, { n: 'Discord', path: 'C:\\D\\Discord.exe', desc: 'Discord' }]; return { ok: true }; },
    console() {}, async open() {}
  };
}

(async () => {
  console.log('Catalogue');
  const ids = new Set();
  for (const t of C.TWEAKS) {
    ok(!ids.has(t.id), 'id unique ' + t.id); ids.add(t.id);
    ok(C.SECS.some(s => s.id === t.sub) || C.TABS.find(x => x.id === 'optim').subs.some(s => s.id === t.sub), 'section ou page connue pour ' + t.id);
    ok(t.title && t.desc && t.gain, 'titre/desc/gain ' + t.id);
    if (!t.handler && t.kind === 'toggle') for (const o of t.ops) ok(/^HK(CU|LM)\\/.test(o.k) && o.n && /^REG_/.test(o.t) && (o.v !== undefined || (o.off > 0 && /^\d+$/.test(o.a))), 'op valide ' + t.id + ' ' + o.n);
    if (t.kind === 'choice') ok(t.options.length === t.gain.length, 'gains par option ' + t.id);
    if (t.ops && t.ops.some(o => /^HKLM/.test(o.k))) ok(t.admin, 'HKLM => admin ' + t.id);
  }
  { const pages = C.TABS.flatMap(t => t.subs.map(s => s.id)), all = pages.concat(C.SECS.map(x => x.id)); // une page se retrouve par son nom seul : jamais deux fois le même
    ok(new Set(all).size === all.length, 'pages et sections : noms uniques'); ok(C.TABS.every(t => t.subs.length <= 4), '4 sous-menus au plus'); ok(C.SECS.every(x => C.TWEAKS.some(t => t.sub === x.id)), 'aucune section vide');
    const ui = require('fs').readFileSync(__dirname + '/../src/renderer/app.js', 'utf8'); // chaque lien interne mène à une page, une section ou un réglage qui existe
    const bad = [...ui.matchAll(/data-go="([a-z]+):([a-z]+)/g)].map(m => [m[1], m[2]]).concat([...ui.matchAll(/\bgo\('([a-z]+)'(?:, '([a-z]+)')?\)/g)].map(m => [m[1], m[2] || m[1]])).filter(([t, x]) => !(C.TABS.some(y => y.id === t) && (all.includes(x) || t === x))).map(x => x.join(':'));
    ok(!bad.length, 'liens internes valides ' + bad.join(' ')); }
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

  console.log('Retraits, fichier d’échange, Ne pas déranger');
  {
    const b = fakeBackend(true), e = createEngine(b);
    const MMk = C.RETIRED[0].ops[0].k;
    // une ancienne version avait appliqué « Priorité processeur des jeux » (sauvegarde présente)
    for (const o of C.RETIRED.find(t => t.id === 'gamesPriority').ops) b.R[o.k + '|' + o.n] = { type: o.t, data: o.v };
    b.store.set('backups', { gamesPriority: { at: 1, ops: C.RETIRED.find(t => t.id === 'gamesPriority').ops.map(o => ({ k: o.k, n: o.n, prev: o.n === 'Priority' ? { type: 'REG_DWORD', data: 2 } : null })) } });
    eq((await e.retireOld()).done.length, 1, 'réglage retiré : valeur d’origine rétablie');
    eq(b.R[MMk + '|Priority'], { type: 'REG_DWORD', data: 2 }, 'priorité des jeux revenue à 2');
    ok(!b.store.get('backups').gamesPriority, 'sauvegarde du réglage retiré consommée');
    eq(await createEngine(fakeBackend(false)).retireOld(), { done: [], wait: [] }, 'PC sans ancien réglage : rien n’est touché');
    // fichier d'échange : géré par Windows puis retour exact à l'ancien réglage
    pfSt = { auto: false, set: [{ n: 'C:\\pagefile.sys', i: 1024, m: 2048 }], use: [] };
    await e.apply([{ id: 'pagefile', value: true }]);
    ok(pfSt.auto, 'fichier d’échange géré par Windows');
    await e.apply([{ id: 'pagefile', value: false }]);
    eq(pfSt.set, [{ n: 'C:\\pagefile.sys', i: 1024, m: 2048 }], 'ancien fichier d’échange rétabli à l’identique');
    ok(!pfSt.auto, 'gestion automatique retirée au retour arrière');
    // Notifications Windows jamais coupées (ToastEnabled : bloquait le téléchargement dans Chrome)
    { const TK = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\PushNotifications|ToastEnabled'; b.R[TK] = { type: 'REG_DWORD', data: 1 }; await e.boost(true); eq(Number(b.R[TK].data), 1, 'notifications Windows jamais touchées'); await e.boost(false); }
  }
  console.log('Boost : rien de placebo');
  {
    const b = fakeBackend(true), e = createEngine(b);
    ok(!('gameMode' in e.boostConfig()), 'mode jeu retiré du Boost (actif par défaut dans Windows)');
    b.R['HKLM\\HARDWARE\\DESCRIPTION\\System\\CentralProcessor\\0|ProcessorNameString'] = { type: 'REG_SZ', data: 'AMD Ryzen 9 7950X3D 16-Core Processor' };
    const p0 = b.getPlan(); const r = await e.boost(true);
    eq(b.getPlan(), p0, 'Ryzen 9 X3D : mode d’alimentation laissé en Équilibré pendant le Boost');
    ok(r.steps.some(x => /X3D/.test(x)), 'Ryzen X3D : raison affichée');
    await e.boost(false);
    b.R['HKLM\\HARDWARE\\DESCRIPTION\\System\\CentralProcessor\\0|ProcessorNameString'] = { type: 'REG_SZ', data: 'AMD Ryzen 7 7800X3D 8-Core Processor' };
    await e.boost(true); ok(b.getPlan() !== p0, 'Ryzen 7 X3D (un seul bloc) : Performances ultimes appliquées'); await e.boost(false);
    eq(b.getPlan(), p0, 'mode d’alimentation rétabli après le Boost');
    b.R['HKLM\\HARDWARE\\DESCRIPTION\\System\\CentralProcessor\\0|ProcessorNameString'] = { type: 'REG_SZ', data: 'Intel Core i7-12700H' };
    b.onBattery = async () => true; const rb = await e.boost(true);
    eq(b.getPlan(), p0, 'portable sur batterie : mode d’alimentation inchangé'); ok(rb.steps.some(x => /batterie/.test(x)), 'sur batterie : raison affichée'); await e.boost(false);
    b.onBattery = async () => false; await e.boost(true); ok(b.getPlan() !== p0, 'sur secteur : Performances ultimes'); await e.boost(false); delete b.onBattery;
  }
  console.log('Boost : réglages propres à un jeu');
  {
    const b = fakeBackend(true), e = createEngine(b);
    const p0 = b.getPlan(); e.boostConfig({ plan: true, sync: true });
    ok(e.gameCfg('C:\\Jeux\\..\\x.bat', {}) === null, 'nom de jeu invalide refusé');
    const g = e.gameCfg('C:\\Jeux\\Solo\\Solo.exe', {}); ok(g && g.plan === true && g.sync === true, 'réglages du jeu partent des réglages généraux');
    e.gameCfg('C:\\Jeux\\Solo\\Solo.exe', { plan: false, sync: false, close: ['discord'] });
    ok(e.effConfig('solo.exe').plan === false && e.effConfig('other.exe').plan === true, 'réglages du jeu appliqués à ce jeu seulement');
    procsExtra = [{ n: 'OneDrive', path: 'C:\\OD\\OneDrive.exe', mem: 1 }];
    await e.boost(true, 'C:\\Jeux\\Solo\\Solo.exe'); const st = e.boostState();
    ok(st.cfgGame === 'solo.exe' && b.getPlan() === p0 && !st.closed.some(c => c.id === 'onedrive'), 'Boost du jeu : alimentation et synchronisation laissées');
    await e.boost(false);
    await e.boost(true); ok(!e.boostState().cfgGame && b.getPlan() !== p0, 'Boost manuel : réglages généraux'); await e.boost(false);
    e.gameCfg('solo.exe', null); ok(!e.gameCfgs()['solo.exe'], 'retour aux réglages généraux');
    procsExtra = [];
  }
  console.log('Boost : Wi-Fi, enregistrement en continu, synchronisation cloud');
  {
    const b = fakeBackend(true), e = createEngine(b);
    const DK = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR|HistoricalCaptureEnabled';
    b.R[DK] = { type: 'REG_DWORD', data: 1 };
    procsExtra = [{ n: 'OneDrive', path: 'C:\\OD\\OneDrive.exe', mem: 1 }, { n: 'explorer', path: 'C:\\Windows\\explorer.exe', mem: 1 }];
    psLog.length = 0;
    const r = await e.boost(true); const st = e.boostState();
    eq(Number(b.R[DK].data), 1, 'enregistrement en continu : choix de l’utilisateur, le Boost n’y touche pas');
    ok(st.closed.some(c => c.id === 'onedrive'), 'OneDrive fermé pendant le Boost (synchronisation cloud)');
    await e.boost(false);
    // Boost lancé par la 1.1.14 puis arrêté par la nouvelle version : enregistrement et priorité rendus
    b.R[DK] = { type: 'REG_DWORD', data: 0 }; b.store.set('boostState', { at: 1, plan: null, closed: [], paused: [], dvr: { type: 'REG_DWORD', data: 1 }, prio: [{ n: 'cs2', prev: 'AboveNormal' }] }); psLog.length = 0; await e.boost(false);
    ok(b.R[DK].data === 1 && psLog.some(x => x[0] === 'setPriority' && x[1].n === 'cs2' && x[1].c === 'AboveNormal'), 'Boost de l’ancienne version arrêté : tout est rendu');
    b.store.set('boost', { priority: true, dvr: true, pauseSearch: true, repFps: false, repPing: false, pauseUpdate: false, plan: false }); const cg = e.boostConfig();
    ok(!['priority', 'dvr', 'pauseSearch', 'repFps', 'repPing', 'repProc', 'repTemp'].some(k => k in cg) && cg.pauseUpdate === false && cg.plan === false && cg.awake === true, 'anciennes options ignorées, choix gardés');
    psLog.length = 0; const ru = await e.boost(true); ok(!ru.state.paused.length && !psLog.some(x => x[0] === 'setPriority'), 'Windows pas mis en pause si l’option est coupée ; priorité du jeu jamais touchée'); await e.boost(false);
    b.store.set('boost', null);
    const b2 = fakeBackend(false), e2 = createEngine(b2); psLog.length = 0; await e2.boost(true);
    ok(!psLog.some(([n]) => n === 'wlanScan'), 'aucune commande Wi-Fi (netsh) : bloquait le téléchargement dans Chrome'); await e2.boost(false);
    procsExtra = [];
  }
  console.log('Rapport de partie');
  {
    const SR = require('../src/shared/session-report.js');
    const mk = (n, f) => Array.from({ length: n }, (_, i) => Object.assign({ t: i * 5000 }, f(i)));
    eq(SR.report(mk(10, () => ({ cpu: 30, core: 50, ram: 50, gpu: 99 }))).verdicts[0].id, 'short', 'partie de moins de 2 min : pas de verdict');
    eq(SR.report(mk(60, () => ({ cpu: 30, core: 60, ram: 50, gpu: 97 }))).verdicts[0].id, 'gpu', 'carte graphique à fond : elle limite');
    eq(SR.report(mk(60, () => ({ cpu: 45, core: 96, ram: 50, gpu: 55 }))).verdicts[0].id, 'cpu', 'carte graphique à 55 % et un cœur saturé : le processeur limite');
    eq(SR.report(mk(60, () => ({ cpu: 20, core: 40, ram: 50, gpu: 45 }))).verdicts[0].id, 'cap', 'rien à fond : limite d’images');
    const rr = SR.report(mk(60, () => ({ cpu: 30, core: 60, ram: 93, gpu: 97, vram: 98 })));
    ok(rr.verdicts.some(v => v.id === 'ram') && rr.verdicts.some(v => v.id === 'vram'), 'mémoire vive et vidéo saturées signalées');
    // batterie, puce intégrée, courbe
    const fpsI = { fps: { fps: 100, low1: 70, med: 100, frames: 30000, long: 3, pause: 0 } };
    const rb = SR.report(mk(60, i => ({ cpu: 40, core: 60, ram: 50, gpu: 97, bat: 1, lim: 60 })));
    ok(rb.verdicts[0].id === 'bat' && rb.verdicts[1].id === 'gpu' && !rb.verdicts.some(v => v.id === 'thr'), 'sur batterie : dit en premier, bridage non répété');
    ok(!SR.report(mk(60, i => ({ cpu: 40, core: 60, ram: 50, gpu: 97, bat: i < 6 ? 1 : 0 }))).verdicts.some(v => v.id === 'bat'), 'batterie quelques instants : rien');
    const ch = (gus, gpu) => SR.report(mk(60, i => Object.assign({ cpu: 40, core: 60, ram: 50 }, i % 3 === 0 ? { gpu } : i % 3 === 1 ? { gus } : {}))).verdicts.map(v => v.id);
    ok(ch(2, 95)[0] === 'chip' && !ch(2, 95).includes('gpu') && ch(95, 96)[0] === 'gpu' && !ch(3, 20).includes('chip'), 'jeu sur la puce intégrée : carte NVIDIA inactive et autre puce chargée');
    const rc = SR.report(mk(720, i => ({ cpu: 40, core: 60, ram: 50, gpu: 97, fps: i < 360 ? 100 : 60, lg: i === 100 ? 2 : 0, off: i >= 500 && i < 600 ? 1 : undefined })), fpsI).c;
    ok(rc && rc.f.length === 72 && rc.s.length === 72 && rc.f[5] === 100 && rc.f[70] === 60 && rc.s.reduce((x, y) => x + y) === 2 && Math.abs(rc.d * 72 - 619 * 5000) < 200, 'courbe : 72 points, saccades placées, jeu réduit exclu ' + (rc && rc.d * 72));
    ok(!SR.report(mk(60, () => ({ cpu: 40, core: 60, ram: 50, gpu: 97 }))).c, 'sans mesure des FPS : pas de courbe');
    // enregistreur : démarre avec le Boost, s'arrête avec lui, carte graphique en priorité basse
    let bs = null, rep = null; const calls = [];
    const fakeEng = { boostState: () => bs, boostConfig: () => ({ report: true }) };
    const RealNow = Date.now; let skew = 0; Date.now = () => RealNow() + skew; // parties de plus de 2 minutes sans attendre
    const long = r => { for (let i = 0; i < 12; i++) { skew += 14000; r._tick(); } };
    const rec = require('../src/main/session.js').create({ engine: fakeEng, onBattery: () => true, ps: async (n, p, o) => { calls.push([n, o]); return { gpu: 90, vu: 4, vt: 8 }; }, gameName: () => 'Jeu', onReport: r => { rep = r; }, gpuEvery: 0 });
    rec._tick(); ok(!rec._sess(), 'aucune mesure sans Boost');
    bs = { at: 1 }; rec._tick(); rec._tick(); await new Promise(r => setTimeout(r, 5)); rec._tick(); rec._tick();
    ok(rec._sess() && rec._sess().samples.length >= 2, 'mesures pendant le Boost');
    ok(calls.length && calls.every(([n, o]) => n === 'gpuLite' && o && o.low), 'carte graphique lue en priorité basse');
    ok(rec._sess().samples.some(x => x.gpu === 90 && x.vram === 50), 'utilisation et mémoire vidéo enregistrées');
    bs = null; rec._tick(); ok(!rep && !rec._sess(), 'partie de moins de 2 minutes : pas de rapport');
    bs = { at: 2 }; rec._tick(); long(rec); bs = null; rec._tick(); ok(rep && rep.game === 'Jeu' && !rec._sess() && rep.verdicts[0].id === 'bat', 'rapport produit à la fin du Boost, batterie notée');
    const e = createEngine(fakeBackend(true)); e.addSession(rep); e.addSession({ at: 1, dur: 5000, verdicts: [{ id: 'short', t: 'x' }] }); eq(e.sessions().length, 1, 'rapport gardé sur le PC, anciens rapports trop courts masqués');
    eq(SR.report(mk(60, () => ({ cpu: 40, core: 75, ram: 50, gpu: 62 }))).verdicts[0].id, 'cpu', 'cœur à 75 % (fil principal qui change de cœur) et carte graphique à 62 % : le processeur limite');
    eq(SR.report(mk(60, () => ({ cpu: 25, core: 50, ram: 50, gpu: 50 }))).verdicts[0].id, 'cap', 'tout peu chargé : limite d’images');
    // seulement pendant le jeu + carte graphique par un seul PowerShell en priorité basse
    let bs2 = null, game = '', rep2 = null, opened = 0, closed = 0, push = null;
    const rec2 = require('../src/main/session.js').create({ engine: { boostState: () => bs2, boostConfig: () => ({ report: true }) }, ps: async () => { throw new Error('pas de lancement répété'); },
      stream: (n, p, d, e) => { opened++; ok(n === 'gpuLoop' && p.pp > 0, 'lecture continue de la carte graphique'); push = d; return { stop() { closed++; if (e) e(); } }; }, gameName: () => game, onReport: r => { rep2 = r; } });
    bs2 = { at: 5 }; rec2._tick(); rec2._tick(); rec2._tick();
    ok(rec2._sess().samples.length === 0 && opened === 0, 'Boost sans jeu lancé : rien n’est mesuré');
    game = 'Jeu2'; for (let i = 0; i < 4; i++) { rec2._tick(); if (push) push({ gpu: 80, vu: 1, vt: 2 }); await new Promise(r => setTimeout(r, 2)); }
    ok(opened === 1 && rec2._sess().samples.length >= 2 && rec2._sess().samples.some(x => x.gpu === 80), 'jeu lancé : mesures, un seul PowerShell pour la partie');
    long(rec2); game = ''; rec2._tick(); ok(closed === 1 && !rec2._gpu(), 'jeu fermé : lecture de la carte graphique arrêtée');
    bs2 = null; rec2._tick(); ok(rep2 && rep2.game === 'Jeu2', 'rapport de la partie');
    let bs3 = { at: 1 }, rep3 = 0; const rec3 = require('../src/main/session.js').create({ engine: { boostState: () => bs3, boostConfig: () => ({ report: true }) }, ps: async () => null, gameName: () => '', onReport: () => { rep3++; } });
    rec3._tick(); rec3._tick(); rec3._tick(); bs3 = null; rec3._tick(); eq(rep3, 0, 'Boost sans jeu détecté : pas de rapport trompeur'); Date.now = RealNow;
    ok(/while\(\$true\)/.test(PS.S.gpuLoop) && /Get-Process -Id \$P\.pp/.test(PS.S.gpuLoop) && /Start-Sleep -Seconds 15/.test(PS.S.gpuLoop), 'lecture continue : toutes les 15 s, arrêt si l’app disparaît');
    ok(/os\.constants\.priority\.PRIORITY_LOW/.test(fs.readFileSync(path.join(__dirname, '../src/main/backend-win.js'), 'utf8').split('function psStream')[1].split('function create')[0]) && /psStream\(n, p, d, e, \{ low: true \}\)/.test(fs.readFileSync(path.join(__dirname, '../src/main/main.js'), 'utf8')), 'lecture continue en priorité basse');
    ok(e.boostConfig().report === false, 'rapport de partie désactivé par défaut');
    ok(/Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine/.test(PS.build('gpuLite')) && !/Set-|Remove-|New-/.test(PS.build('gpuLite').split('function sumDirs').pop().split('\n').slice(1).join('\n')), 'lecture carte graphique : lecture seule');
  }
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
  await E.boost(false);
  memFree = 1; r = await E.boost(true); ok(r.state.lowMem && r.steps.some(s => /Mémoire faible/.test(s)), 'mémoire faible : alerte');
  await E.boost(false); memFree = 8;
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

  { // disques : seulement ce qui sert au type et au format
    { console.log('Écrans'); const X = require('../src/shared/hardware.js').screens, M = [{ name: 'PL2083H', inch: 19 }, { name: 'Odyssey G60SD', inch: 27 }], r = (...a) => X(...a).map(m => m.off ? 'éteint' : m.w ? m.w + 'x' + m.h + '@' + m.hz : '?').join(' ');
      eq(r(M, [{ name: 'Odyssey G60SD', w: 2560, h: 1440, hz: 359 }], [{ w: 2560, h: 1440, hz: 360 }]), 'éteint 2560x1440@360', 'un seul écran allumé : sa définition n’est jamais donnée à l’autre');
      eq(r(M, [{ name: 'Odyssey G60SD', w: 2561, h: 1439, hz: 359.98 }, { name: 'PL2083H', w: 1600, h: 900, hz: 59 }], []), '1600x900@60 2560x1440@360', 'associés par le nom, pas par l’ordre ; arrondis de l’échelle corrigés');
      eq(r(M, [{ name: 'Odyssey G60SD', w: 2560, h: 1440, hz: 360 }, { name: '', w: 1600, h: 900, hz: 60 }], []), '1600x900@60 2560x1440@360', 'nom absent : le dernier écran prend la dernière définition');
      eq(r(M, [], [{ w: 2560, h: 1440, hz: 360 }]), '? ?', 'rien de sûr : rien d’affiché'); eq(r([{ name: '', inch: 15 }], [{ name: '', w: 1920, h: 1080, hz: 143 }]), '1920x1080@144', 'portable'); eq(r([], [], [], { w: 1024, h: 768, hz: 64 }), '1024x768@64', 'machine virtuelle'); eq(r([{ name: 'A' }, { name: 'A' }], [{ name: 'A', w: 1920, h: 1080, hz: 60 }, { name: 'A', w: 2560, h: 1440, hz: 144 }]), '1920x1080@60 2560x1440@144', 'deux écrans du même modèle'); }
    console.log('Disques'); const HW = require('../src/shared/hardware.js'), v = o => Object.assign({ size: 1e12, fs: 'NTFS', ph: 'Healthy', op: 'OK', bus: 'SATA' }, o), k = o => { const r = HW.diskOps(v(o)); return [r.opt, r.check, r.fix].join('/'); };
    eq([k({ media: 'SSD' }), k({ media: 'HDD' }), k({ media: 'Unspecified', bus: 'RAID' }), k({ media: 'HDD', fs: 'exFAT' }), k({ media: 'SSD', fs: 'ReFS' }), k({ media: 'SSD', fs: 'exFAT', bus: 'USB' }), k({ media: 'HDD', fs: 'FAT32' })],
      ['trim/scan/false', 'defrag/scan/false', 'auto/scan/false', '/read/false', 'trim//false', 'trim/read/false', 'defrag/read/false'], 'actions selon SSD, disque dur, RAID, exFAT, ReFS, USB, FAT32');
    eq([k({ media: 'HDD', op: 'Spot Fix Needed' }), k({ media: 'HDD', ph: 'Warning' }), k({ media: 'SSD', size: 0 }), k({ media: 'SSD', fs: 'RAW' })], ['/scan/true', '/scan/false', '//false', '//false'], 'à réparer, en panne, verrouillé : pas d’optimisation');
    const b = fakeBackend(true), cons = []; let tr = { ok: true }; b.console = async c => { cons.push(c); }; const ps0 = b.ps; b.ps = async (n, p) => (n === 'volTrim' ? tr : ps0 ? ps0(n, p) : null); const e = createEngine(b);
    await e.volAction('D', 'optimize', v({ media: 'HDD' })); await e.volAction('D', 'check', v({ media: 'HDD' })); await e.volAction('G', 'check', v({ media: 'SSD', fs: 'exFAT' })); await e.volAction('E', 'fix', v({ media: 'SSD', op: 'Spot Fix Needed' })); await e.volAction('I', 'optimize', v({ media: '' }));
    eq(cons, ['defrag D: /O /U /V', 'chkdsk D: /scan', 'chkdsk G:', 'chkdsk E: /spotfix', 'defrag I: /O /U /V'], 'commandes');
    eq((await e.volAction('C', 'optimize', v({ media: 'SSD' }))).msg, 'TRIM effectué.', 'TRIM'); tr = { ok: false, no: true, msg: 'x' }; ok(/USB ne transmet pas/.test((await e.volAction('G', 'optimize', v({ media: 'SSD', bus: 'USB' }))).msg), 'TRIM impossible en USB : dit clairement');
    for (const [kd, o] of [['defrag', { media: 'SSD' }], ['fix', { media: 'SSD' }], ['optimize', { media: 'HDD', ph: 'Unhealthy' }], ['check', { media: 'SSD', fs: 'ReFS' }]]) { let err = ''; try { await e.volAction('D', kd, v(o)); } catch (x) { err = x.message; } ok(/impossible/.test(err), 'refusé : ' + kd + ' ' + JSON.stringify(o)); }
    let er = ''; try { await e.volAction('D: & calc', 'check', v({ media: 'HDD' })); } catch (x) { er = x.message; } ok(/invalide/.test(er), 'lettre de lecteur vérifiée');
  }
  console.log('Profil d’origine et valeurs Windows');
  const b3 = fakeBackend(true), E3 = createEngine(b3);
  b3.R['HKCU\\Control Panel\\Desktop|MenuShowDelay'] = { type: 'REG_SZ', data: '200' };
  b3.svc.MapsBroker = 3;
  await E3.snapshot();
  await E3.apply(C.PRESETS[3].values ? Object.keys(C.PRESETS[3].values).map(id => ({ id, value: C.PRESETS[3].values[id] })) : []); await E3.apply([{ id: 'telemetry', value: true }]);
  ok(b3.getPlan() !== C.POWER.balanced && b3.svc.DiagTrack === 4, 'profil Compétitif et télémétrie appliqués');
  let rr = await E3.restoreOriginal();
  ok(rr.ok && !rr.partial, 'restauration complète');
  eq(b3.R['HKCU\\Control Panel\\Desktop|MenuShowDelay'], { type: 'REG_SZ', data: '200' }, 'valeur personnelle d’origine retrouvée (200, pas 400)');
  eq([b3.getPlan(), b3.svc.DiagTrack], [C.POWER.balanced, 2], 'alimentation et service d’origine');
  ok(!b3.R['HKCU\\System\\GameConfigStore|GameDVR_Enabled'], 'valeur absente à l’origine supprimée');
  const st3 = await E3.states();
  ok(C.TWEAKS.filter(t => t.kind === 'toggle' && t.id !== 'gameMode' && t.id !== 'hibernate' && t.sub !== 'services' && !t.lazy).every(t => st3[t.id] === false), 'plus aucune optimisation active');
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
  ok(/\$env:ZL_P/.test(PS.build('volTrim', { l: 'C' })) && !/base64/i.test(PS.build('volTrim', { l: 'C' })), 'paramètres en JSON clair (variable ZL_P), sans base64');
  ok(JSON.parse(PS.envFor({ a: 'é"' }).ZL_P).a === 'é"', 'variable ZL_P = JSON');

  console.log('Services (onglet)');
  const SV = C.TWEAKS.filter(t => t.sub === 'services');
  ok(SV.length >= 20, 'services listés (' + SV.length + ')');
  // Réglages retirés (sans effet en jeu) : jamais affichés ni dans les profils ; DNS et registre jamais conseillés
  for (const id of ['gamesPriority', 'sysResp', 'netThrottle', 'svcExtra', 'powerThrottling', 'svc_XblAuthManager', 'svc_XblGameSave', 'svc_XboxNetApiSvc']) { ok(!C.byId(id) && C.RETIRED.some(t => t.id === id), 'réglage retiré : ' + id); ok(C.PRESETS.every(p => !(id in p.values)), 'absent des profils : ' + id); }
  ok(C.PRESETS.every(p => !('dns' in p.values) && !('pagefile' in p.values)), 'DNS et fichier d’échange jamais dans les profils');
  { // fonctions retirées en 1.1.15 : plus aucune trace dans l'app, hors du tableau qui sert à remettre les valeurs d'origine
    const rs = f => fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), app = rs('renderer/app.js'), all = app + rs('main/ps-scripts.js') + rs('main/main.js') + rs('renderer/mock-api.js');
    ok(!/regScan|regFix|arpClear|arpcache|thumbClean|thumbScan/.test(all), 'réparation du registre, cache ARP et nettoyage des miniatures retirés');
    ok(!/powerThrottling|'prio'/.test(app), 'bridage d’énergie et priorité haute absents de l’interface');
    ok(!['regScan', 'arpClear', 'thumbClean', 'winsock', 'ipReset'].some(id => C.ACTIONS.some(a => a.id === id)) && ['iconCache', 'netReset'].every(id => C.ACTIONS.some(a => a.id === id && a.confirm)), 'une réparation pour les icônes, une pour la connexion, avec confirmation');
    ok(C.exeTweaks('C:\\J\\a.exe').length === 2 && C.exeRetired('exe:prio:C:\\J\\a.exe').ops[0].k.endsWith('\\a.exe\\PerfOptions') && C.exeRetired('exe:gpu:C:\\J\\a.exe') === null, 'réglages par jeu : carte graphique et plein écran');
  }
  for (const t of SV) { ok(t.handler === 'svc' && t.admin && t.services.length === 1 && t.svcDefault[t.services[0]], 'service bien défini ' + t.id); { const no = t.warn || t.id === 'svc_WerSvc'; ok(no ? !t.q : C.SVC_Q[t.q], (no ? 'jamais proposé par le tri (peut casser des jeux, ou rien à gagner) ' : 'usage proposé pour ') + t.id); }; ok(!/WSearch|SysMain|Winmgmt|RpcSs|Dhcp|Dnscache|EventLog|BFE|mpssvc|WinDefend|wuauserv|AudioSrv|Schedule|CryptSvc|LanmanWorkstation|nsi|Netman|WlanSvc|Power|PlugPlay/.test(t.services[0]), 'service sensible exclu ' + t.id); }
  for (const k in C.SVC_Q) { ok(SV.some(t => t.q === k) && C.SVC_Q[k].use && C.SVC_Q[k].d && !C.SVC_Q[k].hw === !C.SVC_Q[k].one, 'usage complet et utilisé ' + k); if (C.SVC_Q[k].hw) ok(['printer', 'scanner', 'bluetooth', 'biometric', 'smartcard', 'sensor'].includes(C.SVC_Q[k].hw), 'indice matériel ' + k); }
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

  console.log('Mise à jour depuis une version qui avait les fonctions retirées');
  {
    const PT = 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power\\PowerThrottling|PowerThrottlingOff', J1 = 'exe:prio:C:\\Jeux\\jeu.exe', J2 = 'exe:prio:D:\\Copie\\jeu.exe', J3 = 'exe:prio:C:\\Jeux\\autre.exe';
    const kv = id => { const o = C.exeRetired(id).ops[0]; return [o.k, o.n]; }, key = id => kv(id).join('|');
    const old = adm => { const b = fakeBackend(adm), hi = { type: 'REG_DWORD', data: 3 };
      b.R[PT] = { type: 'REG_DWORD', data: 1 }; b.R[key(J1)] = { ...hi }; b.R[key(J3)] = { ...hi };
      Object.assign(b.svc, { XblAuthManager: 4, XblGameSave: 4, XboxNetApiSvc: 4 }); Object.assign(b.runSt, { XblAuthManager: 0, XblGameSave: 0, XboxNetApiSvc: 0 });
      const o = id => { const [k, n] = kv(id); return { k, n }; };
      b.store.set('backups', { powerThrottling: { at: 1, ops: [{ k: PT.split('|')[0], n: 'PowerThrottlingOff', prev: null }] }, gameMode: { at: 1, ops: [] },
        svc_XblAuthManager: { at: 1, svc: { XblAuthManager: 'demand' }, run: { XblAuthManager: true } }, svc_XblGameSave: { at: 1, svc: { XblGameSave: 'demand' }, run: { XblGameSave: false } },
        [J1]: { at: 2, ops: [{ ...o(J1), prev: null }] }, [J2]: { at: 3, ops: [{ ...o(J2), prev: hi }] }, [J3]: { at: 4, ops: [{ ...o(J3), prev: { type: 'REG_DWORD', data: 6 } }] } });
      return b; };
    const b = old(false), e = createEngine(b), w = await e.retireOld();
    ok(w.done.length === 0 && w.wait.length === 6 && b.R[PT].data === 1 && b.svc.XblGameSave === 4, 'sans droits admin : rien touché, tout reste en attente ' + JSON.stringify(w));
    eq(e.retired(true).wait.length, 6, 'l’interface sait ce qui attend');
    const b2 = old(true), e2 = createEngine(b2), d = await e2.retireOld();
    ok(d.done.length === 6 && !d.wait.length, 'en admin : tout est rétabli ' + JSON.stringify(d));
    ok(!b2.R[PT], 'bridage d’énergie : valeur d’origine (absente)');
    ok(b2.svc.XblAuthManager === 3 && b2.svc.XblGameSave === 3 && b2.runSt.XblAuthManager === 1 && b2.runSt.XblGameSave === 0, 'services Xbox revenus en manuel, relancés seulement s’ils tournaient');
    ok(b2.svc.XboxNetApiSvc === 4, 'service coupé par quelqu’un d’autre que ZeroLag : laissé tel quel');
    ok(!b2.R[key(J1)] && b2.R[key(J3)].data === 6, 'priorité haute : retirée, valeur antérieure retrouvée, même avec deux jeux du même nom');
    eq(Object.keys(b2.store.get('backups')), ['gameMode'], 'les autres sauvegardes restent');
    ok(e2.retired(true).done.length === 6 && e2.retired(true).done.length === 0, 'annoncé une seule fois');
    ok((b2.store.get('history') || []).filter(h => /fonction retirée/.test(h.what)).length === 6, 'inscrit dans l’historique');
    eq(await e2.retireOld(), { done: [], wait: [] }, 'deuxième ouverture : plus rien à faire');
    // « Restaurer mon PC d'origine » et « Valeurs par défaut » avant le retour automatique : la priorité haute est défaite aussi
    const b3 = old(true); b3.R[key(J3)] = undefined; const e3 = createEngine(b3); await e3.windowsDefaults(); ok(!b3.R[key(J1)] && !b3.R[PT] && b3.svc.XblAuthManager === 3, 'valeurs par défaut de Windows : fonctions retirées comprises');
  }
  console.log('Ajouts 1.1.15');
  {
    const b = fakeBackend(false), e = createEngine(b), A = 'HKCU\\Control Panel\\Accessibility\\';
    b.R[A + 'StickyKeys|Flags'] = { type: 'REG_SZ', data: '511' }; b.R[A + 'ToggleKeys|Flags'] = { type: 'REG_SZ', data: '62' }; // touches rémanentes en service : elles le restent
    ok((await e.states(['stickyKeys'])).stickyKeys === false, 'raccourci des touches rémanentes actif au départ');
    await e.apply([{ id: 'stickyKeys', value: true }]);
    ok(b.R[A + 'StickyKeys|Flags'].data === '507' && b.R[A + 'ToggleKeys|Flags'].data === '58' && b.R[A + 'Keyboard Response|Flags'].data === '122', 'seul le raccourci est coupé ' + JSON.stringify(b.R));
    ok((await e.states(['stickyKeys'])).stickyKeys === true, 'reconnu actif');
    await e.apply([{ id: 'stickyKeys', value: false }]);
    ok(b.R[A + 'StickyKeys|Flags'].data === '511' && !b.R[A + 'Keyboard Response|Flags'], 'retour à l’identique');
    const D = 'HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences|DirectXUserGlobalSettings'; b.R[D] = { type: 'REG_SZ', data: 'VRROptimizeEnable=0;AutoHDREnable=1;' };
    await e.apply([{ id: 'windowedOpt', value: true }, { id: 'vrrWindow', value: true }]); const s = await e.states(['windowedOpt', 'vrrWindow']);
    ok(s.windowedOpt === true && s.vrrWindow === true && /AutoHDREnable=1;/.test(b.R[D].data) && /VRROptimizeEnable=1;/.test(b.R[D].data), 'fréquence variable : même entrée que les jeux fenêtrés, sans rien perdre ' + b.R[D].data);
    await e.apply([{ id: 'vrrWindow', value: false }]); ok(/VRROptimizeEnable=0;/.test(b.R[D].data) && /SwapEffectUpgradeEnable=1;/.test(b.R[D].data), 'annulée seule');
    ok(['stickyKeys', 'vrrWindow'].every(id => !C.byId(id).admin && !C.byId(id).gain.f && !C.byId(id).gain.l) && C.PRESETS.every(p => !('vrrWindow' in p.values)), 'sans gain annoncé ; fréquence variable au choix, hors des profils');
    eq(C.PRESETS.map(p => p.values.stickyKeys), [false, true, true, true], 'touches rémanentes coupées dès Équilibré');
    { const [eco, eq2, pf, cp] = C.PRESETS.map(p => p.values), k = Object.keys; ok(k(eq2).every(i => i in pf) && k(pf).every(i => i in cp) && k(cp).every(i => i in eco), 'profils cumulatifs, tous annulés par « Windows »');
      ok(k(eq2).every(i => !C.COSTS[i] || i === 'powerPlan') && eq2.powerPlan === 0, '« Sans inconvénient » : aucune contrepartie dans Équilibré'); ok(['telemetry', 'hibernate', 'vrrWindow'].every(i => !(i in cp)), 'télémétrie (succès Xbox), veille prolongée et fréquence variable hors profils'); ok(k(C.COSTS).every(i => i in cp), 'contreparties : réglages des profils seulement'); }
    const G = require('../src/main/gputemp'), q = (f, x) => '==NVSMI LOG==\r\n\r\nAttached GPUs : 1\r\nGPU 00000000:01:00.0\r\n    FB Memory Usage\r\n        Total                             : ' + f + ' MiB\r\n        Reserved                          : 300 MiB\r\n    BAR1 Memory Usage\r\n        Total                             : ' + x + ' MiB\r\n        Used                              : 1 MiB\r\n';
    ok(G.parseBar(q(12282, 16384)).on === true && G.parseBar(q(12282, 256)).on === false && G.parseBar('N/A') === null, 'Resizable BAR lu dans nvidia-smi');
    const b4 = fakeBackend(true); const seen = []; const run0 = b4.run; b4.run = async (f, a) => { if (f === 'netsh.exe') { seen.push(a.join(' ')); return { code: a[0] === 'int' ? 1 : 0, out: '' }; } return run0(f, a); };
    { const L = C.ACTIONS.filter(x => x.sub === 'reparation' && !x.hidden), g = [...new Set(L.map(x => x.group))]; eq(g.map(n => L.filter(x => x.group === n).length), [3, 3, 3], 'Réparation : trois rangées de trois'); ok(L.every(x => x.group && x.desc && (!x.more || C.ACTIONS.some(y => y.id === x.more.id))), 'chaque outil complet');
      ok(L.filter(x => /explorer|iconCache|audioReset|ipRenew|netReset/.test(x.id)).every(x => x.confirm), 'confirmation avant de couper le bureau, le son ou la connexion');
      const b6 = fakeBackend(true), con = []; let sent; b6.console = async c => { con.push(c); }; b6.ps = async (n, p) => { sent = [n, p]; return { ok: true }; }; const e6 = createEngine(b6); await e6.action('winRepair'); await e6.action('restorePoint'); eq([con, sent], [['"DISM /Online /Cleanup-Image /RestoreHealth & sfc /scannow"'], ['restorePoint', { force: 1 }]], 'DISM puis SFC dans une seule fenêtre ; point de restauration demandé');
      const b7 = fakeBackend(false); b7.run = async () => ({ code: 1, out: '' }); eq((await createEngine(b7).action('flushDns')).code, 'ADMIN', 'refus de Windows sans administrateur : dit clairement'); }
    const r = await createEngine(b4).action('netReset'); ok(r.ok && /Redémarrez/.test(r.msg) && seen.join('|') === 'winsock reset|int ip reset', 'réinitialisation de la connexion : les deux étapes, erreur sans gravité de la seconde ignorée ' + JSON.stringify(seen));
  }
  console.log('Audit : inutiles en jeu retirés');
  {
    ok(C.CLEAN_DEF.join() === 'tempClean,pkgClean,wuClean,werClean' && C.CLEAN_DEF.every(id => C.ACTIONS.some(a => a.id === id && a.scan && !a.confirm)), 'nettoyage d’origine : sans corbeille, navigateurs ni shaders');
    // Nettoyage : tailles annoncées = ce qui sera supprimé, et garde-fous de Windows Update
    { const PS = require('../src/main/ps-scripts'), z = n => PS.build(n), L = ['temp', 'shader', 'wer', 'pkg'];
      ok(L.every(k => new RegExp('tot @\\(' + k + 'L\\)').test(z(k + 'Scan')) && new RegExp('clean @\\(' + k + 'L\\)').test(z(k + 'Clean'))), 'même liste pour mesurer et pour supprimer');
      ok(!/function (del|rm|rd|ri|cp|mv|sc|sl|cat|kill|sort|where|select)\(/.test(z('tempClean')), 'aucune fonction au nom d’un raccourci de PowerShell');
      ok(/olds \$d 24 \$b/.test(z('tempScan')) && /olds \$x 720/.test(z('werScan')) && /DisplayDriver'\) 168/.test(z('pkgScan')), '24 h pour les temporaires, 30 jours pour les rapports, une semaine pour les pilotes');
      ok(!/Installer2|ProgramData|DriverStore|chipset/i.test(PS.build('pkgClean').split('function pkgL')[1].split('\n')[0]), 'installateurs : jamais les dossiers du pilote installé');
      const wu = PS.S.wuClean; ok(/^\$k=\[string\]\(wuHold\); if\(\$k\)\{ J @\{ok=\$false/.test(wu) && !/bits/i.test(wu) && /if\(\$on\)\{ Start-Service/.test(wu), 'Windows Update : rien pendant une installation, service relancé seulement s’il tournait');
      ok(/\$Recycle\.Bin\\'\+\$u/.test(z('recycleScan')) && /Fixed\|Removable/.test(z('recycleScan')), 'corbeille : la vôtre seulement, pas les lecteurs réseau');
      ok(!/function olds/.test(z('sysinfo')) && z('wuClean').length < 9000, 'fonctions du nettoyage absentes des autres scripts'); }
    ok(C.ACTIONS.find(a => a.id === 'shaderClean').repairOnly, 'shaders : dépannage seulement');
    ok(['menuDelay', 'tipsAds'].every(id => C.byId(id).comfort && !C.byId(id).gain.f && !C.byId(id).gain.l && !C.byId(id).gain.r), 'confort : aucun gain annoncé en jeu');
    const app = fs.readFileSync(path.join(__dirname, '../src/renderer/app.js'), 'utf8'), mn = fs.readFileSync(path.join(__dirname, '../src/main/main.js'), 'utf8');
    ok(!/recycle\.filter|const recycle =/.test(app) && /id: 'bin', info: true/.test(app), 'corbeille jamais ajoutée d’office au nettoyage');
    ok(/!a\.repairOnly && \(S\.info\.admin/.test(app) && /!a\.repairOnly && \(backend\.isAdmin/.test(mn), 'shaders jamais dans « Tout nettoyer » ni le nettoyage rapide');
    const b = fakeBackend(true), e = createEngine(b); const t = C.RETIRED.find(x => x.id === 'svcExtra');
    b.svc.MapsBroker = 4; b.store.set('backups', { svcExtra: { at: 1, svc: { MapsBroker: 'auto', RetailDemo: null, Fax: null } } });
    eq((await e.retireOld()).done.length, 1, 'services inutiles : retirés sur un PC qui les avait coupés');
    ok(b.svc.MapsBroker === 2 && !(e.backups ? e.backups() : b.store.get('backups'))['svcExtra'], 'service d’origine rétabli' + JSON.stringify(b.svc.MapsBroker)); void t;
  }
  console.log('Moniteur continu, alertes légères, lectures en parallèle');
  {
    const fb = fakeBackend(true); let started = 0, stopped = 0, pp = 0;
    fb.psStream = (name, p, onData, onEnd) => { started++; pp = name === 'monitorLoop' ? p.pp : -1; const t = setInterval(() => onData(MON), 20); return { stop() { clearInterval(t); stopped++; if (onEnd) onEnd(); } }; };
    const e = createEngine(fb);
    const m1 = await e.monitor(), m2 = await e.monitor();
    ok(m1 && m1.apps.length && m2 && started === 1, 'moniteur : un seul PowerShell pour toutes les mesures (' + started + ')');
    ok(pp > 0, 'moniteur : le PowerShell connaît l’app (s’arrête si elle disparaît)');
    { let last = 0, dup = 0; const t = Date.now(); for (let i = 0; i < 6; i++) { const m = await e.monitor(last); if (m.sample <= last) dup++; last = m.sample; } ok(!dup && Date.now() - t < 1500 && Date.now() - t > 60, 'moniteur : chaque réponse apporte une mesure nouvelle, dès qu’elle existe'); }
    e.monStop(); ok(stopped === 1, 'moniteur : mesure arrêtée');
    await e.monitor(); ok(started === 2, 'moniteur : relancé à la réouverture'); e.monStop();
    ok(/while\(\$true\)/.test(PS.build('monitorLoop', { pp: 1 })) && /Get-Process -Id \$P\.pp/.test(PS.S.monitorLoop) && /TotalMinutes -gt 15/.test(PS.S.monitorLoop), 'moniteur continu : arrêt automatique prévu');
    { // Un raccourci de PowerShell passe avant une fonction du même nom (« rd » = effacer) : aucune fonction des scripts ne porte un de ces noms
      const AL = 'ac asnp cat cd cfs chdir clc clear clhy cli clp cls clv cnsn compare copy cp cpi cpp curl cvpa dbp del diff dir dnsn ebp echo epal epcsv epsn erase etsn exsn fc fhx fl foreach ft fw gal gbp gc gcb gci gcm gcs gdr ghy gi gjb gl gm gmo gp gps gpv group gsn gsnp gsv gtz gu gv gwmi h history icm iex ihy ii ipal ipcsv ipmo ipsn irm ise iwmi iwr kill lp ls man md measure mi mount move mp mv nal ndr ni nmo npssc nsn nv ogv oh popd ps pushd pwd r rbp rcjb rcsn rd rdr ren ri rjb rm rmdir rmo rni rnp rp rsn rsnp rujb rv rvpa rwmi sajb sal saps sasv sbp sc scb select set shcm si sl sleep sls sort sp spjb spps spsv start sujb sv swmi tee trcm type wget where wjb write'.split(' ');
      const bad = [...new Set(Object.values(PS.S).concat(PS.PRE).flatMap(x => [...String(x).matchAll(/function\s+([\w-]+)/gi)].map(m => m[1].toLowerCase())))].filter(n => AL.includes(n)); ok(!bad.length, 'scripts : aucune fonction ne porte le nom d’un raccourci de PowerShell ' + bad); }
    for (const n of ['monitorLoop', 'gpuQuickLoop']) { const x = PS.S[n], i = x.indexOf('ReadCategory'), j = x.indexOf('Get-CimInstance'); ok(i > 0 && j > i && !/@@|undefined/.test(x) && /-gt \d+\)\{ break \}/.test(x), n + ' : lecture directe d’abord, WMI en secours seulement'); }
    { const mn = fs.readFileSync(path.join(__dirname, '../src/main/main.js'), 'utf8'), q = new Function('ELEVATED', 'opened', 'uiCache', 'return ' + mn.match(/const q = (.*?);\r?\n/)[1]);
      ok(!q(false, 0, {}) && q(true, 0, {}).reload && q(true, 1, { states: 1 }).nointro && q(false, 1, { states: 1 }).nointro && q(false, 1, {}).reload, 'ouverture : l’intro n’est retirée d’avance que si les données sont déjà là (relance en administrateur : intro d’abord)'); }
    ok(!/Get-CimInstance|Remove-|Set-|Stop-/.test(PS.S.procCpu), 'alertes : lecture légère sans WMI ni modification');
    const fb2 = fakeBackend(true), base = fb2.ps; let low = null;
    fb2.ps = async (n, p, o) => { if (n === 'procCpu') { low = o; return { rx: 0, l: [{ n: 'OneDrive', c: 9, p: 'C:\\OD\\OneDrive.exe' }, { n: 'OneDrive', c: 4, p: '' }, { n: 'svchost', c: 20, p: 'C:\\Windows\\System32\\svchost.exe' }] }; } return base(n, p, o); };
    const a = await createEngine(fb2).procCpu();
    ok(low && low.low, 'alertes : priorité basse pendant le jeu');
    ok(a[0].name === 'svchost' && a[0].sys && a.find(x => x.name === 'OneDrive').cpu === 13, 'alertes : regroupées par application');
    const fb3 = fakeBackend(true), rg = fb3.regGet; let cur = 0, max = 0;
    fb3.regGet = async (k, n) => { cur++; max = Math.max(max, cur); await new Promise(r => setTimeout(r, 2)); cur--; return rg(k, n); };
    const st = await createEngine(fb3).states();
    ok(max > 1 && max <= 6 && Object.keys(st).length === C.TWEAKS.filter(x => x.sub !== 'services' && !x.lazy).length, 'réglages lus en parallèle (' + max + ' à la fois)');
  }
  console.log('\n' + pass + ' réussis, ' + fail + ' échecs');
  if (fail) process.exitCode = 1; // jamais remis à 0 : un échec d’une autre partie resterait invisible
})().catch(e => { console.error(e); process.exit(1); });

/* Détection automatique des jeux (watcher) */
(async () => {
  await new Promise(r => setTimeout(r, 300));
  const W = require('../src/main/watcher');
  let f = 0; const chk = (c, m) => { if (!c) { f++; console.log('  ÉCHEC watcher : ' + m); } };
  chk(W.parseTasklist('"cs2.exe","1","Console","1","10 Ko"\r\n"explorer.exe","2"').has('cs2.exe'), 'lecture tasklist');
  let boost = null, procs = '', notes = [];
  const engine = { settings: () => ({ autoBoost: true }), cachedGames: () => [{ name: 'CS2', exe: 'C:\\G\\cs2.exe' }],
    boostState: () => boost, boost: async on => { boost = on ? { at: 1 } : null; return { ok: true }; } };
  const plays = [];
  const w = W.create({ engine, run: async () => ({ code: 0, out: procs }), notify: t => notes.push(t), onChange: () => {}, minRunMs: 0 });
  { const wo = W.create({ engine: { settings: () => ({ autoBoost: false }), cachedGames: engine.cachedGames, boostState: () => ({ at: 1 }) }, run: async () => ({ code: 0, out: '"cs2.exe","9"' }), notify: () => {}, onChange: () => {}, onTick: p => plays.push(p && p.name), intervalMs: 1e6 });
    wo.start(); await new Promise(r => setTimeout(r, 20)); wo.stop(); chk(plays.join() === 'CS2,' && !wo.playing(), 'jeu en cours signalé à chaque passage, oublié à l’arrêt (' + plays.join() + ')');
    const log = [], A = require('../src/main/awake').create({ start: k => { log.push(k); return 7; }, stop: i => log.push(i) }); A.set(true); A.set(true); chk(A.on(), 'écran gardé allumé'); A.set(false); A.set(false); chk(!A.on() && log.join() === 'prevent-display-sleep,7', 'écran : une demande, rendue une fois ' + log.join()); }
  await w._tick(); chk(!boost, 'pas de jeu → pas de Boost');
  procs = '"cs2.exe","9"'; await w._tick(); chk(boost, 'jeu lancé → Boost auto');
  procs = ''; await w._tick(); chk(!boost, 'jeu fermé → Boost arrêté');
  boost = { at: 2 }; procs = '"cs2.exe","9"'; await w._tick(); procs = ''; await w._tick();
  chk(boost, 'Boost manuel jamais arrêté automatiquement');
  // alertes : application > 10 % sur 2 mesures de suite → une seule notification ; jamais pour le jeu ni Windows
  let mon = { apps: [{ name: 'OneDrive', cpu: 14 }, { name: 'svchost', cpu: 30, sys: true }, { name: 'cs2', cpu: 60 }] };
  const notes2 = [];
  const eng2 = { settings: () => ({ autoBoost: true, bgAlert: true }), cachedGames: () => [{ name: 'CS2', exe: 'C:\\G\\cs2.exe' }], boostState: () => ({ at: 1 }), boost: async () => ({ ok: true }), monitor: async () => mon };
  const w2 = W.create({ engine: eng2, run: async () => ({ code: 0, out: '"cs2.exe","9"' }), notify: (t, x) => notes2.push(x), onChange: () => {} });
  for (let i = 0; i < 12; i++) await w2._tick();
  chk(notes2.length === 1 && /OneDrive/.test(notes2[0]), 'alerte unique pour l’application gourmande (' + notes2.length + ')');
  let monCalls = 0; const notes4 = [];
  const engL = Object.assign({}, eng2, { monitor: async () => { monCalls++; return mon; }, procCpu: async () => mon.apps });
  const wL = W.create({ engine: engL, run: async () => ({ code: 0, out: '"cs2.exe","9"' }), notify: (t, x) => notes4.push(x), onChange: () => {} });
  for (let i = 0; i < 12; i++) await wL._tick();
  chk(notes4.length === 1 && monCalls === 0, 'alertes par lecture légère, jamais le moniteur complet');
  let bsP = { at: 9 }, outP = '"cs2.exe","9"'; const boostCalls = [];
  const engP = { settings: () => ({ autoBoost: false, bgAlert: false }), cachedGames: () => [{ name: 'CS2', exe: 'C:\\G\\cs2.exe' }], boostState: () => bsP, boost: async on => { boostCalls.push(on); return { ok: true }; }, clearGame: () => {} };
  const wP = W.create({ engine: engP, run: async () => ({ code: 0, out: outP }), notify: () => {}, onChange: () => {} });
  await wP._tick(); const pl = wP.playing();
  outP = ''; await wP._tick();
  chk(pl && pl.name === 'CS2' && !wP.playing() && !boostCalls.length && !wP.current(), 'Boost manuel : jeu en cours repéré pour le rapport, sans toucher au Boost');
  // « Jouer » : Boost lié au jeu → arrêté à sa fermeture, même sans Boost automatique ; un simple lanceur (< 1 min) ne l'arrête pas
  let bst = null, pr3 = '';
  const eng3 = { settings: () => ({ autoBoost: false }), cachedGames: () => [], boostState: () => bst, boost: async on => { bst = on ? { at: 1 } : null; return { ok: true }; }, clearGame: () => { if (bst) delete bst.game; }, monitor: async () => null };
  const w3 = W.create({ engine: eng3, run: async () => ({ code: 0, out: pr3 }), notify: () => {}, onChange: () => {}, minRunMs: 0 });
  bst = { at: 1, game: 'rl.exe', gameAt: Date.now() }; await w3._tick(); pr3 = '"rl.exe","5"'; await w3._tick(); pr3 = ''; await w3._tick();
  chk(!bst, 'Jouer : Boost arrêté à la fermeture du jeu');
  const w4 = W.create({ engine: eng3, run: async () => ({ code: 0, out: pr3 }), notify: () => {}, onChange: () => {} });
  bst = { at: 1, game: 'launcher.exe', gameAt: Date.now() }; pr3 = '"launcher.exe","5"'; await w4._tick(); pr3 = ''; await w4._tick();
  chk(bst && !bst.game, 'lanceur fermé en moins d’1 min : Boost conservé (manuel)');
  // Jeu exclu du Boost automatique : lancé → pas de Boost (repéré quand même pour le rapport / la surcouche)
  let bx = null; const engX = { settings: () => ({ autoBoost: true, noAuto: ['cs2.exe'] }), cachedGames: () => [{ name: 'CS2', exe: 'C:\\G\\cs2.exe' }], boostState: () => bx, boost: async on => { bx = on ? { at: 1 } : null; return { ok: true }; } };
  const wX = W.create({ engine: engX, run: async () => ({ code: 0, out: '"cs2.exe","9"' }), notify: () => {}, onChange: () => {}, minRunMs: 0 });
  await wX._tick(); chk(!bx && wX.playing() && wX.playing().name === 'CS2', 'jeu exclu du Boost auto : pas de Boost, jeu repéré');
  // Magasin qui déclare un lanceur (Epic) : le vrai programme du jeu (alt) est reconnu, Boost lancé
  let ba = null; const engA = { settings: () => ({ autoBoost: true }), cachedGames: () => [{ name: 'Fortnite', exe: 'D:\\Epic\\Fortnite\\FortniteGame\\Binaries\\Win64\\FortniteLauncher.exe', alt: ['FortniteClient-Win64-Shipping.exe'] }], boostState: () => ba, boost: async on => { ba = on ? { at: 1 } : null; return { ok: true }; } };
  const wA = W.create({ engine: engA, run: async () => ({ code: 0, out: '"FortniteClient-Win64-Shipping.exe","9"' }), notify: () => {}, onChange: () => {}, minRunMs: 0 });
  await wA._tick(); chk(ba && wA.playing() && wA.playing().exe === 'fortniteclient-win64-shipping.exe', 'lanceur Epic : vrai programme du jeu reconnu (' + JSON.stringify(wA.playing()) + ')');
  // Le lanceur démarre seul, puis le vrai jeu à côté : on passe sur le jeu
  ba = null; let outB = '"FortniteLauncher.exe","8"';
  const wB = W.create({ engine: engA, run: async () => ({ code: 0, out: outB }), notify: () => {}, onChange: () => {}, minRunMs: 0 });
  await wB._tick(); outB += '\n"FortniteClient-Win64-Shipping.exe","9"'; await wB._tick();
  chk(wB.current() && wB.current().exe === 'fortniteclient-win64-shipping.exe', 'lanceur puis jeu : le jeu prend le relais (' + JSON.stringify(wB.current()) + ')');
  console.log(f ? 'watcher : ' + f + ' échec(s)' : 'watcher : 14 réussis');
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
  put(path.join(ch, 'ShaderCache', 'c'), 20); put(path.join(ch, 'Default', 'Service Worker', 'ScriptCache', 'x'), 11); put(path.join(L, 'Microsoft', 'Edge', 'User Data', 'Default', 'Cache', 'x'), 40);
  put(path.join(L, 'Mozilla', 'Firefox', 'Profiles', 'p1', 'cache2', 'e'), 60); put(path.join(R, 'Mozilla', 'Firefox', 'Profiles', 'p1', 'cookies.sqlite'), 8);
  const env = { LOCALAPPDATA: L, APPDATA: R };
  const procs = BRW.parseTasklist('"msedge.exe","12","Console","1","10 Ko"\r\n"explorer.exe","3"');
  ok(procs.has('msedge') && procs.has('explorer'), 'lecture de tasklist');
  const by = r => Object.fromEntries(r.list.map(x => [x.n, x]));
  let r = by(await BRW.scan({ mode: 'cache' }, { env, procs }));
  ok(r.Chrome.bytes === 170 && r.Edge.bytes === 40 && r.Edge.open && r.Firefox.bytes === 60, 'mesure du cache ' + JSON.stringify(r));
  r = await BRW.scan({ mode: 'cache', go: true }, { env, procs });
  ok(r.freed === 230 && fs.existsSync(path.join(ch, 'Default', 'Cache')) && !fs.existsSync(path.join(ch, 'Default', 'Cache', 'a')), 'nettoyage du cache ' + r.freed);
  ok(fs.existsSync(path.join(ch, 'Default', 'History')) && fs.existsSync(path.join(ch, 'Default', 'Network', 'Cookies')), 'cache seul : historique et cookies gardés');
  ok(fs.existsSync(path.join(ch, 'Default', 'Service Worker', 'ScriptCache', 'x')), 'programme des extensions gardé');
  ok(fs.existsSync(path.join(L, 'Microsoft', 'Edge', 'User Data', 'Default', 'Cache', 'x')), 'navigateur ouvert ignoré');
  await BRW.scan({ mode: 'deep', go: true }, { env, procs: new Set() });
  ok(fs.existsSync(path.join(ch, 'Default', 'History')) && fs.existsSync(path.join(ch, 'Default', 'Network', 'Cookies')) && fs.existsSync(path.join(R, 'Mozilla', 'Firefox', 'Profiles', 'p1', 'cookies.sqlite')), 'tout mode demandé = cache seul');
  const app = fs.readFileSync(path.join(__dirname, '../src/main/browsers.js'), 'utf8');
  ok(!/Cookies|History|cookies\.sqlite|Login Data|Local Storage|IndexedDB/.test(app.replace(/\/\*[\s\S]*?\*\//g, '')), 'browsers.js ne nomme aucun fichier de données personnelles');
  ok(fs.existsSync(path.join(ch, 'Default', 'Bookmarks')) && fs.existsSync(path.join(ch, 'Default', 'Login Data')), 'favoris et mots de passe jamais touchés');
  /* Fermeture normale : taskkill sans /F, seulement les navigateurs choisis ; ce qui reste ouvert est signalé. */
  const calls = []; let alive = ['chrome', 'msedge', 'explorer'];
  const run = async (f, a) => { calls.push([f, a]); if (f === 'taskkill.exe') alive = alive.filter(p => p !== 'chrome'); return { out: alive.map(p => '"' + p + '.exe","1"').join('\r\n') }; };
  const c = await BRW.close(['Chrome', 'Edge', 'Inconnu'], { run, sleep: async () => {}, wait: 2000 });
  ok(JSON.stringify(c.closed) === '["Chrome"]' && JSON.stringify(c.left) === '["Edge"]', 'fermeture : restants signalés ' + JSON.stringify(c));
  const tk = calls.filter(x => x[0] === 'taskkill.exe');
  ok(tk.length === 1 && !tk[0][1].some(a => /^\/F$|^\/T$/i.test(a)) && tk[0][1].join(' ') === '/IM chrome.exe /IM msedge.exe', 'fermeture normale, jamais forcée ' + JSON.stringify(tk));
  ok(!/'\/F'|'\/T'/i.test(app), 'browsers.js ne force jamais la fermeture');
  fs.rmSync(T, { recursive: true, force: true });
  console.log(bad ? 'navigateurs : ' + bad + ' échec(s)' : 'navigateurs sans PowerShell : OK');
  if (bad) process.exitCode = 1;
})();

/* Boutons de fenêtre : placés après l'en-tête (zone de déplacement) dans la page, sinon Electron les rend inactifs. */
(() => { const h = require('fs').readFileSync(require('path').join(__dirname, '../src/renderer/index.html'), 'utf8');
  const ok = h.indexOf('class="winbar"') > h.indexOf('class="top"') && h.indexOf('class="top"') > 0;
  console.log(ok ? 'boutons de fenêtre cliquables : OK' : '  ÉCHEC : boutons de fenêtre avant l’en-tête'); if (!ok) process.exitCode = 1; })();

/* Aucune connexion en ligne : ni l'interface, ni le processus principal, ni le moteur ne contactent internet. */
(() => {
  const fs = require('fs'), path = require('path'); let bad = 0;
  const files = ['src/renderer/app.js', 'src/renderer/mock-api.js', 'src/shared/engine.js', 'src/shared/catalog.js', ...fs.readdirSync(path.join(__dirname, '../src/main')).filter(f => f.endsWith('.js')).map(f => 'src/main/' + f)];
  for (const f of files) { const s = fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); if (/\bfetch\(|XMLHttpRequest|WebSocket|require\(['"]https?['"]\)|net\.request|https:\/\/speed/.test(s)) { bad++; console.log('  ÉCHEC : connexion en ligne dans ' + f); } }
  console.log(bad ? 'hors ligne : ' + bad + ' échec(s)' : 'hors ligne : OK');
  if (bad) process.exitCode = 1;
})();

for (const f of ['net.test.js', 'boost.test.js', 'suivi.test.js', 'uninstall.test.js']) { const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8' }); console.log(r.stdout.trim()); ok(r.status === 0, 'tests/' + f + ' ' + r.stderr); }
{ const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'maj.js')], { encoding: 'utf8' }); console.log(r.stdout.trim()); ok(r.status === 0, 'étapes de mise à jour (tests/maj.js) ' + r.stderr); }
/* Mises à jour : seule connexion, limitée au module updater (electron-updater, dépôt public) ; rien sans accord. */
(() => {
  const fs = require('fs'), path = require('path'), r = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); let bad = 0;
  const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC : ' + m); } };
  const u = r('src/main/updater.js'), files = fs.readdirSync(path.join(__dirname, '../src/main')).filter(f => f.endsWith('.js') && f !== 'updater.js');
  ok(files.every(f => !/electron-updater/.test(r('src/main/' + f))), 'electron-updater hors de updater.js');
  ok(!/electron-updater/.test(r('src/renderer/app.js') + r('src/shared/engine.js')), 'electron-updater dans l’interface ou le moteur');
  ok(/autoDownload = false/.test(u) && /autoInstallOnAppQuit = false/.test(u), 'téléchargement ou installation automatiques');
  ok(/Uninstall ZeroLag Hub\.exe/.test(u) && /owner: gijoedu83-jpg/.test(u) && /repo: ZEROLAG-HUB/.test(u), 'portable : source de vérification');
  const pk = JSON.parse(r('package.json')), pub = [].concat(pk.build.publish || [])[0] || {};
  ok(pub.provider === 'github' && pub.owner === 'gijoedu83-jpg' && pub.repo === 'ZEROLAG-HUB', 'publish github absent du package.json');
  ok(/latest\.yml/.test(r('.github/workflows/build-windows.yml')), 'latest.yml absent de l’artefact');
  ok(/updInstall: async[^\n]*\n[^\n]*boost\(false\)/.test(r('src/main/main.js')), 'Boost non rétabli avant installation');
  ok(/updCheck: true/.test(r('src/shared/engine.js')), 'réglage updCheck absent');
  console.log(bad ? 'mises à jour : ' + bad + ' échec(s)' : 'mises à jour : OK'); if (bad) process.exitCode = 1;
})();

/* Mesures de partie : images par seconde (PresentMon), bridage, ping de la box. */
(() => {
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC : ' + m); } };
  const F = require('../src/main/fps'), R = require('../src/shared/session-report');
  // Lecture CSV : en-tête puis une ligne par image ; 1000 images à 10 ms (100 FPS) puis 20 à 40 ms
  const st = F._stats(); const feed = F._parser(ms => F._add(st, ms));
  feed('Application,ProcessID,SwapChainAddress,Runtime,SyncInterval,PresentFlags,Dropped,TimeInSeconds,MsInPresentAPI,MsBetweenPresents\n');
  let rows = ''; for (let i = 0; i < 1000; i++) rows += 'cs2.exe,1,0x1,DXGI,0,0,0,' + i + ',0.1,10.0\n';
  feed(rows.slice(0, 5000)); feed(rows.slice(5000)); // ligne coupée entre deux morceaux
  for (let i = 0; i < 20; i++) F._add(st, 60); F._add(st, 900); // 20 images de 60 ms, 1 pause (chargement)
  const r = F._summary(st);
  ok(r && r.frames === 1020 && r.pause === 1 && r.long === 20, 'images comptées (pause exclue) ' + JSON.stringify(r));
  ok(r && r.fps === 91 && r.med === 100, 'moyenne et médiane ' + JSON.stringify(r));
  ok(r && r.low1 <= 20, '1 % low reflète les saccades ' + JSON.stringify(r));
  ok(F._summary(F._stats()) === null, 'pas de chiffre sans assez d’images');
  ok(F.start('cs2.exe', { admin: false, bin: 'x' }) === null && F.start('../x', { admin: true, bin: 'x' }) === null, 'jamais sans administrateur ni avec un nom suspect');
  // Rapport : bridage, ping, saccades
  const t0 = 1e12, smp = [];
  for (let i = 0; i < 40; i++) smp.push({ t: t0 + i * 5000, cpu: 40, core: 60, ram: 50, gpu: 95, lim: i % 2 ? 60 : 100, pg: { n: 10, ok: i % 4 ? 10 : 8, t: [2, 3, 40, 2, 3, 2, 45, 3], wifi: true } });
  const rep = R.report(smp, { game: 'X', fps: { fps: 140, low1: 40, med: 150, frames: 30000, long: 80, pause: 0 } });
  const ids = rep.verdicts.map(v => v.id);
  ok(rep.thr && rep.thr.pct === 50 && rep.thr.min === 60 && ids.includes('thr'), 'bridage détecté ' + JSON.stringify(rep.thr));
  ok(rep.net && rep.net.wifi && rep.net.loss === 5 && ids.includes('net') && /câble/.test(rep.verdicts.find(v => v.id === 'net').d), 'Wi-Fi instable détecté ' + JSON.stringify(rep.net));
  ok(ids.includes('stutter') && ids[0] === 'gpu', 'saccades signalées après le verdict principal ' + ids);
  const calm = R.report(smp.map(x => Object.assign({}, x, { lim: 100, pg: { n: 10, ok: 10, t: [2, 2, 3, 2], wifi: false } })), { game: 'X', fps: { fps: 140, low1: 110, med: 142, frames: 30000, long: 2, pause: 0 } });
  ok(!calm.verdicts.some(v => /thr|net|stutter/.test(v.id)), 'rien de signalé sur une partie stable ' + calm.verdicts.map(v => v.id));
  const PS = require('../src/main/ps-scripts');
  ok(/PercentPerformanceLimit/.test(PS.S.gpuLoop) && /if\(\$P\.ping\)/.test(PS.S.gpuLoop) && /192\\\.168/.test(PS.S.gpuLoop), 'ping seulement sur demande, vers une adresse privée');
  console.log(bad ? 'mesures de partie : ' + bad + ' échec(s)' : 'mesures de partie : OK'); if (bad) process.exitCode = 1;
})();

/* Rapport de partie sur des PC différents : plafond d'images, jeu réduit, mémoire selon la quantité installée, graphique intégré, compteurs absents. */
(async () => {
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC rapport : ' + m); } };
  const R = require('../src/shared/session-report'), F = require('../src/main/fps'), GT = require('../src/main/gputemp'), fps = o => Object.assign({ fps: 140, low1: 100, med: 141, frames: 60000, long: 3, pause: 0 }, o);
  const mk = (n, f) => Array.from({ length: n }, (_, i) => Object.assign({ t: 1e12 + i * 5000, cpu: 40, core: 72, ram: 50, rf: 8000 }, i % 3 ? {} : { gpu: 62 }, f ? f(i) : {}));
  const ids = r => r.verdicts.map(v => v.id).join(), one = (S, i) => R.report(S, i || {});
  // plafond : même processeur chargé, mais images collées à un maximum
  let r = one(mk(60, i => ({ fps: i % 9 ? 141 : 120 })), { hz: 144, fps: fps() }); ok(ids(r) === 'cap' && /maximum de votre écran/.test(r.verdicts[0].t) && r.cap === 141, 'plafond proche de l’écran, pas « le processeur limite » : ' + ids(r));
  r = one(mk(60, () => ({ fps: 60 })), { hz: 165, fps: fps({ fps: 60, med: 60, low1: 50 }) }); ok(ids(r) === 'cap' && /165 Hz : relevez/.test(r.verdicts[0].d), 'limite bien sous l’écran signalée');
  r = one(mk(60, i => ({ fps: 120 + (i * 37) % 90 })), { hz: 240, fps: fps() }); ok(ids(r) === 'cpu', 'images variables et carte graphique à 62 % : processeur ' + ids(r));
  r = one(mk(60, i => ({ fps: 90 + (i * 37) % 30, gpu: 97 })), { hz: 144, fps: fps() }); ok(ids(r) === 'gpu', 'carte graphique à fond ' + ids(r));
  // jeu réduit pendant la moitié du temps : ces moments ne comptent pas
  r = one(mk(120, i => i % 2 && i > 60 ? { off: 1, gpu: 2, cpu: 5, core: 9 } : { gpu: 97, fps: 90 + (i * 37) % 30 }), { fps: fps() }); ok(ids(r) === 'gpu' && r.gpu === 97 && r.dur < 119 * 5000, 'jeu réduit exclu ' + ids(r) + ' ' + r.gpu);
  // compteurs de Windows absents : dit clairement, jamais « partie trop courte » ; NVIDIA : valeur du pilote
  r = one(mk(200, () => ({ gpu: undefined }))); ok(ids(r) === 'nogpu', 'carte graphique non mesurée ' + ids(r));
  r = one(mk(200, i => ({ gpu: undefined, gus: i % 3 ? undefined : 98 }))); ok(ids(r) === 'gpu' && r.gpu === 98, 'utilisation lue par le pilote NVIDIA');
  // mémoire vive : ce qu'il reste, pas le pourcentage
  r = one(mk(60, () => ({ gpu: 97, ram: 91, rf: 5900 })), { ramGb: 64 }); ok(ids(r) === 'gpu', '91 % de 64 Go : pas saturée');
  r = one(mk(60, () => ({ gpu: 97, ram: 91, rf: 700 })), { ramGb: 8 }); ok(ids(r) === 'gpu,ram' && /ajoutez de la mémoire/.test(r.verdicts[1].d), '8 Go avec 700 Mo libres : saturée');
  r = one(mk(60, i => ({ gpu: 97, rf: i === 9 ? 500 : 6000, vram: i === 9 ? 99 : 80 }))); ok(ids(r) === 'gpu', 'pointe isolée de mémoire : rien de signalé ' + ids(r));
  // box : un seul ping perdu n'est pas une connexion instable
  r = one(mk(30, i => ({ gpu: 97, pg: i % 6 ? undefined : { n: 10, ok: i ? 10 : 9, t: [2, 2, 3], wifi: true } }))); ok(r.net.loss === 2 && ids(r) === 'gpu', 'un ping perdu sur 50 ignoré ' + ids(r));
  // saccades de démarrage (shaders) ; application gourmande constante signalée même s'il y a eu des saccades
  r = one(mk(200, i => ({ gpu: 97, lg: i < 40 ? 4 : i === 150 ? 1 : 0, fps: 90 + (i * 37) % 30, top: i % 3 ? undefined : [{ n: 'monapp', c: 14, io: 0 }] })), { fps: fps({ long: 161 }) }); ok(/début/.test((r.verdicts.find(v => v.id === 'stutter') || {}).t) && /bg/.test(ids(r)), 'saccades de début de partie, application constante ' + ids(r));
  ok(['Intel(R) UHD Graphics 630', 'Intel(R) Iris(R) Xe Graphics', 'AMD Radeon(TM) Graphics', 'AMD Radeon(TM) Vega 8 Graphics', 'AMD Radeon 780M Graphics', 'Intel(R) Arc(TM) Graphics', 'Intel(R) Arc(TM) 140V GPU', 'Intel(R) Graphics'].every(n => R.IGPU.test(n)) && !['NVIDIA GeForce RTX 4070', 'AMD Radeon RX 6700 XT', 'AMD Radeon RX 7600M XT', 'Intel(R) Arc(TM) A770 Graphics', 'Intel(R) Arc(TM) B580 Graphics', 'NVIDIA GeForce GTX 1650', 'Radeon RX 580 Series'].some(n => R.IGPU.test(n)), 'graphiques intégrés reconnus');
  ok(R.procLabel('WUDFHost').l === 'WUDFHost.exe' && R.procLabel('steam').l === 'Lanceur de jeux', 'hôte de pilotes ≠ Windows Update ; lanceur reconnu');
  const h = GT.parse('84, 2100, 3105, 98, 7900, 8192, 0x0000000000000024\n'), h2 = GT.parse('70, 2700, 3105, 98, 7900, 8192, 0x0000000000000004\n'), h3 = GT.parse('70, 2700, 3105, 98, 7900, 8192\n');
  ok(h.hot === true && h2.hot === false && h3.hot === undefined && h.vt === 8192, 'cause du ralentissement : chaleur ou limite de puissance');
  // 1 % low : moyenne du 1 % le plus lent, comme le compteur ; saccades : 1,5 × la durée habituelle, 30 ms au moins
  const st = F._stats(); for (let i = 0; i < 990; i++) F._add(st, 10); F._window(st); for (let i = 0; i < 5; i++) { F._add(st, 40); F._add(st, 100); } const m = F._summary(st);
  ok(m.low1 === Math.round(1000 / 70) && m.long === 10, 'définitions du compteur FPS ' + JSON.stringify(m));
  // un rapport par jeu pendant un même Boost, jeu fermé = rapport sans attendre la fin du Boost, jeu jamais listé comme application en fond
  const SM = require('../src/main/session'); let g = 'A', exe = 'launcher.exe', out = [], push = null; const real = Date.now; let T = real(); Date.now = () => T;
  try {
    const parts = { 'launcher.exe': { fps: 30, frames: 400 }, 'a.exe': { fps: 140, frames: 90000 }, 'b.exe': { fps: 70, frames: 50000 } };
    const rec = SM.create({ engine: { boostState: () => ({ at: 1 }), boostConfig: () => ({ report: true }) }, ps: async () => null, gameName: () => g, gameExe: () => exe, gameAlt: () => g === 'A' ? ['C:\\j\\launcher.exe', 'a.exe'] : [], pcInfo: () => ({ ramGb: 32, hz: 144 }),
      stream: (n, p, d) => { push = d; return { stop() {} }; }, fpsStart: x => ({ h: { exe: x, alive: () => true, sample: () => 100, long: () => 0, stop: () => parts[x] } }), onReport: x => out.push(x) });
    const go = n => { for (let i = 0; i < n; i++) { T += 5000; rec._tick(); if (push) push({ gpu: 97, vu: 9, vt: 10, vn: 'AMD Radeon(TM) Graphics', top: [{ n: 'a', c: 50, io: 0 }, { n: 'chrome', c: 5, io: 0 }] }); } };
    go(4); exe = 'a.exe'; go(40); exe = 'launcher.exe'; go(2);
    ok(rec._sess().samples.every(x => !(x.top || []).some(p => p.n === 'a')) && rec._sess().samples.every(x => x.vram === undefined), 'jeu absent des applications en fond, mémoire du graphique intégré ignorée');
    g = 'B'; exe = 'b.exe'; go(40); ok(out.length === 1 && out[0].game === 'A' && out[0].exe === 'a.exe' && out[0].fps.fps === 140, 'premier jeu : son propre rapport, mesure du vrai jeu gardée ' + JSON.stringify(out.map(x => [x.game, x.exe, x.fps])));
    g = ''; go(5); ok(out.length === 1, 'coupure courte : partie toujours ouverte'); go(8); ok(out.length === 2 && out[1].game === 'B' && out[1].fps.fps === 70, 'jeu fermé, Boost en marche : rapport produit');
    go(20); ok(out.length === 2, 'aucun rapport vide ensuite');
  } finally { Date.now = real; }
  console.log(bad ? 'rapport sur divers PC : ' + bad + ' échec(s)' : 'rapport sur divers PC : OK'); if (bad) process.exitCode = 1;
})();

/* Reconnaissance du matériel : analyse, profils et pilotes en dépendent. */
(() => {
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC matériel : ' + m); } }, H = require('../src/shared/hardware'), C = require('../src/shared/catalog'), GB = 1073741824;
  const each = (L, f, want, m) => L.forEach(n => ok(f(n) === want, m + ' : ' + n + ' → ' + f(n)));
  each(['NVIDIA GeForce RTX 4090 Laptop GPU', 'Radeon (TM) RX 480 Graphics', 'AMD Radeon RX 6600', 'AMD Radeon(TM) RX 6500M', 'Intel(R) Arc(TM) A770 Graphics', 'Intel(R) Arc(TM) B580 Graphics', 'AMD Radeon VII', 'AMD Radeon R9 200 Series', 'AMD Radeon R7 M265', 'NVIDIA Quadro P2000'], H.dedicated, true, 'carte dédiée');
  each(['Intel(R) UHD Graphics 770', 'Intel(R) Iris(R) Xe Graphics', 'Intel(R) Arc(TM) Graphics', 'Intel(R) Arc(TM) 140V GPU (16GB)', 'AMD Radeon(TM) Graphics', 'AMD Radeon 780M Graphics', 'AMD Radeon(TM) R7 Graphics', 'AMD Radeon(TM) Vega 8 Graphics', 'AMD Radeon(TM) 610M', 'Microsoft Basic Display Adapter', ''], H.dedicated, false, 'puce intégrée');
  each(['NVIDIA GeForce RTX 3060', 'NVIDIA GeForce GTX 1060 6GB', 'NVIDIA GeForce GTX 1650', 'AMD Radeon RX 7800 XT', 'AMD Radeon RX 9070 XT', 'Intel(R) Arc(TM) B580 Graphics'], H.hags, true, 'planification GPU');
  each(['NVIDIA GeForce GTX 970', 'AMD Radeon RX 6600', 'Radeon (TM) RX 480 Graphics', 'Intel(R) Arc(TM) A770 Graphics', 'AMD Radeon(TM) Graphics'], H.hags, false, 'pas de planification GPU');
  each(['NVIDIA GeForce GTX 970', 'NVIDIA GeForce GTX 1080 Ti', 'NVIDIA GeForce GT 1030', 'NVIDIA GeForce MX150', 'Radeon RX 580 Series', 'Radeon RX Vega'], H.support, 'sec', 'pilotes de sécurité');
  each(['NVIDIA GeForce GTX 760', 'NVIDIA GeForce GT 710', 'AMD Radeon R9 200 Series', 'AMD Radeon HD 7900 Series', 'NVIDIA GeForce GTX 860M'], H.support, 'old', 'plus de pilote');
  each(['NVIDIA GeForce RTX 2060', 'NVIDIA GeForce GTX 1660 SUPER', 'NVIDIA GeForce RTX 5070', 'AMD Radeon RX 6700 XT', 'AMD Radeon RX 9070 XT', 'Intel(R) Arc(TM) B580 Graphics'], H.support, '', 'pilotes suivis');
  [['CT8G4DFS8266.C8FD1', 26, 0], ['M378A5244CB0-CTD', 26, 0], ['F4-3600C16-8GTZNC', 26, 3600], ['CMK16GX4M2B3200C16', 26, 3200], ['KF432C16BB/8', 26, 3200], ['HX426C16FB3/8', 26, 2666], ['BL8G32C16U4B.8FE', 26, 3200], ['F5-6000J3038F16G', 34, 6000], ['CMK32GX5M2B5600C36', 34, 5600], ['KF560C36-16', 34, 6000], ['TEAMGROUP-UD4-3200', 26, 3200], ['F5-6000J3038F16G', 26, 0], ['', 26, 0], ['Unknown', 34, 0]].forEach(([p, t, v]) => ok(H.ramRated([p], t) === v, 'vitesse des barrettes ' + p + ' → ' + H.ramRated([p], t)));
  ok(H.ramSerie(['CT8G4DFS8266', 'CT8G4DFS8266']) && !H.ramSerie(['F4-3200C16']) && !H.ramSerie([]), 'barrettes de série');
  ok(!H.hybrid('12th Gen Intel(R) Core(TM) i5-12400F', 6, 12) && H.hybrid('13th Gen Intel(R) Core(TM) i5-13600K', 14, 20) && H.hybrid('Intel(R) Core(TM) Ultra 7 265K', 20, 20) && !H.hybrid('Intel(R) Core(TM) i7-9700K CPU', 8, 8) && !H.hybrid('AMD Ryzen 7 7800X3D', 8, 16), 'deux sortes de cœurs');
  ok(['AMD Ryzen 9 7950X3D 16-Core Processor', 'AMD Ryzen 9 9900X3D', 'AMD Ryzen 9 7945HX3D with Radeon Graphics', 'AMD Ryzen 9 9955HX3D'].every(C.x3dDual) && !['AMD Ryzen 7 7800X3D', 'AMD Ryzen 9 7950X', 'AMD Ryzen 7 9800X3D', 'AMD Ryzen 9 9955HX'].some(C.x3dDual), 'X3D à deux blocs, portables compris');
  const v = (s, f, sys) => ({ size: s * GB, free: f * GB, sys });
  ok(!H.space(v(3725, 360, true), true) && H.space(v(465, 40, true)) === 'low' && H.space(v(465, 28), true) === 'games' && !H.space(v(465, 28)) && H.space(v(1863, 25)) === 'low' && H.space(v(100, 4)) === 'low' && !H.space(v(3725, 120), true), 'place libre réelle, pas le seul pourcentage');
  ok(!H.ramFull(64 * GB, 8 * GB) && !H.ramFull(32 * GB, 4.6 * GB) && H.ramFull(16 * GB, 2.2 * GB) && H.ramFull(8 * GB, GB) && !H.ramFull(8 * GB, 2 * GB), 'mémoire vive presque pleine');
  const T = require('../src/shared/game-tips');
  ok(['Counter-Strike 2', 'Fortnite', 'Rocket League', 'Marvel Rivals', 'Battlefield 6', 'EA SPORTS FC 26'].every(n => T.competitive('', n)) && !['Cyberpunk 2077', 'Elden Ring', 'Minecraft', 'Baldur’s Gate 3', 'Forza Horizon 5', 'Jeu ajouté'].some(n => T.competitive('', n)) && T.competitive('D:\\x\\cs2.exe', 'Autre'), 'jeux compétitifs reconnus');
  ok(H.win11('26100') && !H.win11('19045') && H.win11(''), 'Windows 10 / 11');
  console.log(bad ? 'matériel : ' + bad + ' échec(s)' : 'reconnaissance du matériel : OK'); if (bad) process.exitCode = 1;
})();

/* Pictogrammes : un nom inconnu afficherait la roue dentée sans prévenir. */
(() => {
  const rd = f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8'), app = rd('renderer/app.js'), cat = rd('shared/catalog.js');
  const def = new Set([...app.slice(app.indexOf('const IC = {'), app.indexOf('const icon = n =>')).matchAll(/(?:^|[\s,{])([a-z_]+): (?:'<|IC\.)/g)].map(m => m[1]));
  const maps = [...app.matchAll(/const (?:PAN_IC|VI|OI) = \{([^}]*)\}/g)].map(m => [...m[1].matchAll(/: '([a-z_]+)'/g)].map(x => x[1])).flat();
  const used = new Set([...(app + cat).matchAll(/icon(?:\(|: )'([a-z_]+)'/g)].map(m => m[1]).concat(maps)), miss = [...used].filter(n => !def.has(n) && n !== 'n_'); // n_ : panneau de gauche, nom complété à l'affichage
  if (miss.length || def.size < 60 || maps.length < 40) { console.log('  ÉCHEC pictogrammes : ' + (miss.join(', ') || def.size + ' / ' + maps.length)); process.exitCode = 1; } else console.log('pictogrammes : OK (' + used.size + ' utilisés, ' + def.size + ' définis)');
})();

/* Conseils par jeu : reconnaissance par exe ou par nom, conseils choisis d'après le rapport */
(() => {
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC conseils : ' + m); } };
  const T = require('../src/shared/game-tips');
  ok(T.find('C:\\Steam\\cs2.exe').id === 'cs2', 'cs2 par exe');
  ok(T.find('X:\\a\\FortniteLauncher.exe', 'Fortnite').id === 'fortnite', 'fortnite');
  ok(T.find('', 'Call of Duty®: Black Ops 6').id === 'cod', 'cod par nom');
  ok(T.find('C:\\Java\\javaw.exe', 'Autre jeu Java') === null, 'javaw sans nom Minecraft ignoré');
  ok(T.find('C:\\x\\inconnu.exe', 'Jeu inconnu') === null, 'jeu inconnu');
  const cpu = T.forReport({ exe: 'cs2.exe', verdicts: [{ id: 'cpu' }] });
  ok(cpu.length === 1 && /processeur/.test(cpu[0]), 'conseil processeur pour cs2 ' + cpu);
  ok(T.forReport({ exe: 'cyberpunk2077.exe', verdicts: [{ id: 'gpu' }, { id: 'vram' }] }).length === 2, 'deux conseils au plus');
  ok(T.forReport({ exe: 'cs2.exe', verdicts: [{ id: 'ok' }] }).length >= 1, 'conseils généraux sinon');
  ok(!T.GAMES.some(g => T.tipsFor(g, false).some(t => /Reflex/.test(t.t))) && /Reflex/.test(T.forReport({ exe: 'cs2.exe', verdicts: [{ id: 'net' }] }, 2, true)[0]) && !/Reflex/.test(T.forReport({ exe: 'cs2.exe', verdicts: [{ id: 'net' }] }, 2, false)[0]), 'Reflex seulement avec une carte NVIDIA');
  ok(T.GAMES.every(g => g.tips.every(t => /^(cpu|gpu|lat|vram|any)$/.test(t.k) && !/"/.test(t.t))), 'catégories valides');
  const html = require('fs').readFileSync(require('path').join(__dirname, '../src/renderer/index.html'), 'utf8');
  ok(html.indexOf('game-tips.js') > 0 && html.indexOf('game-tips.js') < html.indexOf('app.js'), 'chargé avant app.js');
  console.log(bad ? 'conseils par jeu : ' + bad + ' échec(s)' : 'conseils par jeu : OK'); if (bad) process.exitCode = 1;
})();

/* Pilotes : lecture, Windows Update sans conflit, jamais la carte graphique */
(() => {
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC pilotes : ' + m); } };
  const fs = require('fs'), path = require('path'), r = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const D = require('../src/shared/drivers');
  ok(D.nvVer('32.0.15.6094') === '560.94' && D.nvVer('1.2') === '', 'numéro NVIDIA');
  const scan = { err: [{ n: 'A', e: 45 }, { n: 'B', e: 28 }], drv: [
    { n: 'NVIDIA GeForce RTX 4070', c: 'DISPLAY', v: '32.0.15.6094', d: '2020-01-01', p: 'NVIDIA' },
    { n: 'Realtek PCIe GbE Family Controller', c: 'NET', v: '10.68', d: '2023-05-01', p: 'Realtek' },
    { n: 'WAN Miniport (IP)', c: 'NET', v: '10.0', d: '2006-06-21', p: 'Microsoft' },
    { n: 'Root Port #1', c: 'SYSTEM', v: '1.0', d: '2022-01-01', p: 'INTEL' }, { n: 'SMBus', c: 'SYSTEM', v: '1.0', d: '2022-01-01', p: 'INTEL' }] };
  const E = D.errors(scan); ok(E[0].n === 'B' && !E[0].info && E[1].info, 'pannes avant les infos');
  const G = D.groups(scan), net = G.find(g => g.c === 'NET'), sys = G.find(g => g.c === 'SYSTEM'), gpu = G.find(g => g.c === 'DISPLAY');
  ok(net && net.list.length === 1 && /Realtek PCIe/.test(net.list[0].n), 'pilotes génériques Microsoft retirés, Realtek PCIe gardé');
  ok(sys && sys.list.length === 1, 'carte mère : un paquet par fabricant et version');
  ok(gpu && gpu.list[0].old && gpu.list[0].nv === '560.94', 'carte graphique ancienne signalée');
  { const GP = l => (D.groups({ drv: l.map(n => ({ n, c: 'DISPLAY', v: '31.0.1.1', d: '2020-01-01', p: n })) }).find(g => g.c === 'DISPLAY') || { list: [] }).list.map(g => g.n + (g.aux ? ' (intégrée)' : '') + (g.old ? ' ancien' : ''));
    eq(GP(['AMD Radeon(TM) Graphics', 'NVIDIA GeForce RTX 4070']), ['NVIDIA GeForce RTX 4070 ancien', 'AMD Radeon(TM) Graphics (intégrée)'], 'puce intégrée à côté d’une carte : après, jamais « ancienne »'); eq(GP(['AMD Radeon(TM) Graphics']), ['AMD Radeon(TM) Graphics ancien'], 'puce intégrée seule : jugée normalement');
    const F = D.offers({ list: [{ id: 'f', t: 'Lenovo - Firmware - 1.12', c: 'Firmware', d: '2026-01-01' }, { id: 'g', t: 'Intel - Net - 23', c: 'Net', d: '2026-01-01' }] }, { drv: [] }).list; eq(F.map(u => [u.fw, u.def]), [[true, false], [false, true]], 'micrologiciel (BIOS, batterie) : décoché par défaut'); }
  const O = D.offers({ list: [{ id: 'a', t: 'Realtek', c: 'Net', mo: 'Realtek PCIe GbE Family Controller', d: '2022-01-01' }, { id: 'b', t: 'NVIDIA', c: 'Display', d: '2024-01-01' }, { id: 'c', t: 'BT', c: 'Bluetooth', d: '2024-01-01' }] }, scan);
  ok(O.gpu.length === 1 && O.list.every(u => u.c !== 'DISPLAY'), 'carte graphique jamais proposée à l’installation');
  ok(O.list.find(u => u.id === 'a').older && !O.list.find(u => u.id === 'a').def && O.list.find(u => u.id === 'c').def, 'pilote plus ancien décoché');
  const PS = require('../src/main/ps-scripts');
  ok(/DriverClass\)\.ToUpper\(\) -ne 'DISPLAY'/.test(PS.S.wuInstall), 'installation : filtre carte graphique côté Windows aussi');
  ok(/IsBusy/.test(PS.S.wuInstall) && /IsBusy/.test(PS.S.wuDrivers), 'Windows Update occupé : rien ne démarre');
  ok(!/Invoke-WebRequest|DownloadFile|Start-Process|msiexec|pnputil/i.test(PS.S.wuInstall + PS.S.wuDrivers + PS.S.drvScan), 'aucun téléchargement ni installateur lancé par ZeroLag');
  const M = r('src/main/drivers.js'), EN = r('src/shared/engine.js'), MA = r('src/main/main.js');
  ok(/boostPaused\(\)\) return \{ ok: false, why: 'boost' \}/.test(M) && /isAdmin\(\)\) return \{ ok: false, why: 'admin' \}/.test(M) && /if \(busy\) return/.test(M), 'garde-fous : Boost, admin, une installation à la fois');
  ok(/restorePoint/.test(M), 'point de restauration avant installation');
  ok(/b\.wuBusy && b\.wuBusy\(\)/.test(EN) && /backend\.wuBusy = /.test(MA), 'le Boost ne met pas Windows Update en pause pendant une installation');
  ok(/drivers && drivers\.busy\(\)/.test(MA), 'quitter ou mettre à jour l’app pendant une installation : avertissement');
  ok(Object.values(D.TOOLS).every(t => /^https:\/\/www\.(nvidia|amd|intel)\./.test(t.url)), 'liens officiels seulement');
  console.log(bad ? 'pilotes : ' + bad + ' échec(s)' : 'pilotes : OK'); if (bad) process.exitCode = 1;
})();

/* Saccades : applications en cause, température NVIDIA */
(() => {
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC saccades : ' + m); } };
  const R = require('../src/shared/session-report'), GT = require('../src/main/gputemp');
  const t0 = 1e12, S = [];
  for (let i = 0; i < 60; i++) {
    const t = t0 + i * 5000, stut = i >= 30 && i < 36, x = { t, cpu: 40, core: 60, ram: 50, fps: stut ? 60 : 140 };
    if (stut) x.lg = 3;
    if (i % 3 === 0) { x.gpu = 95; x.top = stut ? [{ n: 'MsMpEng', c: 22, io: 30 }, { n: 'chrome', c: 3, io: 0 }] : [{ n: 'chrome', c: 3, io: 0 }, { n: 'MsMpEng', c: 0.5, io: 0 }];
      x.gt = 84 + (i % 2); x.gclk = 1500; x.gmax = 2600; }
    S.push(x);
  }
  const r = R.report(S, { game: 'Test' });
  ok(r.cul && r.cul.list.length === 1 && r.cul.list[0].l === 'Antivirus Microsoft Defender', 'antivirus repéré pendant les saccades, navigateur stable ignoré ' + JSON.stringify(r.cul));
  ok(r.verdicts.some(v => v.id === 'cul' && /Antivirus/.test(v.d)), 'verdict « actif pendant les saccades »');
  ok(r.gtemp && r.gtemp.max === 85 && r.gtemp.drop && r.verdicts.some(v => v.id === 'gtemp'), 'carte graphique chaude et fréquence baissée');
  const calm = R.report(S.map(x => Object.assign({}, x, { lg: 0, fps: 140, gt: x.gt ? 70 : undefined })), {});
  ok(!calm.verdicts.some(v => /cul|gtemp/.test(v.id)), 'partie sans saccade ni chaleur : rien de signalé');
  ok(R.procLabel('OneDrive').l === 'Synchronisation cloud' && R.procLabel('foo').l === 'foo.exe', 'noms lisibles');
  const p = GT.parse('45, 1200, 2600, 10\n71, 2610, 3105, 98\n');
  ok(p && p.t === 71 && p.clk === 2610 && p.max === 3105, 'nvidia-smi : carte la plus utilisée');
  ok(GT.parse('[N/A]') === null, 'nvidia-smi : sortie illisible ignorée');
  const PS = require('../src/main/ps-scripts');
  ok(/if\(\$P\.proc\)/.test(PS.S.gpuLoop) && /\$gex/.test(PS.S.gpuLoop) && /-ne \$PID/.test(PS.S.gpuLoop), 'relevé des applications : sur demande, jeu et ZeroLag exclus');
  console.log(bad ? 'saccades : ' + bad + ' échec(s)' : 'saccades : OK'); if (bad) process.exitCode = 1;
})();

/* Jeux : autres lanceurs */
(() => {
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC jeux : ' + m); } };
  const G = require('../src/main/ps-scripts').S.games;
  for (const st of ['GOG', 'Ubisoft', 'Battle.net', 'EA', 'Xbox']) ok(G.includes("'" + st + "'"), 'lanceur ' + st);
  ok(!G.includes('"'), 'aucun guillemet double'); ok(/Steam App/.test(G) && /function known/.test(G), 'jeux Steam / Epic pas comptés deux fois');
  ok(!/Remove-|Set-Item|New-Item|Start-Process/.test(G), 'lecture seule');
  ok(/AppsFolder/.test(require('fs').readFileSync(__dirname + '/../src/main/main.js', 'utf8')), 'jeux Xbox lancés par Windows');
  console.log(bad ? 'jeux : ' + bad + ' échec(s)' : 'jeux (autres lanceurs) : OK'); if (bad) process.exitCode = 1;
})();

/* Jeux : noms, doublons, refus, vrai programme, nouveaux jeux */
(async () => {
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC jeux (ajout) : ' + m); } };
  const { createEngine } = require('../src/shared/engine'), D = {}, reg = {}, R = (k, n) => k + '|' + n;
  let procs = [], found = [], info = {}, sent = null;
  const store = { get: k => D[k] === undefined ? undefined : JSON.parse(JSON.stringify(D[k])), set: (k, v) => { D[k] = JSON.parse(JSON.stringify(v)); } };
  const E = createEngine({ store, fast: true, isAdmin: () => true, regGet: async (k, n) => reg[R(k, n)] || null, regSet: async (k, n, type, data) => { reg[R(k, n)] = { type, data }; }, regDel: async (k, n) => { delete reg[R(k, n)]; }, run: async () => ({ code: 0, out: '' }),
    ps: async (n, p) => n === 'games' ? (sent = p, found && found.concat(p.custom.map(e => ({ exe: e, custom: true, gone: /perdu/.test(e), alt: /racine/.test(e) ? ['Racine-Win64-Shipping.exe'] : [], real: /racine/.test(e) ? 'D:\\J\\Racine\\X\\Binaries\\Win64\\Racine-Win64-Shipping.exe' : null })))) : n === 'appProcs' ? procs : n === 'exeInfo' ? info : null });
  const EPIC = { name: 'Fortnite', exe: 'D:\\E\\F\\Binaries\\Win64\\FortniteLauncher.exe', store: 'Epic', alt: ['FortniteClient-Win64-Shipping.exe'], real: 'D:\\E\\F\\Binaries\\Win64\\FortniteClient-Win64-Shipping.exe', also: null };
  const BG = { name: 'Baldur’s Gate 3', exe: 'D:\\S\\steamapps\\common\\BG3\\bin\\bg3_dx11.exe', store: 'Steam', also: ['bg3.exe'] };
  found = [EPIC, BG, { name: 'Wallpaper Engine', exe: 'C:\\S\\steamapps\\common\\wallpaper_engine\\wallpaper64.exe', store: 'Steam' }];
  let l = await E.games(); ok(l.map(g => g.name).join() === 'Fortnite,Baldur’s Gate 3', 'fond d’écran animé pris pour un jeu : ' + l.map(g => g.name)); ok(E.cachedGames()[1].also[0] === 'bg3.exe' && E.cachedGames()[0].real === EPIC.real, 'programmes du jeu gardés en mémoire');
  // Refus et doublons
  const no = async (x, re) => { const r = await E.addGame(x); ok(!r.ok && re.test(r.msg), 'refusé : ' + x + ' ' + JSON.stringify(r)); };
  await no('C:\\Program Files (x86)\\Steam\\steam.exe', /pas un jeu/); await no('C:\\Windows\\notepad.exe', /pas un jeu/); await no('C:\\x\\chrome.exe', /pas un jeu/); await no('D:\\J\\unins000.exe', /installation/); await no('D:\\J\\Setup.exe', /installation/); await no('D:\\J\\jeu.lnk', /programme/);
  await no(EPIC.real, /Déjà.*Fortnite/); await no('d:\\s\\steamapps\\common\\bg3\\BIN\\bg3.exe', /Déjà/);
  // Noms
  const nm = async (x, i) => { info = i || {}; const r = await E.addGame(x); await E.removeGame(x); return r.name; };
  for (const [x, i, w] of [['D:\\J\\ELDEN RING\\Game\\eldenring.exe', { desc: 'ELDEN RING™', prod: 'ELDEN RING™' }, 'ELDEN RING'], ['D:\\J\\Pal\\Pal-Win64-Shipping.exe', { desc: 'BootstrapPackagedGame', prod: 'Unreal Engine' }, 'Pal'], ['D:\\J\\Mon Jeu\\Binaries\\Win64\\Game.exe', {}, 'Mon Jeu'],
    ['C:\\Users\\J\\AppData\\Local\\Packages\\Microsoft.4297127D64EC6\\LocalCache\\Local\\runtime\\java-runtime-gamma\\bin\\javaw.exe', { desc: 'OpenJDK Platform binary' }, 'Minecraft'], ['D:\\J\\ffxiv_dx11.exe', null, 'ffxiv'], ['C:\\Games\\Sea\\SoTGame.exe', { desc: '', prod: 'Sea of Thieves' }, 'Sea of Thieves']]) { const n = await nm(x, i); ok(n === w, 'nom ' + x.split('\\').pop() + ' : ' + n); }
  // Jeu ouvert : le plus gros d'abord ; navigateurs, lanceurs et jeux connus absents ; programme protégé signalé, jamais ajouté sans emplacement
  procs = [{ n: 'claude', path: 'C:\\c\\claude.exe', win: true, mem: 9e9 }, { n: 'chrome', path: 'C:\\c\\chrome.exe', win: true, mem: 8e9 }, { n: 'steam', path: 'C:\\s\\steam.exe', win: true, mem: 1 }, { n: 'petit', path: 'D:\\p\\petit.exe', win: true, mem: 10 }, { n: 'gros', path: 'D:\\g\\gros.exe', win: true, mem: 5e9 }, { n: 'cache', path: 'D:\\g\\cache.exe', win: false, mem: 6e9 },
    { n: 'VALORANT-Win64-Shipping', path: '', up: true, win: true, mem: 3e9 }, { n: 'FortniteClient-Win64-Shipping', path: EPIC.real, win: true, mem: 7e9 }, { n: 'bg3', path: '', up: true, win: true, mem: 7e9 }];
  const o = await E.openProcs(); ok(o.map(p => p.name).join() === 'gros,petit,VALORANT' && o[2].lock && !o[0].lock, 'jeux ouverts : ' + JSON.stringify(o)); ok(!(await E.addGameProc('')).ok && (await E.addGameProc('D:\\g\\gros.exe')).ok, 'ajout par jeu ouvert');
  ok(!(await E.closeCandidates()).some(x => /fortnite|bg3|valorant/i.test(x.id)), 'programme d’un jeu proposé à la fermeture');
  // Jeu ajouté : racine Unreal, fichier disparu, réglages rendus au retrait
  await E.addGame('D:\\J\\racine\\Racine.exe', 'Racine'); await E.addGame('D:\\J\\perdu.exe', 'Perdu'); l = await E.games(); const x = l.find(g => g.name === 'Racine'); ok(sent.custom.length === 3 && x.store === 'Ajouté' && x.alt[0] === 'Racine-Win64-Shipping.exe' && /Shipping/.test(x.real), 'vrai programme du jeu ajouté ' + JSON.stringify(x)); ok(l.find(g => g.name === 'Perdu').gone && !x.gone, 'fichier introuvable signalé');
  await E.apply([{ id: 'exe:fso:' + x.real, value: true }]); ok(Object.keys(reg).length === 1, 'réglage posé sur le vrai programme'); const rm = await E.removeGame(x.exe); ok(rm.back === 1 && !Object.keys(reg).length && !(await E.games()).some(g => g.name === 'Racine'), 'jeu retiré, réglages rendus ' + JSON.stringify([rm, reg]));
  // Masquer, réafficher, renommer ; dossier changé par une mise à jour (Roblox)
  { const keep = found, v1 = 'C:\\U\\Roblox\\Versions\\version-1\\RobloxPlayerBeta.exe', v2 = v1.replace('version-1', 'version-2'), rb = e => ({ name: 'Roblox', exe: e, store: 'Roblox', run: null }), mc = 'C:\\U\\.minecraft\\runtime\\java-runtime-delta\\bin\\javaw.exe', J = () => D.gamesCache.map(g => g.name).join();
    found = keep.concat(rb(v1), { name: 'Minecraft: Java Edition', exe: mc, store: 'Minecraft', app: 'M.1_abc!Minecraft' }, { name: 'League of Legends', exe: 'C:\\Riot Games\\LoL\\Game\\League of Legends.exe', store: 'Riot', run: 'C:\\Riot Games\\Riot Client\\RiotClientServices.exe', arg: '--launch-product=league_of_legends --launch-patchline=live', hold: 'LeagueClient.exe' }); await E.games();
    const lol = D.gamesCache.find(g => g.store === 'Riot'); ok(lol.run && lol.arg && lol.hold === 'LeagueClient.exe' && D.gamesCache.find(g => g.store === 'Minecraft').app, 'lancement Riot et Minecraft gardé en mémoire'); await no(mc.replace('delta', 'gamma'), /Déjà.*Minecraft/);
    const n0 = D.gamesCache.length, h = await E.removeGame(EPIC.exe); ok(h.hidden && D.gamesCache.length === n0 - 1 && E.hiddenGames()[0].name === 'Fortnite', 'jeu masqué'); await E.games(); ok(!/Fortnite/.test(J()), 'jeu masqué revenu à la recherche suivante : ' + J()); const f2 = found; found = null; await E.games(); ok(!/Fortnite/.test(J()) && /Roblox/.test(J()), 'jeu masqué revenu après une lecture ratée'); found = f2;
    ok(E.unhideGame(EPIC.exe).name === 'Fortnite' && D.gamesCache.find(g => g.name === 'Fortnite').real === EPIC.real && !E.hiddenGames().length, 'jeu réaffiché tout de suite, avec son vrai programme'); await E.removeGame(EPIC.exe); info = {}; const ad = await E.addGame(EPIC.real); ok(ad.ok && ad.name === 'Fortnite' && !D.customGames.some(g => /Fortnite/.test(g.exe)), 'jeu masqué ajouté à la main : réaffiché, sans doublon ' + JSON.stringify(ad)); await E.games();
    D.sessions = [{ game: 'Fortnite', exe: 'fortniteclient-win64-shipping.exe' }, { game: 'Fortnite', exe: 'autre.exe' }]; ok(E.renameGame(EPIC.exe, '  Fort \n nite  ').name === 'Fort nite' && D.sessions[0].game === 'Fort nite' && D.sessions[1].game === 'Fortnite', 'jeu renommé, rapports compris ' + JSON.stringify(D.sessions));
    await E.games(); const f = D.gamesCache.find(g => g.name === 'Fort nite'); ok(f && f.orig === 'Fortnite', 'nom choisi gardé après la recherche ' + J()); found = null; await E.games(); ok(/Fort nite/.test(J()), 'nom choisi gardé après une lecture ratée'); found = f2; ok(E.renameGame(EPIC.exe, '').name === 'Fortnite' && !Object.keys(D.gameNames).length && !D.gamesCache.find(g => g.name === 'Fortnite').orig, 'nom d’origine remis');
    const cu = D.customGames.find(g => g.name === 'Racine'); if (cu) { E.renameGame(cu.exe, 'Mon arbre'); await E.games(); ok(/Mon arbre/.test(J()) && D.gamesCache.find(g => g.name === 'Mon arbre').orig === 'Racine', 'jeu ajouté renommé'); E.renameGame(cu.exe, ''); } ok(!E.renameGame('D:\\absent.exe', 'x').ok, 'jeu absent : refus');
    E.renameGame(v1, 'Bloxy'); D.settings = Object.assign({}, D.settings, { homeGames: [v1, null, null, null], played: { [v1]: 5 } }); await E.apply([{ id: 'exe:fso:' + v1, value: true }]); found = f2.map(g => g.name === 'Roblox' ? rb(v2) : g); await E.games(); const rx = D.gamesCache.find(g => g.store === 'Roblox');
    ok(rx.exe === v2 && rx.name === 'Bloxy' && D.settings.homeGames[0] === v2 && D.settings.played[v2] === 5 && Object.keys(reg).length === 1 && Object.keys(reg)[0].endsWith(v2), 'mise à jour de Roblox : nom, réglage Windows et emplacement suivis ' + JSON.stringify([rx, D.settings.homeGames, Object.keys(reg)])); const rr = await E.removeGame(v2); ok(rr.back === 1 && !Object.keys(reg).length, 'jeu masqué : réglages Windows rendus'); found = f2.map(g => g.name === 'Roblox' ? rb(v1) : g); await E.games(); ok(!/Bloxy|Roblox/.test(J()), 'jeu masqué puis mis à jour : toujours masqué'); E.unhideGame(v2); E.renameGame(v2, ''); D.gamesHidden = []; found = keep; await E.games(); }
  found = null; l = await E.games(); ok(l.length === 4 && l.find(g => g.name === 'Perdu').gone && l[0].real === EPIC.real, 'lecture ratée : liste entière gardée ' + l.map(g => g.name));
  // Surveillance : autre version du jeu (Vulkan) reconnue
  { let bs = null; const w = require('../src/main/watcher').create({ engine: { settings: () => ({ autoBoost: true }), cachedGames: () => [BG], boostState: () => bs, boost: async on => { bs = on ? { at: 1 } : null; return { ok: true }; } }, run: async () => ({ out: '"bg3.exe","4"' }), notify: () => {}, onChange: () => {}, intervalMs: 1e6 }); await w._tick(); ok(bs && w.playing().exe === 'bg3.exe' && w.playing().key === 'bg3_dx11.exe', 'version Vulkan du jeu reconnue'); }
  // Surveillance : Java d'un autre logiciel, Roblox resté près de l'horloge, client League of Legends ouvert avant la partie
  { let bs = null, out = '', win = [], asked = 0; const JV = { name: 'Minecraft', exe: 'C:\\U\\.minecraft\\runtime\\delta\\bin\\javaw.exe' }, RB = { name: 'Roblox', exe: 'C:\\U\\RobloxPlayerBeta.exe' }, LL = { name: 'LoL', exe: 'C:\\R\\League of Legends.exe', hold: 'LeagueClient.exe' }; let cleared = 0;
    const eng = { settings: () => ({ autoBoost: true }), cachedGames: () => [JV, RB, LL], boostState: () => bs, clearGame: () => { cleared++; bs = { at: 1 }; }, boost: async on => { bs = on ? { at: 1 } : null; return { ok: true }; }, procWin: async () => { asked++; return win; } };
    const mk = () => require('../src/main/watcher').create({ engine: eng, run: async () => ({ out }), notify: () => {}, onChange: () => {}, intervalMs: 1e6, minRunMs: 0 }); let w = mk();
    out = '"javaw.exe","10"'; win = [{ id: 10, path: 'C:\\Program Files\\Compta\\javaw.exe', win: true }]; await w._tick(); await w._tick(); ok(!bs && !w.playing() && asked === 1, 'logiciel Java pris pour Minecraft, ou lu à chaque passage (' + asked + ')');
    out = '"javaw.exe","10"\n"javaw.exe","11"'; win = win.concat({ id: 11, path: 'C:\\U\\.minecraft\\runtime\\gamma\\bin\\javaw.exe', win: true }); await w._tick(); ok(bs && w.playing().name === 'Minecraft', 'Minecraft reconnu, même avec une autre version de Java'); out = '"javaw.exe","10"'; win = win.slice(0, 1); await w._tick(); ok(!bs && !w.playing(), 'Minecraft fermé, autre logiciel Java encore ouvert : Boost arrêté');
    w = mk(); out = '"RobloxPlayerBeta.exe","20"'; win = [{ id: 20, path: RB.exe, win: false }]; await w._tick(); ok(!bs && !w.playing(), 'Roblox sans fenêtre : pas de Boost'); win = [{ id: 20, path: RB.exe, win: true }]; await w._tick(); ok(bs && w.playing().name === 'Roblox', 'fenêtre de Roblox arrivée peu après : Boost'); out = ''; await w._tick(); ok(!bs, 'Roblox fermé'); win = null; out = '"RobloxPlayerBeta.exe","21"'; await w._tick(); ok(!!bs, 'lecture ratée : le nom suffit'); out = ''; await w._tick();
    w = mk(); bs = { game: 'league of legends.exe', gameAt: Date.now() - 600000 }; out = '"LeagueClient.exe","30"'; await w._tick(); ok(!cleared && bs.game, 'League of Legends : le Boost attend la partie tant que le client est ouvert'); out = ''; await w._tick(); ok(cleared === 1, 'client fermé sans partie : le Boost redevient manuel'); }
  // Nouveaux jeux : dossiers des magasins
  { const T = require('../src/main/stores'), d = T.dirs([BG, { exe: 'E:\\XboxGames\\F\\Content\\f.exe' }], { ProgramData: 'C:\\ProgramData', SystemDrive: 'C:' }); ok(d.includes('D:\\S\\steamapps') && d.includes('E:\\XboxGames') && d.includes('C:\\XboxGames') && d.some(p => /Epic.*Manifests$/.test(p)), 'dossiers suivis ' + d); ok(d.some(p => /Riot Games.Metadata$/.test(p)) && T.dirs([], { LOCALAPPDATA: 'C:\\L' }).includes('C:\\L\\Roblox\\Versions'), 'dossiers Riot et Roblox suivis');
    ok(T.changed(['a', 'b'], 1000, 200000, p => p === 'a' ? 500 : 90000) && !T.changed(['a'], 1000, 200000, () => 500) && !T.changed(['a'], 1000, 200000, () => 190000), 'recherche seulement si un dossier a changé et après une minute de calme'); }
  // Tri des programmes : ce qui est un jeu, ce qui n'en est pas un
  { const G = require('../src/main/ps-scripts').S.games, js = n => new RegExp((G.match(new RegExp('\\$' + n + "=(?:\\$never\\+)?'([^']+)'")) || [])[1], 'i'), nv = js('never'), sk = js('skip'), ng = js('notG'), skip = f => nv.test(f) || new RegExp(sk.source.replace(/^\|/, ''), 'i').test(f);
    for (const f of ['CrashBandicootNSaneTrilogy.exe', 'Observer.exe', 'ObserverSystemRedux.exe', 'cs2.exe', 'r5apex.exe', 'Overwatch.exe', 'RainbowSix_Vulkan.exe', 'FortniteClient-Win64-Shipping.exe', 'PathOfExile_x64Steam.exe', 'Creditors.exe', 'Spacefarer.exe']) ok(!skip(f), 'jeu écarté : ' + f);
    for (const f of ['unins000.exe', 'UnityCrashHandler64.exe', 'CrashReportClient.exe', 'CrashSender1403.exe', 'FortniteLauncher.exe', 'start_protected_game.exe', 'EasyAntiCheat_Setup.exe', 'launch.exe', 'RainbowSix_BE.exe', 'vc_redist.x64.exe', 'Cleanup.exe', 'steamwebhelper.exe', 'ShooterGameServer.exe', 'ffmpeg.exe']) ok(skip(f), 'outil pris pour un jeu : ' + f);
    for (const n of ['Wallpaper Engine', 'SteamVR', 'OBS Studio', 'Proton Experimental', 'Steamworks Common Redistributables', 'RPG Maker MV', 'Source SDK Base 2013 Multiplayer']) ok(ng.test(n), 'logiciel pris pour un jeu : ' + n); for (const n of ['Blender Bros', 'Counter-Strike 2', 'Baldur’s Gate 3', 'Observer: System Redux']) ok(!ng.test(n), 'jeu pris pour un logiciel : ' + n); }
  console.log(bad ? 'jeux (ajout) : ' + bad + ' échec(s)' : 'jeux (ajout, noms, nouveaux jeux) : OK'); if (bad) process.exitCode = 1;
})();

/* Une seule mesure partagée (compteur + rapport), repli si Windows ne suit pas l'affichage. Faux PresentMon : n'écrit des lignes qu'avec --no_track_display. */
if (process.platform !== 'win32') (async () => {
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC mesure partagée : ' + m); } };
  const id = require.resolve('../src/main/fps'), old = require.cache[id]; delete require.cache[id]; const F = require(id); if (old) require.cache[id] = old; // exemplaire à part : d'autres essais mesurent en même temps
  const fs = require('fs'), D = fs.mkdtempSync(require('path').join(require('os').tmpdir(), 'zlpm-')), bin = D + '/pm', log = D + '/log', wait = ms => new Promise(r => setTimeout(r, ms));
  fs.writeFileSync(bin, '#!' + process.execPath + '\nconst a = process.argv.slice(2); require("fs").appendFileSync(' + JSON.stringify(log) + ', a.join(" ") + "\\n"); if (a.includes("--terminate_existing_session")) process.exit(0);\n' +
    'process.stdout.write("Application,ProcessID,TimeInMs,MsBetweenPresents,MsBetweenDisplayChange\\n"); let t = 0; if (a.includes("--no_track_display")) setInterval(() => { let s = ""; for (let i = 0; i < 5; i++) { t += 10; s += "jeu.exe,1," + t + ",10,NA\\n"; } process.stdout.write(s); }, 50); else setInterval(() => {}, 1000);\n'); fs.chmodSync(bin, 0o755);
  const keep = Object.assign({}, F._T); Object.assign(F._T, { none: 600, relay: 50, check: 100 });
  const o = { admin: true, bin, linger: 200 }, h1 = F.start('jeu.exe', o), h2 = F.start('jeu.exe', o);
  await wait(400); ok(h1.alive() && !h1.live(), 'suivi complet : aucune ligne pour l’instant'); await wait(4200);
  const l1 = h1.live(), l2 = h2.live(), runs = () => fs.readFileSync(log, 'utf8').split('\n').filter(x => /output_stdout/.test(x));
  ok(l1 && l1.fps === 100 && l2 && l2.fps === 100, 'repli : 100 i/s pour les deux ' + JSON.stringify([l1 && l1.fps, l2 && l2.fps]));
  ok(runs().length === 2 && /track_frame_type/.test(runs()[0]) && /no_track_display/.test(runs()[1]), 'un seul PresentMon à la fois : ' + runs().length);
  h1.stop(); await wait(400); ok(h2.alive() && h2.live().age < 500, 'arrêter l’un ne coupe pas l’autre');
  h2.stop(); const h3 = F.start('autre.exe', o); await wait(400); ok(h3.alive() && runs().length === 2, 'relais sans relancer la mesure'); h3.stop(); await wait(400); ok(!h3.alive(), 'puis tout est arrêté');
  Object.assign(F._T, keep); fs.rmSync(D, { recursive: true, force: true });
  console.log(bad ? 'mesure partagée : ' + bad + ' échec(s)' : 'mesure partagée : OK'); if (bad) process.exitCode = 1;
})();

/* Surcouche en jeu */
(() => {
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC surcouche : ' + m); } };
  const F = require('../src/main/fps');
  const L = F._liveBuf(), now = 1e12;
  for (let i = 0; i < 2220; i++) F._liveAdd(L, i === 1500 ? 80 : 7, F._modeOf('Hardware: Independent Flip'), now - 19990 + i * 9);
  const v = F._live(L, now);
  { // jeu en pause, images arrivant par paquets en retard : aucune tranche vide (creux à zéro) dans la courbe
    const L2 = F._liveBuf(); let t2 = 1e12; for (let k = 0; k < 30; k++) { t2 += k % 5 === 0 ? 1600 : 850; for (let i = 0; i < 34; i++) F._liveAdd(L2, 25, '', t2); }
    const r2 = F._live(L2, t2); ok(r2 && r2.fps === 40 && Math.min(...r2.g) === 25, 'courbe sans faux creux : ' + JSON.stringify(r2 && { fps: r2.fps, min: Math.min(...r2.g) }));
  }
  ok(v && v.fps > 130 && v.fps < 150 && v.lg === 1 && v.g.length === 60 && v.thr === 30 && Math.max(...v.g) === 80 && v.g.filter(x => x > 30).length === 1 && Math.min(...v.g) === 7 && v.low1 === 98 && v.mode === 'direct', 'mesure en direct ' + JSON.stringify(v && { fps: v.fps, lg: v.lg, thr: v.thr, low1: v.low1, mode: v.mode }));
  { // jeu à 144 i/s, fichier lu toutes les 0,3 s, 1 s de retard de PresentMon : « âge » faible en jeu, grand dès que le jeu n'affiche plus
    const L = F._liveBuf(); let gen = 0, mx = 0, v = null;
    for (let now = 1e6; now < 1e6 + 20000; now += 300) { while (gen < now - 1e6 - 1000) { F._liveAdd(L, 6.94, 'direct', now); gen += 6.94; } v = F._live(L, now); if (v && now > 1e6 + 5000) mx = Math.max(mx, v.age); }
    ok(mx < 500, 'en jeu : images reçues en continu (âge ' + mx + ' ms)');
    v = F._live(L, 1e6 + 22500); ok(v && v.age > 2000, 'jeu réduit / plus d’images : âge > 2 s');
  }
  { // lanceur attendu qui affiche 8 i/s, vrai jeu à 100 i/s : c'est le jeu qui est mesuré
    let clk = 1e6; const got = []; const pp = F._parser(ms => got.push(ms), 'FortniteLauncher.exe', () => clk);
    pp('Application,MsBetweenPresents,PresentMode\n');
    for (let k = 0; k < 1200; k++) { clk += 10; pp('FortniteClient-Win64-Shipping.exe,10,Hardware: Independent Flip\n'); if (k % 12 === 0) pp('FortniteLauncher.exe,120,Composed: Flip\n'); }
    ok(got.length > 800 && got.every(x => x === 10), 'lanceur jamais mesuré à la place du jeu (' + got.length + ')');
    const dg = F.diag(); ok(dg && dg.app === 'fortniteclient-win64-shipping.exe' && dg.top[0].ips >= 98 && dg.top[0].ips <= 101, 'diagnostic : programme et images/s ' + JSON.stringify(dg));
  }
  ok(F._modeOf('Composed: Flip') === 'composed' && F._modeOf('Hardware: Legacy Flip') === 'exclusive', 'modes d’affichage');
  ok(F._parser((ms, md) => { ok(ms === 7.2 && md === 'composed', 'colonne PresentMode lue'); })('Application,MsBetweenPresents,PresentMode\nx,7.2,Composed: Flip\n') === undefined, 'parser');
  { // images affichées, images générées, image jamais affichée, petite fenêtre annexe du même programme, heures réelles
    const got = []; const p2 = F._parser((ms, md, tm) => got.push([ms, md, tm]), 'game.exe');
    p2('Application,ProcessID,SwapChainAddress,PresentRuntime,SyncInterval,PresentFlags,AllowsTearing,PresentMode,FrameType,TimeInMs,MsBetweenSimulationStart,MsBetweenPresents,MsBetweenDisplayChange,MsInPresentAPI\n');
    for (let i = 0; i < 100; i++) p2('game.exe,7,0xA,DXGI,0,0,1,Hardware: Independent Flip,Application,' + i * 16 + ',NA,16,8,0.1\ngame.exe,7,0xA,DXGI,0,0,1,Hardware: Independent Flip,AMD AFMF,' + (i * 16 + 8) + ',NA,16,8,0.1\ngame.exe,7,0xA,DXGI,0,0,1,Hardware: Independent Flip,NotSet,' + (i * 16 + 9) + ',NA,16,NA,0.1\n' + (i % 10 ? '' : 'game.exe,7,0xB,DXGI,0,0,1,Composed: Flip,Application,' + i * 16 + ',NA,160,160,0.1\n'));
    ok(got.length === 200 && got.every(x => x[0] === 8) && got[1][2] === 8, 'images affichées seulement, générées comprises (125 i/s pour 62 rendues) : ' + got.length);
    const L3 = F._liveBuf(); got.forEach(x => F._liveAdd(L3, x[0], x[1], 5e6 + x[2] + 700, x[2])); const v3 = F._live(L3, 5e6 + 1600 + 700); ok(v3.fps === 125 && v3.mode === 'direct', 'compteur : 125 i/s ' + v3.fps);
    const rp = []; const p3 = F._parser(ms => rp.push(ms), 'game.exe'); p3('Application,MsBetweenPresents,MsBetweenDisplayChange\n' + 'game.exe,10,NA\n'.repeat(400)); ok(rp.length >= 200 && rp.every(x => x === 10), 'affichage non suivi par Windows : repli sur les images présentées');
    let n4 = 0; const p4 = F._parser(() => n4++, 'game.exe'); p4('Application,MsBetweenPresents,MsBetweenDisplayChange\n' + 'game.exe,10,10\n'.repeat(50) + 'game.exe,10,NA\n'.repeat(400)); ok(n4 === 50, 'jeu entièrement caché (bureau) : plus aucune image comptée ' + n4);
  }
  // Fenêtre simulée
  const OV = require('../src/main/overlay'); let shown = false, sent = null, notes = 0, keys = [];
  class BW { constructor() { this.v = false; this.webContents = { send: (c, d) => { sent = d; }, setWindowOpenHandler() {}, on() {} }; } setAlwaysOnTop() {} setIgnoreMouseEvents(x) { this.ign = x; } loadFile() {} on() {} setBounds(b) { this.b = b; } isDestroyed() { return false; } isVisible() { return this.v; } showInactive() { this.v = shown = true; } hide() { this.v = false; } destroy() {} }
  const scr = { getCursorScreenPoint: () => ({ x: 0, y: 0 }), getDisplayNearestPoint: () => ({ bounds: { x: 0, y: 0, width: 1920, height: 1080 } }), getPrimaryDisplay: () => ({ bounds: { x: 0, y: 0, width: 1920, height: 1080 } }) };
  let cfg = { ov: false }, sess = null, f = null, game = { exe: 'cs2.exe', name: 'CS2' }, st = true, tries = 0, starts = 0, stops = 0, why = '';
  const front = { check: async () => st, state: () => st, tries: () => tries };
  const o = OV.create({ BrowserWindow: BW, screen: scr, globalShortcut: { register: k => { keys.push(k); return true; }, unregister() {} }, engine: { boostConfig: () => cfg, boostState: () => null }, session: { live: () => sess }, notify: () => notes++,
    gameNow: () => game, fpsStart: () => { starts++; return why ? { why } : { h: { alive: () => true, live: () => f, stop() { stops++; } } }; }, gpuRead: null, gpuTemp: null, front });
  const vis = () => o.state().visible;
  o._tick(); ok(!shown && !keys.length, 'désactivée par défaut : rien ne s’affiche');
  cfg = { ov: true, ovPos: 'br' }; o._tick(); ok(!shown, 'jeu lancé mais aucune image reçue : rien d’affiché');
  f = { fps: 140, pts: [7], age: 0 }; o._tick(); ok(shown && sent && sent.game === 'CS2' && keys[0] === 'Alt+Shift+Z', 'sans Boost ni rapport : affichée devant un jeu de la liste');
  st = false; o._fast(); ok(!vis(), 'autre application devant : masquée'); o._tick(); ok(!vis(), 'et reste masquée');
  st = true; o._fast(); ok(vis(), 'retour dans le jeu : réaffichée');
  f.age = 4000; o._fast(); ok(!vis(), 'le jeu n’affiche plus d’images : masquée'); f.age = 0; o._fast(); ok(vis(), 'images de retour : réaffichée');
  st = null; o._fast(); ok(!vis(), 'fenêtre du jeu pas encore trouvée : masquée'); tries = 4; o._fast(); ok(vis(), 'fenêtre introuvable après 4 essais : images seules'); st = true;
  sess = { game: 'CS2', exe: 'cs2.exe', f }; const s0 = stops; o._tick(); ok(vis() && stops === s0 + 1, 'rapport de partie : mêmes chiffres, une seule mesure');
  sess = { game: 'CS2', exe: 'cs2.exe', f: null, fpsWhy: 'off' }; const n0 = starts; o._tick(); ok(starts === n0 + 1 && vis(), 'rapport sans FPS : le compteur garde sa propre mesure');
  sess = { game: 'CS2', exe: 'cs2.exe', f }; game = null; o._tick(); ok(!vis(), 'compteur désactivé pour ce jeu : masqué même pendant un rapport');
  sess = null; game = null; o._tick(); ok(!vis(), 'jeu fermé : masquée');
  why = 'admin'; game = { exe: 'b.exe', name: 'B' }; o._tick(); ok(vis(), 'sans mesure des images : processeur et carte graphique devant le jeu'); st = false; o._fast(); ok(!vis(), '… et seulement devant le jeu'); why = ''; st = true;
  { // processeur saturé : fenêtre du compteur, dessin et service réseau de Chromium un cran au-dessus, puis priorité d'origine rendue
    const pr = { 10: 0, 20: 10, 30: 0, 40: 0 }, U = -7, dead = new Set(), M = [{ type: 'Browser', pid: 1 }, { type: 'GPU', pid: 10 }, { type: 'Utility', pid: 20 }, { type: 'Tab', pid: 30 }]; let wins = [], pid = 40, zero = 0, ends = [];
    class BP extends BW { constructor() { super(); wins.push(this); this.webContents.getOSProcessId = () => pid; this.webContents.on = (n, fn) => { if (n === 'did-finish-load') ends.push(fn); }; } }
    let g = { exe: 'p.exe', name: 'P' }; const q = OV.create({ BrowserWindow: BP, screen: scr, globalShortcut: { register: () => true, unregister() {} }, engine: { boostConfig: () => ({ ov: true }), boostState: () => null }, session: { live: () => null }, notify() {}, metrics: () => M,
      prio: { get: p => pr[p], set: (p, v) => { if (!p) zero++; if (dead.has(p)) throw new Error('absent'); pr[p] = v; } }, gameNow: () => g, fpsStart: () => ({ h: { alive: () => true, live: () => ({ fps: 90, pts: [11], age: 0 }), stop() {} } }) });
    q._tick(); ok(pr[10] === U && pr[20] === U && pr[40] === U && pr[30] === 0, 'compteur à l’écran : dessin, ouverture et sa fenêtre passent un cran au-dessus, pas les autres fenêtres ' + JSON.stringify(pr));
    pr[20] = 10; q._tick(); ok(pr[20] === U, 'priorité remise par Chromium : réappliquée');
    dead.add(20); q._tick(); M[2] = { type: 'Utility', pid: 21 }; pr[21] = 10; q._tick(); ok(pr[21] === U && pr[10] === U, 'processus relancé par Chromium : retrouvé');
    g = null; q._tick(); ok(pr[10] === 0 && pr[21] === 10, 'compteur masqué : priorités d’origine rendues ' + JSON.stringify(pr));
    g = { exe: 'q.exe', name: 'Q' }; pid = 0; q._tick(); ok(!zero && pr[21] === U, 'fenêtre pas encore lancée : la priorité de ZeroLag lui-même n’est pas touchée'); g = null; q._tick(); ends.forEach(fn => fn()); ok(pr[21] === 10 && pr[10] === 0, 'fenêtre chargée après la fin du jeu : rien ne reste au-dessus'); q.stop(); }
  // Option « Masquer s’il ralentit l’affichage »
  const realNow = Date.now; let t = 5e12; Date.now = () => t;
  game = { exe: 'x.exe', name: 'X' }; f = { fps: 140, mode: 'direct', mnow: 'direct', pts: [7], age: 0 }; cfg = { ov: true, ovLag: true };
  o._tick(); ok(!vis(), 'option : 2 s d’observation'); t += 2100; o._tick(); ok(vis(), 'puis affichée');
  f.mnow = 'composed'; for (let i = 0; i < 4; i++) { t += 1000; o._tick(); } ok(!vis() && o.state().blocked && notes === 1, 'option : affichage dégradé, masquée et signalée');
  cfg = { ov: true }; game = { exe: 'y.exe', name: 'Y' }; o._tick(); for (let i = 0; i < 9; i++) { t += 1000; o._tick(); } ok(vis() && notes === 1, 'sans l’option : le mode d’affichage ne masque jamais le compteur');
  Date.now = realNow;
  // Ordre des fenêtres (du dessus vers le dessous)
  (async () => {
    let L = [], hs = [], one = false, clk = 1e6; const W = (...a) => { L = a.map(x => ({ id: 'window:' + x[0] + ':0', name: x[1] })); };
    const fr = require('../src/main/front').create({ list: async () => L, handles: async () => hs, mine: () => ['window:9:1'], alone: () => one, now: () => clk });
    const go = async m => { clk += 500; const r = await fr.check('jeu.exe', m); return r; }; let b2 = 0; const k2 = (c, m) => { if (!c) { b2++; console.log('  ÉCHEC fenêtres : ' + m); } };
    W([9, 'ZeroLag'], [1, 'Jeu'], [2, 'Chrome']); hs = ['1']; k2(await go() === null, 'fenêtre du jeu inconnue au départ'); await new Promise(r => setTimeout(r, 5));
    k2(await go() === true, 'jeu devant (surcouche ZeroLag ignorée)');
    W([2, 'YouTube - Google Chrome'], [1, 'Jeu']); k2(await go() === false, 'navigateur devant'); W([1, 'Jeu'], [2, 'x']); k2(await go() === true, 'retour');
    W([5, 'NVIDIA GeForce Overlay'], [1, 'Jeu']); k2(await go() === true, 'surcouche connue ignorée'); W([5, 'Overlay guide - Google Chrome'], [1, 'Jeu']); k2(await go() === false, 'page web au titre trompeur : pas une surcouche');
    W([7, 'Outil'], [2, 'Claude'], [1, 'Jeu']); k2(await go() === false, 'deux fenêtres devant'); W([7, 'Outil'], [1, 'Jeu'], [2, 'Claude']); k2(await go() === true, 'fenêtre toujours au-dessus apprise au retour dans le jeu');
    W([2, 'Claude'], [7, 'Outil'], [1, 'Jeu']); k2(await go() === false, 'autre fenêtre : toujours vue'); W([2, 'Claude'], [1, 'Jeu'], [7, 'Outil']); await go(); W([7, 'Outil'], [1, 'Jeu']); k2(await go() === false, 'fenêtre passée sous le jeu : de nouveau une fenêtre normale');
    W([2, 'Claude']); k2(await go() === false, 'jeu réduit');
    clk += 5000; hs = ['11']; await go(); await new Promise(r => setTimeout(r, 5)); W([11, 'Jeu'], [2, 'Claude']); k2(await go() === true, 'fenêtre recréée (plein écran ↔ fenêtré) : retrouvée'); hs = ['1']; clk += 5000; W([2, 'Claude']); await go(); await new Promise(r => setTimeout(r, 5));
    { const f3 = require('../src/main/front').create({ list: async () => L, handles: async p => p === 'vrai.exe' ? ['3'] : ['1'], mine: () => [], now: () => clk }); W([1, 'Lanceur'], [3, 'Vrai jeu']); await f3.check('jeu.exe', ''); clk += 500; await new Promise(r => setTimeout(r, 5)); k2(await f3.check('jeu.exe', '') === true, 'programme attendu devant');
      clk += 500; await f3.check('jeu.exe', '', 'vrai.exe'); await new Promise(r => setTimeout(r, 5)); clk += 500; k2(await f3.check('jeu.exe', '', 'vrai.exe') === false, 'programme réellement mesuré : sa fenêtre fait foi');
      const f4 = require('../src/main/front').create({ list: async () => L, handles: async () => ['77'], mine: () => [], now: () => clk }); for (let i = 0; i < 5; i++) { clk += 3000; await f4.check('sans.exe', ''); await new Promise(r => setTimeout(r, 2)); } k2(f4.state() === null && f4.tries() >= 4, 'fenêtre sans titre, jamais listée : repli sur les images'); } W([8, 'Widget'], [1, 'Jeu']); one = true; k2(await go('direct') === false, 'inconnue devant'); for (let i = 0; i < 5; i++) await go('direct'); k2(fr.state() === true, 'un écran, affichage direct 2 s : rien ne recouvre le jeu');
    console.log(b2 ? 'fenêtres : ' + b2 + ' échec(s)' : 'fenêtres : OK'); if (b2) process.exitCode = 1;
  })();
  console.log(bad ? 'surcouche : ' + bad + ' échec(s)' : 'surcouche : OK'); if (bad) process.exitCode = 1;
})();

/* FPS sans mode administrateur : tâche planifiée, lecture du CSV au fil de l'eau */
(async () => {
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  ÉCHEC fps sans admin : ' + m); } };
  const F = require('../src/main/fps'), fs = require('fs'), os = require('os'), path = require('path');
  const out = path.join(os.tmpdir(), 'zl-fps-' + process.pid + '.csv'), calls = [];
  fs.writeFileSync(out, 'vieux,fichier\n'); fs.utimesSync(out, new Date(Date.now() - 600000), new Date(Date.now() - 600000));
  const h = F.startTask('Game.exe', { run: async (f, a) => { calls.push(a[0]); return { code: 0 }; }, name: 'ZeroLag Hub - mesure des FPS (u)', stop: 'ZeroLag Hub - mesure des FPS (u) - fin', out, linger: 0 });
  ok(h && calls[0] === '/run', 'tâche lancée par schtasks /run');
  await new Promise(r => setTimeout(r, 400)); ok(!h.live(), 'ancien fichier ignoré');
  let txt = 'Application,ProcessID,MsBetweenPresents,PresentMode\n';
  for (let i = 0; i < 400; i++) txt += 'game.exe,1,8.0,Hardware: Independent Flip\nchrome.exe,2,40,Composed: Flip\n';
  fs.writeFileSync(out, txt); await new Promise(r => setTimeout(r, 900));
  const s = h.stop(); ok(calls.includes('/end'), 'tâche arrêtée par schtasks /end');
  ok(s && s.fps === 125 && s.frames === 400, 'seules les images du jeu comptées ' + JSON.stringify(s));
  ok(require('../src/main/overlay').scaleOf({ ovScale: 2 }) === 1 && require('../src/main/overlay').scaleOf({ ovScale: 0.5 }) === 0.5, 'taille limitée à 50–150 %');
  { const O = require('../src/main/overlay'); ok([0.5, 1, 1.5].every(k => O.gapFor(k) + 2 * k === 16), 'même écart visible avec le bord à 50, 100 et 150 %'); }
  const PS = require('../src/main/ps-scripts').S;
  ok(/Get-AuthenticodeSignature/.test(PS.fpsTaskInstall) && /RunLevel Highest/.test(PS.fpsTaskInstall) && !/-AtLogon|New-ScheduledTaskTrigger/.test(PS.fpsTaskInstall), 'tâche : signature Intel vérifiée, aucun démarrage automatique');
  ok(/ProgramFiles/.test(PS.fpsTaskInstall) && /StartsWith\(\$dir/.test(PS.fpsTaskInstall), 'outil et sortie dans un dossier protégé');
  { // jeu enregistré = lanceur : la mesure se cale sur le programme qui affiche des images (hors navigateurs, lanceurs…), puis revient au jeu attendu
    let t = 0, n = 0; const now = () => t, p = F._parser(() => { n++; }, 'playgtav.exe', now);
    p('Application,MsBetweenPresents,PresentMode\n'); let rows = '';
    for (let i = 0; i < 100; i++) rows += 'chrome.exe,16,Composed: Flip\nGTA5_Enhanced.exe,8,Hardware: Independent Flip\nRockstarLauncher.exe,16,Composed: Flip\n';
    p(rows); ok(n === 0 && p.app === 'playgtav.exe', 'pas de bascule avant 3 s');
    t = 4000; p(rows); ok(p.app === 'gta5_enhanced.exe' && n > 30 && n <= 100, 'bascule sur le jeu réel ' + p.app + ' ' + n);
    p('PlayGTAV.exe,10,Composed: Flip\n'.repeat(3)); ok(p.app === 'gta5_enhanced.exe', 'une image du lanceur ne suffit pas à quitter le vrai jeu');
    n = 0; p('PlayGTAV.exe,10,Composed: Flip\n'.repeat(20)); ok(p.app === 'playgtav.exe' && n >= 10, 'retour au jeu attendu dès qu’il affiche vraiment des images');
    ok(F.NOT_GAME.test('chrome.exe') && F.NOT_GAME.test('RockstarLauncher.exe') && F.NOT_GAME.test('dwm.exe') && !F.NOT_GAME.test('gta5_enhanced.exe') && !F.NOT_GAME.test('r5apex.exe'), 'programmes jamais pris pour le jeu');
    ok(!/'--process_name'/.test(fs.readFileSync(require('path').join(__dirname, '../src/main/fps.js'), 'utf8')), 'mode admin : tous les programmes lus, jeu choisi par ZeroLag');
  }
  ok(calls.filter(x => x === '/run').length === 2, 'fin de partie : tâche d’arrêt lancée (PresentMon ne reste pas en arrière-plan)');
  ok(/--output_stdout/.test(PS.fpsTaskInstall) && !/--output_file/.test(PS.fpsTaskInstall) && /System32\\cmd\.exe/.test(PS.fpsTaskInstall) && /--terminate_existing_session/.test(PS.fpsTaskInstall), 'sortie lisible pendant la mesure (redirection) + tâche d’arrêt');
  ok(/- fin'\)/.test(PS.fpsTaskRemove), 'retrait : les deux tâches supprimées');
  { // en-tête réel de PresentMon 2.6 (--v1_metrics) relevé chez un utilisateur : « msBetweenPresents » en minuscule, sans PresentMode
    let n = 0, sum = 0; const p = F._parser(ms => { n++; sum += ms; }, 'game.exe');
    p('Application,ProcessID,SwapChainAddress,Runtime,SyncInterval,PresentFlags,Dropped,TimeInSeconds,msInPresentAPI,msBetweenPresents\r\n');
    p('game.exe,1234,0x1,DXGI,0,0,0,1.5,0.2,6.94\r\nclaude.exe,9,0x2,DXGI,1,0,0,1.6,0.1,16.6\r\ngame.exe,1234,0x1,DXGI,0,0,0,1.6,0.2,7.06\r\n');
    ok(n === 2 && Math.abs(sum - 14) < 1e-9, 'colonne msBetweenPresents (minuscule) lue : ' + n + ' images');
  }
  { // sortie redirigée en UTF-16 (avec ou sans BOM), coupée à des endroits quelconques
    const H = 'Application,ProcessID,SwapChainAddress,Runtime,SyncInterval,PresentFlags,Dropped,TimeInSeconds,msInPresentAPI,msBetweenPresents\r\n' + 'game.exe,1,0x1,DXGI,0,0,0,1,0,7\r\n'.repeat(4);
    for (const b of [Buffer.from(H), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(H, 'utf16le')]), Buffer.from(H, 'utf16le')]) {
      let n = 0; const p = F._parser(() => n++, 'game.exe'); for (let i = 0; i < b.length; i += 7) p(b.subarray(i, i + 7));
      ok(n === 4 && p.why() === '', 'sortie PresentMon lue quel que soit l\'encodage : ' + n + ' images');
    }
    const q = F._parser(() => {}, 'game.exe'); q(Buffer.from('a,b\r\n')); ok(q.why() === 'entete', 'diagnostic : format illisible signalé');
  }
  { const q = Object.entries(PS).filter(([, v]) => typeof v === 'string' && v.split('\n').some(l => /[\u2018-\u201b]/.test(l.replace(/#.*$/, '')))).map(x => x[0]); ok(!q.length, 'apostrophe typographique dans un script (PowerShell la prend pour un guillemet) : ' + q.join(', ')); }
  ok(/-LogonType S4U/.test(PS.fpsTaskInstall) && !/LogonType Interactive/.test(PS.fpsTaskInstall), 'tâche en arrière-plan : aucune fenêtre sur le bureau');
  ok(/LogonType>\\s\*S4U/.test(fs.readFileSync(require('path').join(__dirname, '../src/main/main.js'), 'utf8')), 'ancienne tâche (avec fenêtre) détectée et remplacée');
  { const R = f => fs.readFileSync(require('path').join(__dirname, '..', f)), T = f => { const b = R(f), l = []; for (let i = 0; i < b.readUInt16LE(4); i++) l.push(b[6 + 16 * i] || 256); return l.join(); }; // icônes : chaque taille demandée par Windows (100 à 200 %) a son dessin
    ok(T('build/tray.ico') === '16,20,24,32,40,48', 'icône près de l’horloge ' + T('build/tray.ico')); ok(T('build/icon.ico') === '16,20,24,32,40,48,64,128,256', 'icône de l’app ' + T('build/icon.ico'));
    { const n = R('build/installer.nsh').toString(), z = R('node_modules/app-builder-lib/templates/nsis/include/allowOnlyOneInstallerInstance.nsh').toString(); ok(/!include "getProcessInfo\.nsh"[^\n]*\s+Var pid\s+!macro customCheckAppRunning\s+Var \/GLOBAL IsPowerShellAvailable\s+StrCpy \$IsPowerShellAvailable 1\s+!insertmacro _CHECK_APP_RUNNING/.test(n) && /!ifmacrodef customCheckAppRunning/.test(z) && /!macro _CHECK_APP_RUNNING/.test(z) && /IsPowerShellAvailable == 0/.test(z), 'installateur : vérification rapide de l’app ouverte, sans PowerShell, encore prévue par electron-builder'); }
    ok(JSON.parse(R('package.json')).build.files.includes('build/tray.ico'), 'icône près de l’horloge livrée avec l’app'); ok(R('src/renderer/assets/embleme.png').length < 120000 && /embleme\.png/.test(R('src/renderer/toast.html')), 'emblème de la notification'); }
  { const Z = eval('(' + fs.readFileSync(require('path').join(__dirname, '../src/main/main.js'), 'utf8').match(/^function zoomFor.*$/m)[0] + ')'); // taille de l'interface selon la fenêtre
    for (const [n, w, h, z] of [['fenêtre ordinaire', 1240, 860, 1], ['1080p', 1920, 1032, 1], ['1440p', 2560, 1392, 1.25], ['ultra-large', 3440, 1392, 1.25], ['4K à 100 %', 3840, 2112, 1.75], ['portrait', 1440, 2512, 1], ['minimum', 1000, 600, 1], ['1080p à 200 %', 960, 492, .82]]) ok(Math.abs(Z(w, h) - z) < .001, 'taille de l’interface, ' + n + ' : ' + Z(w, h)); }
  try { fs.unlinkSync(out); } catch (e) {}
  { const os = require('os'), F = require('../src/main/fps'), old = os.setPriority, seen = []; os.setPriority = (p, v) => { if (p === 0) seen.push(v); }; // priorité relevée pendant la mesure, rendue à la fin
    try { const h = F.start('jeu.exe', { admin: true, bin: process.execPath, linger: 0 }); h.stop(); F.stopAll(); } finally { os.setPriority = old; }
    ok(seen[0] === os.constants.priority.PRIORITY_ABOVE_NORMAL && seen[seen.length - 1] === os.constants.priority.PRIORITY_NORMAL, 'priorité de ZeroLag pendant la mesure ' + seen); }
  console.log(bad ? 'fps sans admin : ' + bad + ' échec(s)' : 'fps sans admin : OK'); if (bad) process.exitCode = 1;
})();
