/* Test sur un VRAI Windows (machine GitHub Actions) : exécute les scripts en LECTURE SEULE et vérifie leurs réponses.
 * Rien n'est modifié sur la machine. Lancer : node tests/win-smoke.js (Windows uniquement). */
'use strict';
if (process.platform !== 'win32') { console.log('win-smoke : ignoré hors Windows'); process.exit(0); }
const B = require('../src/main/backend-win');
const { createEngine } = require('../src/shared/engine');
const mem = {}; const store = { get: k => (k in mem ? JSON.parse(JSON.stringify(mem[k])) : null), set: (k, v) => { if (v == null) delete mem[k]; else mem[k] = v; } };
let fail = 0;
const t = async (name, fn, check) => {
  const t0 = Date.now();
  try { const r = await fn(); const ok = check(r); console.log((ok ? 'OK    ' : 'ÉCHEC ') + name + ' (' + (Date.now() - t0) + ' ms) ' + JSON.stringify(r).slice(0, 160)); if (!ok) fail++; }
  catch (e) { fail++; console.log('ÉCHEC ' + name + ' : ' + e.message); }
};
(async () => {
  const isArr = r => Array.isArray(r);
  await t('isAdmin', () => B.ps('isAdmin'), r => typeof r === 'boolean');
  { const viaPs = await B.ps('isAdmin'); await t('droits admin (init) = PowerShell', () => B.create({ store, shell: {} }).init(), r => r === viaPs); }
  await t('sysinfo', () => B.ps('sysinfo'), r => r && r.cpu && r.ram > 0 && isArr(r.gpus) && r.pf && typeof r.pf.auto === 'boolean' && isArr(r.ramParts) && r.board && r.bios && typeof r.bios.ver === 'string' && isArr(r.ramMods) && (isArr(r.monitors) || r.monitors === null || typeof r.monitors === 'object'));
  { const r = await B.ps('sysinfo'); console.log('      affichage : ' + JSON.stringify(r.gpus.map(g => [g.name, g.w, g.h, g.hz, g.maxHz, g.modeHz]))); console.log('      carte mère : ' + JSON.stringify(r.board) + ' BIOS ' + JSON.stringify(r.bios) + ' écrans ' + JSON.stringify(r.monitors) + ' modes ' + JSON.stringify(r.modes) + ' mémoire ' + r.ramType); }
  await t('volumes : nom du disque', () => B.ps('volumes'), r => { const a = [].concat(r || []); return a.length > 0 && a.every(v => typeof v.disk === 'string'); });
  await t('pfGet (fichier d’échange, lecture seule)', () => B.ps('pfGet'), r => r && typeof r.auto === 'boolean' && isArr(r.set) && isArr(r.use));
  await t('gpuLite (rapport de partie, lecture seule)', () => B.ps('gpuLite', undefined, { low: true }), r => r && typeof r.gpu === 'number' && r.gpu >= 0 && r.gpu <= 100);
  await t('startupList', () => B.ps('startupList'), isArr);
  await t('installed', () => B.ps('installed'), r => isArr(r) && r.length > 0);
  await t('processes', () => B.ps('processes'), r => isArr(r) && r.some(p => /^(explorer|svchost|node)$/i.test(p.n)));
  await t('games', () => B.ps('games'), isArr);
  await t('monitor', () => B.ps('monitor'), r => r && r.cpu >= 0 && r.ramTotal > 0 && r.ramFree > 0 && isArr(r.procs) && r.procs.length > 3);
  await t('gpuQuick', () => B.ps('gpuQuick'), r => r && r.gpu >= 0 && r.vram >= 0);
  await t('memFree', () => B.ps('memFree'), r => r && r.total > 0 && r.free > 0);
  await t('svcHw', () => B.ps('svcHw'), r => r && r.bluetooth >= 0 && r.printer >= 0);
  await t('sc query', () => B.run('sc.exe', ['query', 'Winmgmt']), r => r.code === 0 && /RUNNING/.test(r.out));
  await t('dnsGet', () => B.ps('dnsGet'), isArr);
  for (const s of ['tempScan', 'shaderScan', 'recycleScan', 'wuScan', 'pkgScan', 'werScan']) await t(s, () => B.ps(s), r => r && typeof r.bytes === 'number');
  await t('browsers', () => B.ps('browsers', { go: false }), r => r && typeof r.bytes === 'number' && Array.isArray(r.list));
  await t('paramètres ZL_P', () => B.ps('fpsTaskInstall', { src: 'C:\\Windows\\System32\\é absent.exe' }), r => r && r.ok === false && /Intel/.test(r.msg)); // paramètre reçu, rien n'est installé
  await t('rpLast', () => B.ps('rpLast'), r => r && r.ok && typeof r.n === 'number');
  await t('audioReset', () => B.ps('audioReset'), r => r && typeof r.ok === 'boolean' && !!r.msg);
  { const fs = require('fs'), os = require('os'), f = n => require('path').join(os.tmpdir(), 'zl-suite-' + n); [1, 2].forEach(n => { try { fs.unlinkSync(f(n)); } catch (e) {} }); // deux commandes à la suite dans une fenêtre (DISM puis SFC)
    await t('fenêtre : deux commandes à la suite', async () => { const bk = B.create({ store, shell: {} }); bk.console('"echo a> ' + f(1) + ' & echo b> ' + f(2) + ' & exit"', 'suite'); for (let i = 0; i < 40 && !(fs.existsSync(f(1)) && fs.existsSync(f(2))); i++) await new Promise(r => setTimeout(r, 250)); await new Promise(r => setTimeout(r, 1500)); return [fs.existsSync(f(1)), fs.existsSync(f(2)), bk.consoles().includes('suite')]; }, r => r[0] && r[1] && !r[2]); }
  await t('volCare', () => B.ps('volCare'), r => r && r.ok && typeof r.trim === 'boolean' && typeof r.ss === 'boolean' && (r.task === null || typeof r.task === 'boolean'));
  await t('volumes : type, format, état', () => B.ps('volumes'), r => r.every(v => v.fs && v.op && v.health && 'media' in v && 'ph' in v && 'temp' in v));
  await t('volumes', () => B.ps('volumes'), r => Array.isArray(r) && r.length > 0 && r.some(v => v.sys) && r.every(v => /^[A-Z]$/.test(v.l) && v.size > 0));
  { const { spawn } = require('child_process'), W = [1, 2].map(() => spawn(process.execPath, ['-e', 'const t=Date.now();while(Date.now()-t<60000);'], { stdio: 'ignore' })); // deux programmes qui calculent : ils doivent être trouvés
    await t('procCpu (alertes en jeu, priorité basse) : programme gourmand trouvé', () => B.ps('procCpu', undefined, { low: true }), r => r && typeof r.rx === 'number' && r.rx >= 0 && [].concat(r.l).some(x => x && /^node$/i.test(x.n) && x.c >= 10 && x.c <= 100 && x.p)); W.forEach(c => c.kill()); }
  await t('gpuWho (jeu absent de la liste, priorité basse)', () => B.ps('gpuWho', undefined, { low: true }), r => r && Array.isArray([].concat(r.l || [])) && [].concat(r.l || []).filter(Boolean).every(x => x.n && x.g >= 0));
  await t('moniteur continu : 1re mesure puis 2e sans nouveau PowerShell', () => new Promise(res => {
    const at = []; const s = B.psStream('monitorLoop', { pp: process.pid, rt: require('os').totalmem() }, r => { at.push({ ms: Date.now() - t0, ok: !!(r && r.ramTotal > 0 && Array.isArray(r.procs)) }); if (at.length === 2) { s.stop(); res(at); } }, () => res(at));
    const t0 = Date.now(); setTimeout(() => { s.stop(); res(at); }, 30000);
  }), r => r.length === 2 && r.every(x => x.ok));
  await t('rapport : carte graphique en lecture continue (priorité basse)', () => new Promise(res => {
    const s = B.psStream('gpuLoop', { pp: process.pid, vn: true }, r => { res(r); s.stop(); }, e => { if (e !== 'arrêt') console.log('  fin : ' + String(e || '').replace(/\s+/g, ' ').slice(0, 900)); res(null); }, { low: true }); setTimeout(() => { s.stop(); res(null); }, 30000);
  }), r => r && typeof r.gpu === 'number' && typeof r.vn === 'string');
  await t('rapport : bridage du processeur et ping de la box', () => new Promise(res => {
    const s = B.psStream('gpuLoop', { pp: process.pid, ping: true }, r => { res(r); s.stop(); }, () => res(null), { low: true }); setTimeout(() => { s.stop(); res(null); }, 40000);
  }), r => r && typeof r.gpu === 'number' && (r.lim === null || typeof r.lim === 'number') && (r.pg === null || r.pg === undefined || (r.pg.n === 10 && Array.isArray([].concat(r.pg.t)))));
  await t('rapport : applications en fond (2e relevé)', () => new Promise(res => {
    let k = 0; const s = B.psStream('gpuLoop', { pp: process.pid, proc: true, game: 'jeu-absent.exe' }, r => { if (++k >= 2) { res(r); s.stop(); } }, () => res(null), { low: true }); setTimeout(() => { s.stop(); res(null); }, 60000);
  }), r => r && (r.top === null || Array.isArray([].concat(r.top))) && [].concat(r.top || []).every(p => typeof p.n === 'string' && typeof p.c === 'number'));
  await t('température NVIDIA : lecture ou absence propre', () => require('../src/main/gputemp').create().read(), r => r === null || (r.t > 0 && r.t < 130));
  await t('pilotes : lecture locale', () => B.ps('drvScan'), r => r && Array.isArray([].concat(r.err || [])) && [].concat(r.drv || []).length > 0);
  await t('pilotes : recherche Windows Update (sans installer)', () => Promise.race([B.ps('wuDrivers'), new Promise(r => setTimeout(() => r({ code: 'délai dépassé' }), 180000))]), r => r && (r.ok === true ? Array.isArray([].concat(r.list || [])) : typeof r.code === 'string'));
  await t('PresentMon : démarre, en-tête CSV avec MsBetweenPresents (administrateur)', () => new Promise(res => {
    const bin = require('../src/main/fps').exePath(); if (!bin) return res('absent');
    const { spawn } = require('child_process'); let out = '', err = '';
    const c = spawn(bin, ['--process_name', 'dwm.exe', '--output_stdout', '--no_console_stats', '--v1_metrics', '--no_track_gpu', '--no_track_input', '--no_track_display', '--session_name', 'ZeroLagHubTest', '--stop_existing_session'], { windowsHide: true });
    c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { err += d; });
    setTimeout(() => { c.kill(); spawn(bin, ['--session_name', 'ZeroLagHubTest', '--terminate_existing_session'], { windowsHide: true }); res({ head: out.split('\n')[0].slice(0, 200), lines: out.split('\n').length, err: err.slice(0, 300) }); }, 8000);
  }), r => { console.log('      PresentMon : ' + (r && r.head && /MsBetweenPresents/.test(r.head) ? 'en-tête lu' : 'pas d’en-tête (machine sans affichage ?)') + ' ' + JSON.stringify(r)); return r !== 'absent'; }); // informatif : la machine de test n'a pas forcément d'affichage
  await t('monitor disques/réseau', () => B.ps('monitor'), r => r && Array.isArray(r.disks) && r.disks.length > 0 && Array.isArray(r.net));
  await t('hlDisks', () => B.ps('hlDisks'), r => r && r.ok);
  await t('hlEvents', () => B.ps('hlEvents'), r => r && r.ok && typeof r.bsod === 'number');
  await t('hlSys', () => B.ps('hlSys'), r => r && r.ok && typeof r.reboot === 'boolean');
  await t('hlNet', () => B.ps('hlNet'), r => r && r.ok);
  await t('idxState', () => B.ps('idxState'), r => r && r.ok && Array.isArray(r.inc) && Array.isArray(r.exc));
  await t('regGet', () => B.create({ store, shell: {} }).regGet('HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion', 'CurrentBuild'), r => r && r.type === 'REG_SZ' && /^\d+$/.test(r.data));
  await t('regGet absent', () => B.create({ store, shell: {} }).regGet('HKCU\\Software\\ZeroLagTest', 'Rien'), r => r === null);
  await t('powercfg', () => B.run('powercfg.exe', ['/getactivescheme']), r => r.code === 0 && /[0-9a-f]{8}-/i.test(r.out));
  await t('tasklist', () => B.run('tasklist.exe', ['/fo', 'csv', '/nh']), r => r.code === 0 && /"/.test(r.out));
  const be = B.create({ store, shell: {} }); await be.init();
  const E = createEngine(be);
  await t('états de toutes les optimisations', () => E.states(), r => Object.values(r).every(v => !(v && v.err)));
  console.log(fail ? fail + ' échec(s)' : 'win-smoke : tout réussi');
  process.exit(fail ? 1 : 0);
})();
