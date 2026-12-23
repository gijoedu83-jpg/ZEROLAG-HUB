/* Essai du moteur sur un VRAI Windows jetable (GitHub Actions, administrateur) : modifie la machine puis vérifie le retour à l'identique.
 * À ne pas lancer sur un PC personnel. */
'use strict';
if (process.platform !== 'win32' || !process.env.GITHUB_ACTIONS) { console.log('essai moteur : seulement sur la machine de test'); process.exit(0); }
const fs = require('fs'), path = require('path'), { spawn, execFileSync } = require('child_process');
const T = process.env.ZLT; fs.mkdirSync(T, { recursive: true });
const TMP = path.join(T, 'temp'); fs.mkdirSync(TMP, { recursive: true }); process.env.TEMP = process.env.TMP = TMP;
const B = require('../../src/main/backend-win'), { createEngine } = require('../../src/shared/engine'), C = require('../../src/shared/catalog');
const store = require('../../src/main/store').create(path.join(T, 'donnees'));
const later = ms => new Promise(r => setTimeout(r, ms));
let fail = 0; const ok = (c, m, x) => { console.log((c ? 'OK    ' : 'ÉCHEC ') + m + (x === undefined ? '' : ' ' + JSON.stringify(x).slice(0, 500))); if (!c) fail++; };
const until = async (f, ms) => { for (let t = 0; t < ms; t += 250) { if (await f()) return true; await later(250); } return false; };
const part = async (n, f) => { const t = Date.now(); console.log('--- ' + n); try { await f(); } catch (e) { ok(false, n + ' : ' + e.stack); } console.log('    (' + (Date.now() - t) + ' ms)'); };
const run = (f, a) => B.run(f, a), running = async n => (await run('tasklist.exe', ['/fo', 'csv', '/nh'])).out.toLowerCase().includes('"' + n.toLowerCase() + '"');
const plan = async () => ((await run('powercfg.exe', ['/getactivescheme'])).out.match(/[0-9a-f-]{36}/i) || [''])[0].toLowerCase();

(async () => {
  const be = B.create({ store, shell: { openPath: async () => 'non utilisé', openExternal: async () => { throw new Error('non utilisé'); } } }); ok(await be.init() === true, 'administrateur');
  const E = createEngine(be); await E.snapshot();

  // Vieillit un élément et tout ce qu'il contient (création et modification)
  const age = (p, j) => execFileSync('powershell.exe', ['-NoProfile', '-Command', "$d=(Get-Date).AddDays(-" + j + "); foreach($i in @(Get-ChildItem -LiteralPath $env:ZLA -Recurse -Force)+@(Get-Item -LiteralPath $env:ZLA -Force)){ if($i){ $i.CreationTime=$d; $i.LastWriteTime=$d } }"], { env: Object.assign({}, process.env, { ZLA: p }) });
  const put = (p, n) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.alloc(n)); return p; }, has = p => fs.existsSync(p);
  await part('Nettoyage : fichiers temporaires', async () => {
    const cible = path.join(T, 'documents'), t = n => path.join(TMP, n); put(path.join(cible, 'precieux.bin'), 900000);
    put(t('vieux\\sous\\f.tmp'), 200000); put(t('neuf\\f.tmp'), 1000); put(t('melange\\vieux.bin'), 1000); put(t('seul.log'), 10); fs.mkdirSync(t('encours')); fs.copyFileSync(path.join(T, 'fenetre.exe'), t('encours\\zlencours.exe')); put(t('encours\\aide.dll'), 1000);
    for (const n of ['vieux', 'melange', 'seul.log', 'encours']) age(t(n), 2);
    put(t('melange\\sous\\neuf.bin'), 1000); age(t('melange\\vieux.bin'), 2); fs.symlinkSync(cible, t('vieux\\sous\\lien'), 'junction'); fs.symlinkSync(cible, t('lien2'), 'junction');
    const c = spawn(t('encours\\zlencours.exe'), ['fond'], { detached: true, stdio: 'ignore' }); c.unref(); await until(() => running('zlencours.exe'), 5000);
    const m = await B.ps('tempScan'), r = await B.ps('tempClean'); ok(m.bytes >= 200010 && m.bytes < 900000, 'taille annoncée sans le contenu des jonctions', m); ok(r.ok && r.freed + r.left === m.bytes && r.freed >= 200010, 'libéré = annoncé', r);
    ok(!has(t('vieux')) && !has(t('seul.log')), 'anciens fichiers supprimés'); ok(has(t('neuf\\f.tmp')) && has(t('melange\\vieux.bin')) && has(t('melange\\sous\\neuf.bin')), 'dossier contenant un fichier récent gardé en entier');
    ok(has(t('encours\\aide.dll')), 'dossier d’un programme en cours gardé en entier'); ok(has(path.join(cible, 'precieux.bin')), 'dossier visé par une jonction intact'); // « lien2 » : changer la date d'une jonction change celle de sa cible ; elle reste donc « récente » et gardée, c'est voulu
    process.kill(c.pid);
  });
  await part('Nettoyage : installateurs, rapports, corbeille', async () => {
    const D = process.env.SystemDrive + '\\', W = process.env.SystemRoot + '\\', nv = D + 'NVIDIA\\DisplayDriver\\', amd = D + 'AMD\\';
    put(nv + '560.94\\Win11\\setup.exe', 90000); put(nv + 'perso\\a', 10); put(amd + 'AMD-Software-Installer\\Setup.exe', 1000); put(amd + 'MesJeux\\Setup.exe', 10); age(D + 'NVIDIA', 9); age(D + 'AMD', 9); put(nv + '572.16\\setup.exe', 100);
    let m = await B.ps('pkgScan'), r = await B.ps('pkgClean'); ok(m.bytes === 91000 && r.freed === 91000 && !r.left, 'anciens installateurs supprimés', [m, r]); ok(!has(nv + '560.94') && !has(amd + 'AMD-Software-Installer') && has(nv + '572.16\\setup.exe') && has(nv + 'perso\\a') && has(amd + 'MesJeux\\Setup.exe'), 'le récent et vos dossiers gardés');
    const k = W + 'LiveKernelReports\\WATCHDOG\\', md = W + 'Minidump\\'; put(k + 'vieux.dmp', 5000); put(md + 'vieux.dmp', 7000); age(k + 'vieux.dmp', 40); age(md + 'vieux.dmp', 40); put(k + 'neuf.dmp', 10); put(md + 'neuf.dmp', 10);
    m = await B.ps('werScan'); r = await B.ps('werClean'); ok(m.bytes >= 12000 && r.freed + r.left === m.bytes, 'rapports : libéré = annoncé', [m, r]); ok(!has(k + 'vieux.dmp') && !has(md + 'vieux.dmp') && has(k + 'neuf.dmp') && has(md + 'neuf.dmp'), 'rapports de moins de 30 jours gardés');
    const f = put(path.join(T, 'a-jeter.bin'), 50000), z = await B.ps('recycleScan'); execFileSync('powershell.exe', ['-NoProfile', '-Command', "Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($env:ZLA,'OnlyErrorDialogs','SendToRecycleBin')"], { env: Object.assign({}, process.env, { ZLA: f }) });
    m = await B.ps('recycleScan'); r = await B.ps('recycleClean'); ok(m.bytes >= z.bytes + 50000, 'corbeille mesurée', [z, m]); ok(r.freed >= 50000 && r.left === 0, 'corbeille vidée', r); ok((await B.ps('recycleScan')).bytes === 0, 'corbeille vide : 0 affiché');
  });
  await part('Nettoyage : Windows Update', async () => {
    const W = process.env.SystemRoot + '\\SoftwareDistribution\\Download\\', K = 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\WindowsUpdate\\Auto Update\\RebootRequired', O = process.env.SystemDrive + '\\Windows.old';
    const wu = async () => /RUNNING/.test((await run('sc.exe', ['query', 'wuauserv'])).out); let m = await B.ps('wuScan'); console.log('      au départ : ' + JSON.stringify(m)); ok(m.old === false, 'pas d’ancien Windows signalé');
    put(W + 'zlvieux\\a.cab', 30000); age(W + 'zlvieux', 9); put(W + 'zlneuf\\a.cab', 1000); const mine = m.hold !== 'reboot'; if (mine) await run('reg.exe', ['add', K, '/f']);
    m = await B.ps('wuScan'); let r = await E.action('wuClean', 'run'); ok(m.hold && m.bytes === 0 && r.ok === false && r.hold && /redémarr|installe/.test(r.msg) && has(W + 'zlvieux\\a.cab'), 'redémarrage en attente : rien n’est touché', [m, r]);
    if (mine) { await run('reg.exe', ['delete', K, '/f']); await run('sc.exe', ['stop', 'TrustedInstaller']); await until(async () => !(await B.ps('wuScan')).hold, 40000); m = await B.ps('wuScan');
      if (m.hold) console.log('      Windows occupé (' + m.hold + ') : suppression non essayée');
      else { const on = await wu(); r = await E.action('wuClean', 'run'); await later(1500); ok(m.bytes >= 30000 && r.ok && r.freed >= 30000 && !has(W + 'zlvieux'), 'restes supprimés', [m, r]); ok(has(W + 'zlneuf\\a.cab'), 'téléchargement de la semaine gardé'); ok(await wu() === on, 'service laissé dans le même état', on); } } else console.log('      redémarrage déjà en attente sur cette machine : suppression non essayée');
    if (!has(O)) { fs.mkdirSync(O); age(O, 12); ok((await B.ps('wuScan')).old === true, 'ancien Windows de plus de 10 jours signalé'); fs.rmdirSync(O); }
  });
  await part('Registre : accents, partage', async () => {
    const exe = 'D:\\Jeux\\Épée été\\héros.exe', K = 'HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences';
    await be.regSet(K, exe, 'REG_SZ', 'AutoHDREnable=1;'); ok(((await be.regGet(K, exe)) || {}).data === 'AutoHDREnable=1;', 'nom avec accents relu', await be.regGet(K, exe));
    let r = await E.apply([{ id: 'exe:gpu:' + exe, value: true }]); ok(r[0].ok && (await be.regGet(K, exe)).data === 'AutoHDREnable=1;GpuPreference=2;', 'carte dédiée ajoutée sans perdre le HDR auto', await be.regGet(K, exe)); ok((await E.exeStates(exe))['exe:gpu:' + exe] === true, 'interrupteur reconnu allumé');
    r = await E.apply([{ id: 'exe:gpu:' + exe, value: false }]); ok((await be.regGet(K, exe)).data === 'AutoHDREnable=1;', 'retour à l’identique'); await be.regDel(K, exe);
  });
  await part('Touches rémanentes et fréquence variable', async () => {
    const A = 'HKCU\\Control Panel\\Accessibility\\', K = ['StickyKeys', 'ToggleKeys', 'Keyboard Response'], D = ['HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences', 'DirectXUserGlobalSettings'];
    const rd = async () => (await Promise.all(K.map(k => be.regGet(A + k, 'Flags')))).map(v => v && v.data), was = await rd(), dw = await be.regGet(...D); console.log('      valeurs de Windows : ' + JSON.stringify(was) + ' ' + JSON.stringify(dw));
    let r = await E.apply([{ id: 'stickyKeys', value: true }, { id: 'vrrWindow', value: true }]); const on = await rd(); ok(r.every(y => y.ok) && on.every((v, i) => !(Number(v) & 4) && (Number(v) | 4) === (Number(was[i] === null ? on[i] : was[i]) | 4)), 'seul le raccourci est coupé', on); ok(/VRROptimizeEnable=1;/.test((await be.regGet(...D)).data), 'fréquence variable écrite');
    r = await E.apply([{ id: 'stickyKeys', value: false }, { id: 'vrrWindow', value: false }]); ok(JSON.stringify(await rd()) === JSON.stringify(was) && JSON.stringify(await be.regGet(...D)) === JSON.stringify(dw), 'retour à l’identique');
    // Le nom du réglage existe bien dans Windows (deux orthographes circulent)
    const S32 = path.join(process.env.SystemRoot, 'System32'), found = {}; for (const f of fs.readdirSync(S32).filter(n => /^(dxgi|d3d1[012]|d3d11on12|d3d12core|dxcore|dwmcore|directxdatabasehelper|settingshandlers_display|systemsettings.*|dxgwdi|dxdiagn?)\.dll$/i.test(n))) { let b; try { b = fs.readFileSync(path.join(S32, f)); } catch (e) { continue; }
      for (const n of ['VRROptimizeEnable', 'VRROptimzeEnable', 'SwapEffectUpgradeEnable']) if (b.includes(Buffer.from(n, 'utf16le')) || b.includes(Buffer.from(n))) (found[n] = found[n] || []).push(f); }
    ok(!!found.VRROptimizeEnable, 'nom du réglage présent dans Windows', found);
  });
  await part('Mise à jour depuis la 1.1.14 : fonctions retirées', async () => {
    const OLD = path.join(T, 'ancien', 'src', 'shared', 'engine.js'); if (!fs.existsSync(OLD)) return ok(false, 'ancienne version absente');
    const O = require(OLD).createEngine(be), PT = ['HKLM\\SYSTEM\\CurrentControlSet\\Control\\Power\\PowerThrottling', 'PowerThrottlingOff'], IF = ['HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Image File Execution Options\\zlessai.exe\\PerfOptions', 'CpuPriorityClass'], X = ['XblAuthManager', 'XblGameSave', 'XboxNetApiSvc'];
    const st = async () => JSON.stringify([await be.regGet(...PT), await be.regGet(...IF), await Promise.all(X.map(s => E._H.svc.startType(s)))]), was = await st(); console.log('      avant : ' + was);
    const r = await O.apply([{ id: 'powerThrottling', value: true }].concat(X.map(s => ({ id: 'svc_' + s, value: true })), [{ id: 'exe:prio:C:\\Jeux\\zlessai.exe', value: true }, { id: 'exe:prio:D:\\Copie\\zlessai.exe', value: true }])); ok(r.every(y => y.ok), 'activées par la 1.1.14', r); const mid = await st(); ok(mid !== was, 'valeurs changées', mid);
    const d = await E.retireOld(); ok(d.done.length === 6 && !d.wait.length, 'rétablies à l’ouverture de la nouvelle version', d); ok(await st() === was, 'Windows exactement comme avant', await st());
  });
  await part('Icônes et miniatures', async () => {
    const D = path.join(process.env.LOCALAPPDATA, 'Microsoft', 'Windows', 'Explorer'); fs.mkdirSync(D, { recursive: true }); for (const n of ['iconcache_zl.db', 'thumbcache_zl.db', 'garder.txt']) fs.writeFileSync(path.join(D, n), 'x');
    const av = await running('explorer.exe'), r = await B.ps('iconsReset'); ok(r.ok && r.was >= 2 && /Icônes/.test(r.msg), 'réparation faite', r); ok(!fs.existsSync(path.join(D, 'iconcache_zl.db')) && !fs.existsSync(path.join(D, 'thumbcache_zl.db')) && fs.existsSync(path.join(D, 'garder.txt')), 'caches supprimés, rien d’autre'); ok(await until(() => running('explorer.exe'), 8000), 'Explorateur relancé', { avant: av }); fs.unlinkSync(path.join(D, 'garder.txt'));
  });
  await part('Alimentation', async () => {
    const m = ((await run('powercfg.exe', ['-duplicatescheme', C.POWER.balanced])).out.match(/[0-9a-f-]{36}/i) || [''])[0].toLowerCase(); await run('powercfg.exe', ['/changename', m, 'Mode fabricant']); await run('powercfg.exe', ['/setactive', m]);
    ok(await plan() === m, 'mode du fabricant actif', m); E.boostConfig({ close: [], sync: false, memCheck: false }); const r = await E.boost(true); const p = await plan(); ok(p !== m && p === store.get('ultimateGuid') && (await E.states(['powerPlan'])).powerPlan === -1, 'Boost : Performances ultimes, réglage affiché inchangé', r.steps);
    ok((await run('sc.exe', ['query', 'WSearch'])).out.length > 0, 'état des services lu', E.boostState().paused); await E.boost(false); ok(await plan() === m, 'mode du fabricant retrouvé', await plan());
    await E.apply([{ id: 'powerPlan', value: 2 }]); const u = await plan(); const x = await E.restoreOriginal(); ok(x.ok, 'PC d’origine restauré', x); ok(!(await run('powercfg.exe', ['/list'])).out.toLowerCase().includes(u), 'mode créé par ZeroLag retiré'); await run('powercfg.exe', ['/delete', m]);
  });
  await part('Services', async () => {
    const q = async () => [await E._H.svc.startType('Spooler'), /RUNNING/.test((await run('sc.exe', ['query', 'Spooler'])).out)]; await run('sc.exe', ['config', 'Spooler', 'start=', 'auto']); await run('sc.exe', ['start', 'Spooler']); await until(async () => (await q())[1], 10000);
    let r = await E.apply([{ id: 'svc_Spooler', value: true }]); await until(async () => !(await q())[1], 10000); ok(r[0].ok && (await q()).join() === 'disabled,false', 'service coupé', await q());
    r = await E.apply([{ id: 'svc_Spooler', value: false }]); ok(await until(async () => (await q()).join() === 'auto,true', 10000), 'service réactivé et relancé', await q());
  });
  await part('DNS', async () => {
    const a = await B.ps('dnsGet'); ok(Array.isArray(a) && a.every(x => 'static6' in x), 'lecture par carte réseau', a);
    if (a.length) { const r = await E.apply([{ id: 'dns', value: 1 }]); const b = await B.ps('dnsGet'); ok(r[0].ok && b.every(x => /1\.1\.1\.1/.test(x.static)), 'Cloudflare appliqué', [r, b]); ok((await E.states(['dns'])).dns === 1, 'reconnu');
      const d = await B.ps('dnsSet', { per: a.map(x => ({ idx: x.idx, name: x.name, servers: x.static.split(/[ ,]+/).filter(Boolean), v6: x.static6.split(/[ ,]+/).filter(Boolean) })) }); const c = await B.ps('dnsGet'); ok(d.ok && JSON.stringify(c) === JSON.stringify(a), 'retour à l’identique', c); } else console.log('      aucune carte physique');
  });
  await part('Fermeture des applications', async () => {
    const F = path.join(T, 'fenetre.exe'), L = { zlnormal: 'normal', zlquestion: 'question', zlfond: 'fond' }; for (const n in L) { fs.copyFileSync(F, path.join(T, n + '.exe')); spawn(path.join(T, n + '.exe'), [L[n]], { detached: true, stdio: 'ignore' }).unref(); E.setClose('proc:' + n, true, { exe: n, name: n }); }
    await until(async () => (await running('zlnormal.exe')) && (await running('zlquestion.exe')) && (await running('zlfond.exe')), 8000); await later(1000); console.log('      ouverts : ' + (await Promise.all(Object.keys(L).map(async n => n + '=' + await running(n + '.exe')))).join(' ')); let t0 = Date.now();
    const r = await E.boost(true); console.log('      Boost : ' + (Date.now() - t0) + ' ms'); t0 = Date.now(); ok(!(await running('zlnormal.exe')), 'fermée normalement'); ok(await running('zlquestion.exe'), 'application qui pose une question : laissée ouverte', r.steps); ok(!(await running('zlfond.exe')), 'application sans fenêtre : arrêtée');
    ok(E.boostState().closed.map(c => c.id).sort().join() === 'proc:zlfond,proc:zlnormal', 'liste de relance exacte', E.boostState().closed); await E.boost(false); console.log('      arrêt : ' + (Date.now() - t0) + ' ms'); ok(await until(async () => await running('zlnormal.exe'), 15000), 'relancée à l’arrêt (par l’Explorateur, droits normaux)');
    for (const n in L) await run('taskkill.exe', ['/IM', n + '.exe', '/F']);
  });
  await part('Lancement des jeux', async () => {
    const d = path.join(T, 'Épée, tome=2 (été)'); fs.mkdirSync(d); const out = path.join(T, 'lance.txt'), cmd = path.join(d, 'jeu.cmd'); fs.writeFileSync(cmd, '@echo ok> "' + out + '"\r\n');
    ok(await be.openApp(cmd) === '' && await until(() => fs.existsSync(out), 15000), 'dossier avec accents, virgule et espaces'); ok(/introuvable/.test(await be.openApp('C:\\absent\\x.exe')), 'fichier absent : message clair');
    const js = path.join(T, 'uri.js'), o2 = path.join(T, 'uri.txt'); fs.writeFileSync(js, 'require("fs").writeFileSync(' + JSON.stringify(o2) + ', process.argv[2])');
    const P = 'HKCU\\Software\\Classes\\zlessai'; await run('reg.exe', ['add', P, '/ve', '/d', 'URL:zlessai', '/f']); await run('reg.exe', ['add', P, '/v', 'URL Protocol', '/d', '', '/f']); await run('reg.exe', ['add', P + '\\shell\\open\\command', '/ve', '/d', '"' + process.execPath + '" "' + js + '" "%1"', '/f']);
    const u = 'zlessai://apps/fn%3A4fe75%3AFortnite?action=launch&silent=true'; await be.openApp(u); ok(await until(() => fs.existsSync(o2) && fs.readFileSync(o2, 'utf8').length > 5, 15000) && fs.readFileSync(o2, 'utf8') === u, 'adresse de lancement transmise entière au magasin', fs.existsSync(o2) ? fs.readFileSync(o2, 'utf8') : 'rien');
  });
  await part('Détection : adresses de lancement', async () => {
    const S = path.join(T, 'Steam'), g = path.join(S, 'steamapps', 'common', 'Mon jeu'); fs.mkdirSync(g, { recursive: true }); fs.writeFileSync(path.join(g, 'jeu.exe'), Buffer.alloc(5000)); fs.writeFileSync(path.join(S, 'steamapps', 'appmanifest_4242.acf'), '"AppState"\n{\n "appid" "4242"\n "name" "Mon jeu"\n "installdir" "Mon jeu"\n}'); await be.regSet('HKCU\\Software\\Valve\\Steam', 'SteamPath', 'REG_SZ', S.replace(/\\/g, '/'));
    const M = path.join(process.env.ProgramData, 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests'), e = path.join(T, 'Epic', 'Jeu'); fs.mkdirSync(M, { recursive: true }); fs.mkdirSync(e, { recursive: true }); fs.writeFileSync(path.join(e, 'j.exe'), 'x'); fs.writeFileSync(path.join(M, 'a.item'), JSON.stringify({ DisplayName: 'Jeu Epic', InstallLocation: e, LaunchExecutable: 'j.exe', AppCategories: ['public', 'games'], CatalogNamespace: 'fn', CatalogItemId: '4fe75', AppName: 'Fortnite' }));
    const l = await E.games(), s = l.find(x => x.name === 'Mon jeu') || {}, p = l.find(x => x.name === 'Jeu Epic') || {}; ok(s.uri === 'steam://rungameid/4242' && s.store === 'Steam', 'Steam', s); ok(p.uri === 'com.epicgames.launcher://apps/fn%3A4fe75%3AFortnite?action=launch&silent=true', 'Epic', p); ok(E.cachedGames().find(x => x.name === 'Mon jeu').uri === s.uri, 'adresse gardée en mémoire');
    // Programmes du jeu : variantes, logiciel vendu par Steam, lanceur du magasin, jeu Unreal ajouté à la main, fichier disparu
    const C2 = path.join(S, 'steamapps', 'common'), man = (i, n) => fs.writeFileSync(path.join(S, 'steamapps', 'appmanifest_' + i + '.acf'), '"AppState"\n{\n "appid" "' + i + '"\n "name" "' + n + '"\n "installdir" "' + n + '"\n}');
    man(1, 'Deux versions'); put(path.join(C2, 'Deux versions', 'bin', 'jeu_dx11.exe'), 90000); put(path.join(C2, 'Deux versions', 'bin', 'jeu.exe'), 80000); put(path.join(C2, 'Deux versions', 'UnityCrashHandler64.exe'), 300000);
    man(2, 'Wallpaper Engine'); put(path.join(C2, 'Wallpaper Engine', 'wallpaper64.exe'), 90000); man(3, 'Unity'); put(path.join(C2, 'Unity', 'Mien.exe'), 600); put(path.join(C2, 'Unity', 'outil.exe'), 90000); fs.mkdirSync(path.join(C2, 'Unity', 'Mien_Data'));
    const e2 = path.join(T, 'Epic', 'Lance'); put(path.join(e2, 'PlayJeu.exe'), 1000); put(path.join(e2, 'VraiJeu.exe'), 90000); fs.writeFileSync(path.join(M, 'b.item'), JSON.stringify({ DisplayName: 'Jeu à lanceur', InstallLocation: e2, LaunchExecutable: 'PlayJeu.exe', AppCategories: ['games'] }));
    const ue = path.join(T, 'Unreal'), rac = put(path.join(ue, 'Truc.exe'), 1000), vrai = put(path.join(ue, 'Proj', 'Binaries', 'Win64', 'Truc-Win64-Shipping.exe'), 90000); put(path.join(ue, 'Proj', 'Binaries', 'Win64', 'Truc-Win64-Shipping_BE.exe'), 90000); fs.mkdirSync(path.join(ue, 'Engine')); const perdu = put(path.join(T, 'perdu.exe'), 10);
    const a1 = await E.addGame(rac), a2 = await E.addGame(perdu); fs.unlinkSync(perdu); ok(a1.ok && a1.name === 'Truc' && a2.ok, 'jeux ajoutés', [a1, a2]);
    const L = await E.games(), g1 = n => L.find(x => x.name === n) || {}; ok(/jeu_dx11\.exe$/.test(g1('Deux versions').exe) && (g1('Deux versions').also || []).join() === 'jeu.exe', 'variantes du jeu', g1('Deux versions')); ok(!L.some(x => /Wallpaper/.test(x.name)), 'Wallpaper Engine écarté'); ok(/Mien\.exe$/.test(g1('Unity').exe), 'jeu Unity : le bon programme', g1('Unity').exe);
    ok(g1('Jeu à lanceur').alt[0] === 'VraiJeu.exe' && g1('Jeu à lanceur').real === path.join(e2, 'VraiJeu.exe'), 'vrai programme derrière le lanceur', g1('Jeu à lanceur')); ok(g1('Truc').real === vrai && g1('Truc').alt.join() === 'Truc-Win64-Shipping.exe' && !g1('Truc').gone, 'jeu Unreal ajouté par sa racine', g1('Truc')); ok(g1('perdu').gone === true, 'fichier disparu signalé', g1('perdu'));
    ok(!(await E.addGame(vrai)).ok, 'vrai programme déjà connu : pas de doublon');
    const nf = path.join(process.env.SystemRoot, 'System32', 'notepad.exe'), inf = await B.ps('exeInfo', { exe: nf }); ok(/Windows/.test(inf.prod) && inf.desc.length > 2, 'nom écrit dans le programme', inf);
    { const c = spawn(path.join(T, 'fenetre.exe'), ['normal'], { detached: true, stdio: 'ignore' }); c.unref(); await later(2500); const o = await E.openProcs(), P = await B.ps('appProcs'); ok(o.some(x => /fenetre\.exe$/i.test(x.exe) && x.mem > 0 && !x.lock), 'jeu ouvert proposé', o); ok(Array.isArray(P) && P.some(x => x.path && !x.up), 'lecture des applications', P.filter(x => x.up).slice(0, 5)); try { process.kill(c.pid); } catch (x) {} }
    for (const g of [rac, perdu]) await E.removeGame(g); ok(!(await E.games()).some(x => x.store === 'Ajouté'), 'jeux retirés');
    const m = await B.ps('monitor'); ok(typeof m.gpu === 'number' && m.gpu >= 0 && m.gpu <= 100, 'moniteur : carte graphique', m.gpu);
  });
  await part('Détection : Riot, Rockstar, HoYoverse, Roblox, Minecraft', async () => {
    const J = path.join(T, "Jeux d'été"), PD = path.join(process.env.ProgramData, 'Riot Games'), sl = p => p.replace(/\\/g, '/'), reg = (k, n, v) => run('reg.exe', ['add', k].concat(n ? ['/v', n] : ['/ve'], ['/d', v, '/f']));
    // Riot : client, deux jeux, un jeu désinstallé (fiche restée) et une fiche inconnue
    const rc = put(path.join(J, 'Riot Client', 'RiotClientServices.exe'), 500), val = put(path.join(J, 'VALORANT', 'live', 'ShooterGame', 'Binaries', 'Win64', 'VALORANT-Win64-Shipping.exe'), 90000), lol = put(path.join(J, 'League of Legends', 'Game', 'League of Legends.exe'), 90000);
    const meta = (id, loc) => { const d = path.join(PD, 'Metadata', id); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, id + '.product_settings.yaml'), 'auto_patching_enabled_by_player: true\nlocale_data:\n    default_locale: "fr_FR"\nproduct_install_full_path: "' + sl(loc) + '"\nproduct_install_root: "' + sl(J) + '/"\nshortcut_name: "x.lnk"\n'); };
    fs.mkdirSync(PD, { recursive: true }); fs.writeFileSync(path.join(PD, 'RiotClientInstalls.json'), JSON.stringify({ rc_default: sl(rc), rc_live: sl(rc) })); meta('valorant.live', path.join(J, 'VALORANT', 'live')); meta('league_of_legends.live', path.join(J, 'League of Legends')); meta('bacon.live', 'Z:\\absent\\LoR'); meta('Riot Client.', J);
    // Rockstar : registre ; GTA avec son petit programme de lancement, RDR2 sans, le lanceur lui-même ignoré
    const RK = 'HKLM\\SOFTWARE\\WOW6432Node\\Rockstar Games\\', g5 = path.join(J, 'Grand Theft Auto V'), rd = path.join(J, 'Red Dead Redemption 2'); put(path.join(g5, 'PlayGTAV.exe'), 900); put(path.join(g5, 'GTA5.exe'), 90000); put(path.join(g5, 'GTA5_BE.exe'), 95000); put(path.join(g5, 'GTAVLauncher.exe'), 99000); put(path.join(rd, 'RDR2.exe'), 90000); put(path.join(rd, 'Redistributables', 'Social-Club-Setup.exe'), 99000); put(path.join(J, 'Launcher', 'Launcher.exe'), 90000);
    await reg(RK + 'Grand Theft Auto V', 'InstallFolder', g5); await reg(RK + 'Launcher', 'InstallFolder', path.join(J, 'Launcher')); const UN = 'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\{zlessai}'; await reg(UN, 'DisplayName', 'Red Dead Redemption 2'); await reg(UN, 'InstallLocation', rd); await reg(UN, 'UninstallString', '\\"C:\\Program Files\\Rockstar Games\\Launcher\\Launcher.exe\\" -enableFullMode -uninstall=rdr2');
    // HoYoverse : numéro de version quelconque ; un jeu sans dossier est ignoré
    const sr = path.join(J, 'Star Rail Games'); put(path.join(sr, 'StarRail.exe'), 700); put(path.join(sr, 'UnityCrashHandler64.exe'), 90000); fs.mkdirSync(path.join(sr, 'StarRail_Data')); await reg('HKCU\\Software\\Cognosphere\\HYP\\1_2\\hkrpg_global', 'GameInstallPath', sr); await reg('HKCU\\Software\\Cognosphere\\HYP\\1_2\\nap_global', 'GameInstallPath', 'Z:\\absent');
    // Roblox et Minecraft Java
    const rv = n => path.join(process.env.LOCALAPPDATA, 'Roblox', 'Versions', 'version-' + n, 'RobloxPlayerBeta.exe'), RP = 'HKCU\\Software\\Classes\\roblox-player\\shell\\open\\command'; put(rv('aaa'), 9000); await reg(RP, '', '\\"' + rv('aaa') + '\\" %1');
    const jv = put(path.join(process.env.APPDATA, '.minecraft', 'runtime', 'java-runtime-delta', 'windows-x64', 'java-runtime-delta', 'bin', 'javaw.exe'), 5000);
    let L = await E.games(); const g = n => L.find(x => x.name === n) || {}; console.log('      ' + L.map(x => x.name + ' (' + x.store + ')').join(', '));
    ok(g('VALORANT').exe === val && g('VALORANT').run === rc && g('VALORANT').arg === '--launch-product=valorant --launch-patchline=live' && g('VALORANT').store === 'Riot', 'VALORANT', g('VALORANT')); ok(g('League of Legends').exe === lol && g('League of Legends').hold === 'LeagueClient.exe', 'League of Legends', g('League of Legends')); ok(L.filter(x => x.store === 'Riot').length === 2, 'jeux Riot désinstallés ignorés');
    ok(/PlayGTAV\.exe$/.test(g('Grand Theft Auto V').exe) && g('Grand Theft Auto V').real === path.join(g5, 'GTA5.exe') && g('Grand Theft Auto V').alt.join() === 'GTA5.exe' && !g('Grand Theft Auto V').also, 'GTA V : vrai programme derrière le lanceur', g('Grand Theft Auto V')); ok(g('Red Dead Redemption 2').exe === path.join(rd, 'RDR2.exe'), 'RDR2 trouvé par sa désinstallation', g('Red Dead Redemption 2')); ok(L.filter(x => x.store === 'Rockstar').length === 2, 'lanceur Rockstar ignoré, aucun doublon');
    ok(g('Honkai: Star Rail').exe === path.join(sr, 'StarRail.exe') && L.filter(x => x.store === 'HoYoverse').length === 1, 'HoYoverse', g('Honkai: Star Rail')); ok(g('Roblox').exe === rv('aaa') && !g('Roblox').run, 'Roblox', g('Roblox')); ok(g('Minecraft: Java Edition').exe === jv, 'Minecraft Java', g('Minecraft: Java Edition'));
    // Roblox mis à jour : nouveau dossier, le réglage Windows et le nom choisi suivent ; masqué, il ne revient pas
    await E.apply([{ id: 'exe:fso:' + rv('aaa'), value: true }]); E.renameGame(rv('aaa'), 'Mon Roblox'); put(rv('bbb'), 9000); fs.rmSync(path.dirname(rv('aaa')), { recursive: true }); L = await E.games(); const st = await E.exeStates(rv('bbb')), so = await E.exeStates(rv('aaa')); ok(g('Mon Roblox').exe === rv('bbb') && st['exe:fso:' + rv('bbb')] === true && so['exe:fso:' + rv('aaa')] === false, 'Roblox mis à jour : dossier retrouvé, réglage et nom suivis', [g('Mon Roblox'), st]);
    const rm = await E.removeGame(rv('bbb')); L = await E.games(); ok(rm.hidden && rm.back === 1 && !L.some(x => x.store === 'Roblox') && (await E.exeStates(rv('bbb')))['exe:fso:' + rv('bbb')] === false, 'masqué : réglage rendu, absent après une nouvelle recherche', rm);
    // Exemplaires ouverts : avec et sans fenêtre
    const rp = path.join(T, 'RobloxPlayerBeta.exe'); fs.copyFileSync(path.join(T, 'fenetre.exe'), rp); const c1 = spawn(rp, ['fond'], { detached: true, stdio: 'ignore' }); c1.unref(); await later(1500); let W = await E.procWin('robloxplayerbeta.exe'); ok(W.length === 1 && W[0].win === false && W[0].path.toLowerCase() === rp.toLowerCase(), 'exemplaire sans fenêtre', W); const c2 = spawn(rp, ['normal'], { detached: true, stdio: 'ignore' }); c2.unref(); await later(2000); W = await E.procWin('robloxplayerbeta.exe'); ok(W.length === 2 && W.some(x => x.win), 'exemplaire avec fenêtre', W); for (const c of [c1, c2]) try { process.kill(c.pid); } catch (x) {} ok((await E.procWin('absent.exe')).length === 0, 'programme fermé : liste vide');
  });
  console.log(fail ? fail + ' échec(s)' : 'essai moteur : tout réussi'); process.exit(fail ? 1 : 0);
})();
