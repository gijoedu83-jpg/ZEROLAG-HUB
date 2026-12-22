/* Tests de l'audit 1.1.15 : Boost et jeux en cours, mode d'alimentation, sauvegardes, réglages partagés, fermeture d'applications.
 * Lancer : node tests/audit.js   (code de sortie 1 au moindre échec) */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const C = require('../src/shared/catalog');
const { createEngine } = require('../src/shared/engine');
const reg = require('../src/main/reg');
const storeMod = require('../src/main/store');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  ÉCHEC : ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' (obtenu ' + JSON.stringify(a) + ', attendu ' + JSON.stringify(b) + ')');
const later = ms => new Promise(r => setTimeout(r, ms));

/* Faux Windows : modes d'alimentation, services, processus, fenêtres, registre. */
function pc(o) {
  o = o || {};
  const w = { R: {}, data: {}, cmds: [], opened: [], psl: [], plan: o.plan || C.POWER.balanced, plans: new Set([C.POWER.balanced, C.POWER.high].concat(o.plan ? [o.plan] : [])), n: 0,
    procs: (o.procs || []).slice(), stubborn: new Set(o.stubborn || []), hidden: new Set(o.hidden || []), svc: { DiagTrack: { t: 2, run: true }, Spooler: { t: 2, run: true }, WSearch: { t: 2, run: true } }, dnsOk: true, admin: o.admin !== false, slow: o.slow || 0 };
  const kill = (img, force) => { w.procs = w.procs.filter(p => (p.n + '.exe').toLowerCase() !== img.toLowerCase() || (!force && (w.stubborn.has(p.n) || w.hidden.has(p.n)))); };
  const b = {
    fast: true, isAdmin: () => w.admin,
    store: { get: k => (w.data[k] === undefined ? null : JSON.parse(JSON.stringify(w.data[k]))), set: (k, v) => { if (v === null || v === undefined) delete w.data[k]; else w.data[k] = JSON.parse(JSON.stringify(v)); } },
    async regGet(k, n) { if (w.slow) await later(w.slow); return w.R[k + '|' + n] ? Object.assign({}, w.R[k + '|' + n]) : null; },
    async regSet(k, n, t, d) { w.R[k + '|' + n] = { type: t, data: d }; }, async regDel(k, n) { delete w.R[k + '|' + n]; },
    async run(f, a) {
      w.cmds.push(f + ' ' + a.join(' '));
      if (f === 'powercfg.exe') {
        if (a[0] === '/getactivescheme') return { code: 0, out: 'GUID du mode : ' + w.plan + '  (Mode)' };
        if (a[0] === '/list') return { code: 0, out: [...w.plans].join('\n') };
        if (a[0] === '-duplicatescheme') { const g = '0000000' + (++w.n) + '-2222-3333-4444-555555555555'; w.plans.add(g); return { code: 0, out: 'GUID : ' + g }; }
        if (a[0] === '/setactive') { if (o.noHigh && a[1] === C.POWER.high) return { code: 1, out: '' }; if (!w.plans.has(a[1])) return { code: 1, out: '' }; w.plan = a[1]; if (w.onPlan) w.onPlan(); return { code: 0, out: '' }; }
        if (a[0] === '/delete') { w.plans.delete(a[1]); return { code: 0, out: '' }; }
      }
      if (f === 'sc.exe') {
        const s = w.svc[a[1]]; if (!s) return { code: 1060, out: '' };
        if (a[0] === 'qc') return { code: 0, out: ' TYPE_DEMARRAGE : ' + s.t + '   ' + ({ 2: 'AUTO_START', 3: 'DEMAND_START', 4: 'DISABLED' })[s.t] };
        if (a[0] === 'query') return { code: 0, out: 'ETAT : ' + (s.run ? '4  RUNNING' : '1  STOPPED') };
        if (a[0] === 'start') { s.run = true; return { code: 0, out: '' }; } if (a[0] === 'stop') { s.run = false; return { code: 0, out: '' }; }
        if (a[0] === 'config') { if (s.locked) return { code: 5, out: 'Accès refusé' }; s.t = { disabled: 4, auto: 2, 'delayed-auto': 2, demand: 3 }[a[3]]; return { code: 0, out: '' }; }
      }
      if (f === 'taskkill.exe') { kill(a[1], a.includes('/F')); return { code: 0, out: '' }; }
      if (f === 'tasklist.exe') return { code: 0, out: w.procs.map(p => '"' + p.n + '.exe","1"').join('\r\n') };
      return { code: 0, out: '' };
    },
    async ps(name, p) {
      w.psl.push([name, p]); if (w.onPs) await w.onPs(name, p);
      if (name === 'processes') return w.procs.map(x => ({ n: x.n, id: 1, path: x.p || null, mem: 1 }));
      if (name === 'appProcs') return w.procs.map(x => ({ n: x.n, path: x.p || 'C:\\x.exe', desc: '', win: w.stubborn.has(x.n) }));
      if (name === 'games') return o.gamesFail ? null : o.games || [];
      if (name === 'dnsGet') return [{ idx: 1, name: 'Ethernet', static: '10.0.0.1', static6: '' }, { idx: 2, name: 'Wi-Fi', static: '', static6: '2001:db8::1' }];
      if (name === 'dnsSet') { w.dns = p; return w.dnsOk ? { ok: true } : { ok: false, msg: 'refus' }; }
      if (name === 'setPriority') return { ok: true, prev: ['Normal'] };
      if (name === 'pfGet') return { auto: true, set: [] };
      if (name === 'installed' || name === 'startupList') return [];
      return null;
    },
    console() {}, async open(t) { w.opened.push(t); }
  };
  w.E = createEngine(b); w.b = b; w.killed = n => w.cmds.filter(c => c.startsWith('taskkill') && c.toLowerCase().includes(n.toLowerCase()));
  return w;
}
const STEAM = [{ n: 'steamwebhelper', p: 'C:\\S\\steamwebhelper.exe' }, { n: 'steam', p: 'C:\\S\\steam.exe' }];
const CS = { name: 'CS', exe: 'D:\\J\\cs2.exe', store: 'Steam' };

(async () => {
  console.log('Boost : ne ferme jamais le jeu ni son lanceur');
  { const w = pc({ procs: STEAM.concat([{ n: 'cs2', p: CS.exe }, { n: 'Discord', p: 'C:\\D\\Discord.exe' }]), games: [CS] });
    await w.E.games(); w.E.boostConfig({ close: ['steam', 'discord'] });
    const r = await w.E.boost(true);
    eq(w.killed('steam'), [], 'jeu Steam en cours : Steam laissé ouvert'); ok(w.killed('Discord').length === 1, 'les autres applications cochées sont fermées');
    ok(r.steps.some(x => /nécessaire au jeu/.test(x) && /Steam/.test(x)), 'Boost : dit pourquoi Steam reste ouvert');
    ok(w.procs.some(p => p.n === 'cs2'), 'le jeu tourne toujours'); ok(!w.cmds.some(c => / \/T\b/.test(c)), 'jamais l’arborescence de processus (/T)');
    await w.E.boost(false); eq(w.opened, ['C:\\D\\Discord.exe'], 'arrêt : seulement ce qui avait été fermé est relancé'); }
  { const w = pc({ procs: STEAM, games: [CS] }); await w.E.games(); w.E.boostConfig({ close: ['steam'] });
    await w.E.boost(true, CS.exe); eq(w.killed('steam'), [], '« Jouer » sur un jeu Steam : Steam laissé ouvert (sinon le jeu devrait le relancer)'); }
  { const w = pc({ procs: STEAM, games: [CS] }); await w.E.games(); w.E.boostConfig({ close: ['steam'] });
    await w.E.boost(true); ok(w.killed('steam.exe').length === 1, 'aucun jeu en cours : Steam fermé comme demandé'); await w.E.boost(false);
    eq(w.opened, ['C:\\S\\steam.exe'], 'relance : programme principal, pas un programme annexe'); }
  { const w = pc({ procs: STEAM.concat([{ n: 'cs2' }]), games: [CS] }); await w.E.closeApp('steam'); ok(!w.cmds.some(c => / \/T\b/.test(c)), 'Applications › Fermer : jamais /T'); await w.E.killProc('steam'); ok(!w.cmds.some(c => / \/T\b/.test(c)), 'Moniteur › Fermer : jamais /T'); }

  console.log('Fermeture : travail non enregistré');
  { const w = pc({ procs: [{ n: 'photoshop', p: 'C:\\P\\photoshop.exe' }, { n: 'outil', p: 'C:\\P\\outil.exe' }, { n: 'chrome', p: 'C:\\C\\chrome.exe' }], stubborn: ['photoshop'], hidden: ['outil', 'chrome'] });
    w.E.setClose('proc:photoshop', true, { exe: 'photoshop', name: 'Photoshop' }); w.E.setClose('proc:outil', true, { exe: 'outil', name: 'Outil' }); w.E.setClose('chrome', true);
    const r = await w.E.boost(true);
    ok(!w.killed('photoshop').some(c => /\/F/.test(c)) && w.procs.some(p => p.n === 'photoshop'), 'fenêtre encore ouverte (question d’enregistrement) : laissée ouverte, jamais forcée');
    ok(!w.procs.some(p => p.n === 'outil'), 'application sans fenêtre restée en fond : arrêtée'); ok(!w.killed('chrome').some(c => /\/F/.test(c)), 'navigateur : jamais d’arrêt forcé');
    ok(r.steps.some(x => /attend une réponse/.test(x) && /Photoshop/.test(x)), 'dit quelle application est restée ouverte'); await w.E.boost(false); ok(!w.opened.some(x => /photoshop/.test(x)), 'application restée ouverte : pas relancée'); }

  console.log('Boost : alimentation');
  { const mine = 'abcdefab-1111-2222-3333-444444444444', w = pc({ plan: mine }); await w.E.boost(true); ok(w.plan !== mine, 'Performances ultimes pendant le Boost'); eq(Object.keys(w.E.backups()), [], 'le Boost ne compte pas comme une modification de réglage');
    await w.E.boost(false); eq(w.plan, mine, 'mode du fabricant ou personnel retrouvé à l’arrêt'); await w.E.boost(true); await w.E.boost(false); eq(w.n, 1, 'une seule copie du mode, réutilisée'); }
  { const w = pc(); let at = null; w.onPlan = () => { at = at || w.data.boostState; }; await w.E.boost(true); ok(at && at.planGuid === C.POWER.balanced, 'état enregistré avant le changement : réparable après un plantage');
    const w2 = pc(); w2.data = JSON.parse(JSON.stringify({ boostState: at })); w2.plan = 'x'; await w2.E.boost(false); eq(w2.plan, C.POWER.balanced, 'activation interrompue : mode rétabli au démarrage suivant'); }
  { const w = pc({ noHigh: true }), t = [{ id: 'powerPlan', value: 1 }]; await w.E.apply(t); eq((await w.E.states(['powerPlan'])).powerPlan, 1, 'Performances élevées absent du PC : recréé et reconnu'); await w.E.apply([{ id: 'powerPlan', value: 0 }]); await w.E.apply(t); eq(w.n, 1, 'recréé une seule fois'); }

  { const w = pc(), st = async () => (await w.E.states(['powerPlan'])).powerPlan; await w.E.boost(true); eq(await st(), 0, 'pendant le Boost : le réglage affiché reste celui choisi (le profil ne devient pas « Personnalisé »)');
    await w.E.apply([{ id: 'powerPlan', value: 1 }]); ok(w.plan !== C.POWER.high && w.plan !== C.POWER.balanced, 'choix fait pendant le Boost : le Boost garde Performances ultimes'); eq(await st(), 1, '… et le choix est affiché'); await w.E.boost(false); eq(w.plan, C.POWER.high, '… puis appliqué à l’arrêt du Boost');
    eq(w.E.backups().powerPlan.plan, C.POWER.balanced, '… avec le bon mode d’origine en sauvegarde'); }
  { const w = pc(); await w.E.boost(true); await w.E.apply([{ id: 'powerPlan', value: 2 }]); await w.E.boost(false); eq((await w.E.states(['powerPlan'])).powerPlan, 2, 'Performances ultimes choisi pendant le Boost : gardé'); }
  { const w = pc(); await w.E.snapshot(); await w.E.boost(true); await w.E.restoreOriginal(); eq([w.E.boostState(), w.plan], [null, C.POWER.balanced], 'restauration du PC pendant un Boost : Boost arrêté d’abord'); }

  console.log('Boost : un seul à la fois');
  { const w = pc(); const r = await Promise.all([w.E.boost(true), w.E.boost(true)]); eq(r.map(x => !!x.already), [false, true], 'double clic : une seule activation'); await Promise.all([w.E.boost(false), w.E.boost(false)]); eq(w.plan, C.POWER.balanced, 'double arrêt sans effet de bord'); }
  { const w = pc(); await w.E.boost(true); let stop; w.onPs = async n => { if (n === 'setPriority' && !stop) { stop = w.E.boost(false); await stop; } }; await w.E.boostGame('D:\\J\\cs2.exe'); eq(w.E.boostState(), null, 'Boost arrêté pendant le changement de priorité : il ne réapparaît pas'); }

  console.log('Réglages qui partagent une même entrée du registre');
  { const w = pc(), k = 'HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences', key = k + '|DirectXUserGlobalSettings';
    w.R[key] = { type: 'REG_SZ', data: 'VRROptimizeEnable=1;SwapEffectUpgradeEnable=0;AutoHDREnable=1;' };
    await w.E.apply([{ id: 'windowedOpt', value: true }]); eq(w.R[key].data, 'VRROptimizeEnable=1;SwapEffectUpgradeEnable=1;AutoHDREnable=1;', 'jeux fenêtrés : HDR auto et VRR gardés'); eq((await w.E.states(['windowedOpt'])).windowedOpt, true, 'reconnu actif même avec d’autres réglages');
    w.R[key].data = 'VRROptimizeEnable=0;SwapEffectUpgradeEnable=1;AutoHDREnable=1;'; await w.E.apply([{ id: 'windowedOpt', value: false }]); eq(w.R[key].data.split(';').filter(Boolean).sort(), ['AutoHDREnable=1', 'SwapEffectUpgradeEnable=0', 'VRROptimizeEnable=0'], 'retour : seule notre partie revient, un changement fait entre-temps est gardé');
    const exe = 'D:\\J\\cs2.exe', lay = 'HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AppCompatFlags\\Layers|' + exe; w.R[lay] = { type: 'REG_SZ', data: '~ RUNASADMIN HIGHDPIAWARE' };
    await w.E.apply([{ id: 'exe:fso:' + exe, value: true }]); eq(w.R[lay].data, '~ RUNASADMIN HIGHDPIAWARE DISABLEDXMAXIMIZEDWINDOWEDMODE', 'plein écran : « exécuter en administrateur » gardé'); await w.E.apply([{ id: 'exe:fso:' + exe, value: false }]); eq(w.R[lay].data, '~ RUNASADMIN HIGHDPIAWARE', 'retour à l’identique');
    await w.E.apply([{ id: 'exe:gpu:' + exe, value: true }]); eq(w.R[k + '|' + exe].data, 'GpuPreference=2;', 'carte dédiée : même écriture qu’avant'); await w.E.apply([{ id: 'exe:gpu:' + exe, value: false }]); ok(!w.R[k + '|' + exe], 'entrée vide : supprimée'); }

  console.log('Sauvegardes et restauration');
  { const w = pc({ slow: 3 }); await w.E.snapshot(); const exe = 'D:\\J\\a.exe'; await Promise.all([w.E.apply([{ id: 'exe:gpu:' + exe, value: true }]), w.E.apply([{ id: 'exe:fso:' + exe, value: true }]), w.E.apply([{ id: 'menuDelay', value: true }])]);
    eq(Object.keys(w.E.backups()).sort(), ['exe:fso:' + exe, 'exe:gpu:' + exe, 'menuDelay'], 'clics rapprochés : aucune sauvegarde perdue');
    await w.E.apply([{ id: 'powerPlan', value: 2 }]); const g = w.plan; const r = await w.E.restoreOriginal(); ok(r.ok, 'restauration sans erreur ' + JSON.stringify(r.errs));
    ok(!Object.keys(w.R).some(k => k.includes(exe)), 'PC d’origine : réglages par jeu annulés aussi'); eq([w.plan, w.plans.has(g)], [C.POWER.balanced, false], 'mode d’origine remis, mode créé par ZeroLag retiré'); eq(Object.keys(w.E.backups()), [], 'plus aucune modification');
    eq(w.dns.per, [{ idx: 1, name: 'Ethernet', servers: ['10.0.0.1'], v6: [] }, { idx: 2, name: 'Wi-Fi', servers: [], v6: ['2001:db8::1'] }], 'DNS : chaque carte réseau retrouve les siens'); }
  { const w = pc(); w.dnsOk = false; const r = await w.E.apply([{ id: 'dns', value: 1 }]); eq([r[0].ok, r[0].err], [false, 'refus'], 'DNS refusé par Windows : échec affiché'); w.dnsOk = true; await w.E.apply([{ id: 'dns', value: 1 }]); eq(w.dns.v6.length, 2, 'DNS : adresses IPv6 du même service'); }
  { const w = pc(); await w.E.apply([{ id: 'svc_Spooler', value: true }]); eq([w.svc.Spooler.t, w.svc.Spooler.run], [4, false], 'service coupé'); await w.E.apply([{ id: 'svc_Spooler', value: false }]); eq([w.svc.Spooler.t, w.svc.Spooler.run], [2, true], 'service réactivé et relancé tout de suite'); w.svc.Spooler.locked = 1; const r = await w.E.apply([{ id: 'svc_Spooler', value: true }]); ok(!r[0].ok, 'service refusé par Windows : échec affiché'); }
  { const o = { games: [CS] }, w = pc(o); w.E.addGame('E:\\M\\mien.exe', 'Mien'); await w.E.games(); o.gamesFail = true; const l = await w.E.games(); eq(l.map(g => g.name), ['CS', 'Mien'], 'lecture des jeux ratée : la liste connue est gardée'); eq(w.E.cachedGames().length, 2, 'cache intact'); }

  console.log('Registre et stockage');
  eq(reg.parseQuery('\r\nHKEY_CURRENT_USER\\X\r\n    D:\\Jeux\\\x82p\x82e.exe    REG_SZ    GpuPreference=2;\r\n', 'D:\\Jeux\\épée.exe'), { type: 'REG_SZ', data: 'GpuPreference=2;' }, 'chemin de jeu avec accents : valeur lue');
  eq(reg.parseQuery('    Autre    REG_SZ    x\r\n', 'Nom'), null, 'autre nom sans accent : ignoré');
  { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zl-')), f = path.join(dir, 'zerolag.json'); const s = storeMod.create(dir); s.set('backups', { a: 1 }); s.set('x', 2); fs.writeFileSync(f, '{"backups": {"a"'); const s2 = storeMod.create(dir);
    eq(s2.get('backups'), { a: 1 }, 'fichier abîmé : copie précédente reprise, sauvegardes gardées'); s2.set('y', 1); eq(storeMod.create(dir).get('y'), 1, 'écriture normale ensuite'); fs.rmSync(dir, { recursive: true }); }
  { const M = fs.readFileSync(path.join(__dirname, '../src/main/main.js'), 'utf8'), re = eval((M.match(/const LAUNCH_URI = (\/.*\/);/) || [])[1]);
    ok(re.test('steam://rungameid/730') && re.test('uplay://launch/635/0') && re.test('com.epicgames.launcher://apps/fn%3A4fe75bbc%3AFortnite?action=launch&silent=true'), 'adresses de lancement des magasins acceptées');
    ok(!re.test('steam://uninstall/730') && !re.test('https://exemple.fr') && !re.test('steam://rungameid/730" /x'), 'toute autre adresse refusée'); }
  console.log('\naudit : ' + pass + ' réussis, ' + fail + ' échecs'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('ÉCHEC : ' + e.stack); process.exit(1); });
