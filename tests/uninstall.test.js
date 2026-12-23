/* Désinstalleur : règles et déroulement complet sur un faux Windows (dossiers réels, chemins Windows traduits). Lancer : node tests/uninstall.test.js */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const U = require('../src/main/uninstall');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  ÉCHEC : ' + m + (x === undefined ? '' : ' ' + JSON.stringify(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const ENV = { ProgramFiles: 'C:\\Program Files', 'ProgramFiles(x86)': 'C:\\Program Files (x86)', ProgramData: 'C:\\ProgramData', LOCALAPPDATA: 'C:\\Users\\J\\AppData\\Local', APPDATA: 'C:\\Users\\J\\AppData\\Roaming', SystemRoot: 'C:\\Windows', USERPROFILE: 'C:\\Users\\J', PUBLIC: 'C:\\Users\\Public' };
const E = U.dirs(ENV), KU = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\', KM = KU.replace('HKCU:\\Software', 'HKLM:\\SOFTWARE');

console.log('Dossiers jamais proposés');
for (const p of ['C:\\', 'C:', 'D:\\', 'C:\\Windows', 'C:\\Windows\\System32\\X', 'C:\\Program Files', 'C:\\Program Files (x86)', 'C:\\Program Files\\Common Files', 'C:\\Program Files\\Common Files\\Steam', 'C:\\Program Files\\Windows Defender', 'C:\\Program Files\\WindowsApps\\X', 'C:\\Program Files (x86)\\Microsoft\\Edge', 'C:\\ProgramData', 'C:\\ProgramData\\Microsoft\\X', 'C:\\ProgramData\\Package Cache\\X',
  'C:\\Users', 'C:\\Users\\J', 'C:\\Users\\J\\Documents\\Zoom', 'C:\\Users\\J\\Desktop\\Outil', 'C:\\Users\\J\\Saved Games\\X', 'C:\\Users\\J\\AppData', 'C:\\Users\\J\\AppData\\Local', 'C:\\Users\\J\\AppData\\Local\\Temp\\X', 'C:\\Users\\J\\AppData\\Local\\Microsoft\\X', 'C:\\Users\\J\\AppData\\Local\\Packages\\X', 'C:\\Users\\J\\AppData\\Local\\Programs', 'C:\\Users\\J\\AppData\\Roaming\\Microsoft', 'C:\\Users\\Autre\\AppData\\Local\\Zoom',
  'D:\\Games', 'D:\\Jeux', 'E:\\SteamLibrary\\steamapps', 'C:\\Riot Games', 'C:\\Program Files\\Google', 'C:\\Program Files\\NVIDIA Corporation', 'C:\\Users\\J\\AppData\\Roaming\\Mozilla', 'C:\\Program Files\\..\\Windows\\System32', '\\\\serveur\\partage\\X', 'C:\\Program Files\\X*', '', null, 'Zoom']) ok(U.zone(p, E) === null, 'refusé : ' + p, U.zone(p, E));
for (const [p, w] of [['C:\\Program Files\\Zoom', 'prog'], ['"C:\\Program Files\\Zoom\\"', 'prog'], ['C:\\Program Files\\Google\\Chrome', 'prog'], ['C:\\Users\\J\\AppData\\Local\\Programs\\Zoom', 'prog'], ['C:\\Users\\J\\AppData\\Local\\Discord', 'local'], ['C:\\Users\\J\\AppData\\Roaming\\Zoom', 'roam'], ['C:\\Users\\J\\AppData\\LocalLow\\Studio', 'low'], ['C:\\ProgramData\\Zoom', 'data'], ['D:\\Jeux\\Doom', 'prog'], ['C:\\Riot Games\\VALORANT', 'prog']]) eq(U.zone(p, E), w, 'zone de ' + p);

console.log('Noms, versions, éditeurs');
for (const [a, b] of [['7-Zip 24.08 (x64)', '7-Zip'], ['WinRAR 7.10 (64-bit)', 'WinRAR'], ['Python 3.11.5 (64-bit)', 'Python'], ['Far Cry® 5', 'Far Cry 5'], ['Notepad++ (64-bit x64)', 'Notepad++'], ['OBS Studio', 'OBS Studio'], ['Outil v2.1 - ', 'Outil']]) eq(U.clean(a), b, 'nom de ' + a);
eq(U.namesOf({ name: 'VLC media player', loc: 'C:\\Program Files\\VideoLAN\\VLC', icon: 'C:\\Program Files\\VideoLAN\\VLC\\vlc.exe' }, E), ['vlcmediaplayer', 'vlc'], 'noms de VLC');
eq(U.namesOf({ name: 'Google Chrome', loc: 'C:\\Program Files\\Google\\Chrome\\Application', icon: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' }, E), ['googlechrome', 'chrome'], 'mots courants ignorés');
eq(U.namesOf({ name: 'Microsoft', loc: 'D:\\Games', icon: 'C:\\Windows\\Installer\\x.exe' }, E), [], 'aucun nom sûr');
eq([U.pubName('Microsoft Corporation'), U.pubName('Google LLC'), U.pubName('The Document Foundation'), U.pubName('Ubisoft S.A.'), U.pubName('Éditeur Test SARL'), U.pubName('Maxon GmbH & Co. KG'), U.pubName('')], ['', 'google', 'documentfoundation', 'ubisoft', 'editeurtest', 'maxon', ''], 'éditeurs');
eq([['Microsoft Visual C++ 2015-2022 Redistributable (x64) - 14.40', 'runtime'], ['NVIDIA Pilote graphique 621.47', 'driver'], ['NVIDIA App 11.0', ''], ['Easy Anti-Cheat', 'anti'], ['Riot Vanguard', 'anti'], ['Xbox', 'xbox'], ['Discord', ''], ['Intel(R) Chipset Device Software', 'driver']].filter(([n, c]) => U.careOf(n) !== c), [], 'programmes utiles signalés');
ok(U.dateOf('20260314') > 0 && U.dateOf('') === null && U.dateOf('99999999') === null && U.dateOf('14/03/2026') === null, 'dates de Windows');

console.log('Ligne de désinstallation');
const ex = p => ['c:\\program files\\foo & bar\\unins000.exe', 'c:\\program files\\app two\\uninstall.exe'].includes(p.toLowerCase());
eq(U.parseLine('"C:\\Program Files\\Zoom\\unins.exe" /uninstall', ex), { exe: 'C:\\Program Files\\Zoom\\unins.exe', args: '/uninstall' }, 'avec guillemets');
eq(U.parseLine('C:\\Program Files\\App Two\\uninstall.exe /S', ex), { exe: 'C:\\Program Files\\App Two\\uninstall.exe', args: '/S' }, 'sans guillemets, avec des espaces');
eq(U.parseLine('MsiExec.exe /I{90140000-2005-0000-0000-0000000FF1CE}', ex), { msi: true, exe: 'msiexec.exe', args: '/X{90140000-2005-0000-0000-0000000FF1CE}' }, 'menu de réparation remplacé par la désinstallation');
eq(U.parseLine('%ProgramFiles%\\App Two\\uninstall.exe', ex, ENV).exe, 'C:\\Program Files\\App Two\\uninstall.exe', 'variables de Windows'); eq([U.parseLine(''), U.parseLine('msiexec /x truc')], [null, null], 'lignes inutilisables');

console.log('Fin de la désinstallation');
const suite = (st, l) => l.map(([t, n, key, exe]) => U.progress(st, { n, key, exe }, t));
eq(suite({ hadExe: true }, [[0, ['cmd.exe', 'unins000.exe'], true, true], [3000, ['_iu14D2N.tmp'], true, true], [60000, ['_iu14D2N.tmp'], false, false], [61000, [], false, false]]), ['run', 'run', 'run', 'gone'], 'attend la dernière fenêtre');
eq(suite({ hadExe: true }, [[0, ['uninst.exe'], true, true], [1000, [], true, true], [3000, [], true, true], [6100, [], true, true]]), ['run', 'run', 'run', 'kept'], 'annulée : l’application est gardée');
eq(suite({ hadExe: true }, [[0, ['uninst.exe'], true, true], [1000, [], true, false], [6100, [], true, false]]), ['run', 'run', 'gone'], 'entrée oubliée par l’éditeur');
eq(suite({ hadExe: true, launcher: true }, [[0, ['steam.exe'], true, true], [600000, [], true, true], [601000, [], false, true]]), ['run', 'run', 'gone'], 'jeu Steam : attend la réponse dans Steam');
eq(suite({ hadExe: true }, [[0, ['uninst.exe'], false, false], [2000, ['msedge.exe'], false, false]]), ['run', 'gone'], 'page Internet ouverte à la fin : ignorée');
eq(suite({ hadExe: true, self: 'opera' }, [[0, ['opera.exe'], true, true], [9000, ['opera.exe'], true, true], [9500, ['opera.exe'], false, false], [60000, ['opera.exe'], false, false]]), ['run', 'run', 'run', 'gone'], 'navigateur qui se désinstalle lui-même');

console.log('Ce qui est coché');
const dec = o => U.decide({ files: 3, top: ['a'], ...o });
ok(dec({ w: 'prog', own: true }).safe && !dec({ w: 'prog', own: false }).safe && !dec({ w: 'prog', own: true, perso: true }).safe && !dec({ w: 'prog', own: true, game: true }).safe, 'dossier du programme');
ok(!dec({ w: 'roam' }).safe && !dec({ w: 'low' }).safe && !dec({ w: 'data' }).safe && !dec({ w: 'local' }).safe, 'données jamais cochées');
ok(dec({ w: 'local', top: ['app-1.0.91', 'packages', 'Update.exe', 'SquirrelSetup.log', '.dead'] }).safe && !dec({ w: 'local', top: ['Cache', 'Default'] }).safe && !dec({ w: 'local', top: ['Cache'], perso: true }).safe, 'fichiers temporaires seulement');
ok(dec({ w: 'roam', files: 0, top: [] }).safe && !dec({ w: 'roam', files: 0, top: [], more: true }).safe, 'dossier vide, sauf s’il est illisible');

/* Faux Windows : C:\ → dossier temporaire ; Corbeille = dossier à part. */
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'zlun-')), real = p => (/^[a-z]:/i.test(p) && !p.toLowerCase().startsWith(T.toLowerCase()) ? path.join(T, p[0].toLowerCase(), ...p.slice(2).split('\\').filter(Boolean)) : p);
const ff = { existsSync: p => fs.existsSync(real(p)), promises: Object.fromEntries(['readdir', 'lstat', 'rmdir', 'mkdir', 'unlink', 'readFile', 'writeFile'].map(k => [k, (p, ...a) => fs.promises[k](real(p), ...a)])) };
const put = (p, n) => { fs.mkdirSync(path.dirname(real(p)), { recursive: true }); fs.writeFileSync(real(p), Buffer.alloc(n || 10)); };
function pc(o) {
  const w = { reg: o.reg, keys: Object.assign({}, o.keys), logs: [], ran: [], bin: [], data: {}, admin: o.admin !== false, t: 1e12, stream: null, opened: [] };
  const b = { isAdmin: () => w.admin, runLine: l => { w.ran.push(l); return 42; }, open: async x => { w.opened.push(x); },
    psStream: (n, p, f) => { w.stream = f; w.sp = p; return { stop() { w.stream = null; } }; },
    async ps(n, p) {
      if (n === 'programs') return w.reg; if (n === 'storeApps') return o.store || []; if (n === 'processes') return o.procs || [];
      if (n === 'dirSizes' && (w.sized = (w.sized || 0) + 1)) { w.par = (w.par || 0) + 1; w.parMax = Math.max(w.parMax || 0, w.par); await new Promise(r => setTimeout(r, 5)); w.par--; return p.l.map((x, i) => (/gros/i.test(x) && p.m < 10 ? 0 : /enorme/i.test(x) ? 0 : 1000 * (i + 1))); } if (n === 'storeRemove') { if (o.storeFail) return { ok: false, msg: 'refus' }; o.store = o.store.filter(x => x.full !== p.id); return { ok: true }; }
      if (n === 'keyHere') return w.reg.some(x => x.key === p.key); if (n === 'regLeft') { w.asked = p; return p.here.filter(h => w.reg.some(x => x.key === h)).map(h => ({ i: -1, key: h, n: 5 })).concat(Object.keys(w.keys).filter(k => p.apps.some(a => a.names.includes(U.flat(k.split('\\').pop())))).map(k => ({ i: 0, key: k, n: w.keys[k] }))); }
    },
    async run(f, a) {
      w.ran.push(f + ' ' + a.join(' ')); if (a[0] === 'export') { if (o.noExport) return { code: 1, out: '' }; fs.writeFileSync(a[2], Buffer.from('\ufeffWindows Registry Editor Version 5.00\r\n\r\n[' + a[1] + ']\r\n"v"="é"\r\n', 'utf16le')); }
      if (a[0] === 'delete') { const k = a[1].replace(/^(HK..)/, '$1:'); delete w.keys[k]; w.reg = w.reg.filter(x => x.key !== k); } return { code: 0, out: '' };
    } };
  w.U = U.create({ b, env: ENV, fs: ff, now: () => w.t, desktop: 'C:\\Users\\J\\Desktop', backups: path.join(T, 'backups'), games: () => o.games || [], log: (...a) => w.logs.push(a), store: { get: k => w.data[k] || null, set: (k, v) => { w.data[k] = v; } },
    shell: { readShortcutLink: p => ({ target: (o.links || {})[p] || '' }), async trashItem(p) { if (o.noBin && o.noBin.test(p)) throw new Error('trop gros'); w.bin.push(p); fs.rmSync(real(p), { recursive: true }); } } });
  return w;
}
const app = (k, n, x) => Object.assign({ key: k + n, name: n, pub: '', ver: '1.0', kb: 0, date: '', loc: '', icon: '', u: '' }, x);

(async () => {
  console.log('Liste');
  put('C:\\Program Files\\Zoom\\bin\\Zoom.exe', 5000); put('C:\\Program Files\\Zoom\\uninstall\\Installer.exe'); put('C:\\Program Files\\Doc\\doc.exe');
  const ZO = app(KM, 'Zoom Workplace', { pub: 'Zoom', loc: 'C:\\Program Files\\Zoom', u: '"C:\\Program Files\\Zoom\\uninstall\\Installer.exe" /uninstall', icon: 'C:\\Program Files\\Zoom\\bin\\Zoom.exe', kb: 100 });
  const DOC = app(KM, 'Doc', { loc: 'C:\\Program Files\\Doc', u: 'MsiExec.exe /I{11111111-1111-1111-1111-111111111111}' });
  let w = pc({ reg: [ZO, Object.assign({}, ZO, { key: KU + 'z2' }), DOC, app(KM, 'Perdu', { u: 'C:\\Program Files\\Perdu\\unins000.exe' }), app(KM, 'Externe', { u: '"F:\\Jeux\\Externe\\unins000.exe"' }), app(KM, 'Edge', { u: '"C:\\x.exe"', lock: true }), app(KM, 'ZeroLag Hub 1.1.18', {}), app(KM, 'Jeu', { u: '"C:\\Program Files\\Zoom\\bin\\Zoom.exe" x', loc: 'D:\\SteamLibrary\\steamapps\\common\\Jeu' }), app(KM, 'Sans ligne', { loc: 'C:\\Program Files\\Doc' })],
    procs: [{ n: 'Zoom', path: 'C:\\Program Files\\Zoom\\bin\\Zoom.exe' }], store: [{ full: 'Meteo_1_x64', fam: 'Meteo_abc', pkg: 'Microsoft.BingWeather', name: 'Météo', pub: 'CN=Microsoft Corporation, O=Microsoft', loc: 'C:\\Program Files\\WindowsApps\\Meteo' }, { full: 'Store_1', fam: 'Store_abc', pkg: 'Microsoft.WindowsStore', name: 'Microsoft Store', pub: 'CN=Microsoft Corporation' }, { full: 'Sp_1', fam: 'Sp_abc', pkg: 'SpotifyAB.SpotifyMusic', name: 'Spotify', pub: 'CN=453637B3-4E12-4CDF-B0D3-2A3C863BF6EF' }] });
  let L = await w.U.list(), by = n => L.find(x => x.name === n);
  eq(L.map(x => x.name + ':' + x.st), ['Zoom Workplace:ok', 'Doc:ok', 'Perdu:lost', 'Externe:off', 'Edge:lock', 'Jeu:ok', 'Sans ligne:win', 'Météo:ok', 'Microsoft Store:lock', 'Spotify:ok'], 'états, doublon et ZeroLag retirés');
  ok(by('Zoom Workplace').run && !by('Doc').run && by('Zoom Workplace').size === 102400, 'en cours et taille'); eq([by('Météo').pub, by('Spotify').pub, by('Spotify').store], ['Microsoft', 'SpotifyAB', true], 'éditeurs du Microsoft Store'); ok(!JSON.stringify(L).includes('Program Files'), 'aucun chemin donné à l’interface');
  eq(await w.U.sizes(), { [KM + 'Doc']: 1000, [KM + 'Sans ligne']: 2000 }, 'tailles manquantes mesurées'); { const f = w.U, n = w.sized; await f.list(); eq([await f.sizes(), w.sized], [{ [KM + 'Doc']: 1000, [KM + 'Sans ligne']: 2000 }, n], 'mesurées une seule fois'); L = await f.list(); }
  { const D = 'C:\\Program Files\\Suite Pro'; put(D + '\\a\\a.exe'); put(D + '\\b\\b.exe'); const A = app(KM, 'Suite Pro', { loc: D, u: 'MsiExec.exe /X{11111111-1111-1111-1111-111111111111}' }), B = app(KM, 'Autre outil', { loc: D + '\\b', u: 'MsiExec.exe /X{21111111-1111-1111-1111-111111111111}' }), C = app(KM, 'Troisième', { u: 'MsiExec.exe /X{31111111-1111-1111-1111-111111111111}' });
    const q = pc({ reg: [A, B, C] }); await q.U.list(); await q.U.start(A.key); q.reg = []; q.stream({ n: [], key: false }); eq((await q.U.leftovers()).items.filter(x => x.k === 'dir'), [], 'liste de Windows vide au mauvais moment : dossier d’un autre programme protégé'); ok(fs.existsSync(real(D + '\\b\\b.exe')), 'et intact'); }
  { for (const d of ['Petit', 'Gros', 'Enorme']) put('C:\\Program Files\\' + d + '\\a.exe'); const q = pc({ reg: ['Petit', 'Gros', 'Enorme'].map(d => app(KM, d, { loc: 'C:\\Program Files\\' + d, u: 'MsiExec.exe /X{11111111-1111-1111-1111-111111111111}' })) }); await q.U.list(); const [a1, a2] = await Promise.all([q.U.sizes(), q.U.sizes()]); eq([a1, a2, q.parMax, q.sized], [{ [KM + 'Petit']: 1000 }, {}, 1, 1], 'deux demandes, une seule mesure'); eq(await q.U.sizes(true), { [KM + 'Gros']: 1000 }, 'gros dossier mesuré ensuite'); await q.U.sizes(true); eq(q.sized, 2, 'trop gros : pas de nouvel essai'); }
  for (const n of ['Externe', 'Edge', 'Microsoft Store']) ok((await w.U.start(by(n).id)).ok === false && !w.ran.length, n + ' : rien n’est lancé'); ok(!(await w.U.start('n’importe quoi')).ok && !w.ran.length, 'identifiant inconnu refusé');
  await w.U.start(by('Doc').id); eq(w.ran, ['"C:\\Windows\\System32\\msiexec.exe" /X{11111111-1111-1111-1111-111111111111}'], 'programme de Windows lancé'); w.U.stop(); ok((await w.U.start(by('Sans ligne').id)).settings && w.opened[0] === 'ms-settings:appsfeatures', 'sans commande : page de Windows ouverte');

  console.log('Désinstallation puis restes');
  put('C:\\Program Files\\Zoom\\bin\\reste.dll', 3000); put('C:\\Users\\J\\AppData\\Local\\Zoom\\Cache\\x', 700); put('C:\\Users\\J\\AppData\\Local\\Zoom\\logs\\y.log', 300); put('C:\\Users\\J\\AppData\\Roaming\\Zoom\\reglages.ini', 40); put('C:\\Users\\J\\Documents\\Zoom\\reunion.mp4', 9000); put('C:\\ProgramData\\Zoom Workplace\\licence.dat', 20); put('C:\\Users\\J\\AppData\\Local\\Autre\\x');
  const SM = 'C:\\Users\\J\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\', links = { [SM + 'Zoom\\Zoom Workplace.lnk']: 'C:\\Program Files\\Zoom\\bin\\parti.exe', 'C:\\Users\\J\\Desktop\\Doc.lnk': 'C:\\Program Files\\Doc\\doc.exe', 'C:\\Users\\J\\Desktop\\Clé.lnk': 'F:\\Zoom\\zoom.exe' }; for (const p in links) put(p);
  const mk = o => pc(Object.assign({ reg: [ZO, DOC], links, keys: { 'HKCU:\\Software\\Zoom': 18, 'HKLM:\\SOFTWARE\\Zoom': 3, 'HKCU:\\Software\\Autre': 2 } }, o));
  w = mk({}); L = await w.U.list(); await w.U.start(L[0].id); ok(w.ran[0] === '"C:\\Program Files\\Zoom\\uninstall\\Installer.exe" /uninstall' && w.sp.pid === 42 && w.sp.key === ZO.key, 'programme de l’éditeur lancé et suivi', w.ran);
  w.stream({ n: ['Installer.exe'], key: true, exe: true }); eq((await w.U.state()).st, 'run', 'en cours'); eq((await w.U.leftovers()).items, [], 'rien n’est cherché avant la fin'); w.reg = [DOC]; w.stream({ n: [], key: false, exe: false }); eq((await w.U.state()).st, 'gone', 'terminée'); ok(!w.stream, 'suivi arrêté');
  let R = await w.U.leftovers(); const sh = x => x.k + '|' + x.t + '|' + x.p + '|' + x.safe;
  eq(R.items.map(sh), ['dir|Dossier du programme|C:\\Program Files\\Zoom|true', 'dir|Données communes du programme|C:\\ProgramData\\Zoom Workplace|false', 'dir|Fichiers temporaires et mises à jour|AppData\\Local\\Zoom|true', 'dir|Vos données|AppData\\Roaming\\Zoom|false', 'lnk|Raccourci qui ne mène plus à rien|Menu Démarrer › Zoom Workplace|true', 'reg|Réglages dans le registre|HKCU\\Software\\Zoom|true', 'reg|Réglages dans le registre|HKLM\\SOFTWARE\\Zoom|true'], 'restes trouvés, données non cochées, Documents ignorés');
  ok(R.items[2].bytes === 1000 && w.ran.length === 1 && !w.bin.length, 'taille mesurée, rien touché pendant la recherche', R.items[2]);
  let C = await w.U.clean(R.items.filter(x => x.safe).map(x => x.n).concat([99, -1, 'x']));
  eq(w.bin, ['C:\\Program Files\\Zoom', 'C:\\Users\\J\\AppData\\Local\\Zoom', SM + 'Zoom\\Zoom Workplace.lnk'], 'Corbeille : seulement ce qui est coché'); ok(C.dirs === 2 && C.links === 1 && C.keys === 2 && !C.left.length, 'bilan', C);
  ok(ff.existsSync('C:\\Users\\J\\AppData\\Roaming\\Zoom\\reglages.ini') && ff.existsSync('C:\\Users\\J\\Documents\\Zoom\\reunion.mp4') && !ff.existsSync(SM + 'Zoom') && ff.existsSync(SM), 'données gardées, dossier vide du menu Démarrer retiré');
  const rg = fs.readFileSync(path.join(T, 'backups', C.file)).toString('utf16le'); ok(/^\ufeffWindows Registry Editor/.test(rg) && rg.includes('[HKCU\\Software\\Zoom]') && rg.includes('[HKLM\\SOFTWARE\\Zoom]') && rg.includes('é') && rg.match(/Registry Editor/g).length === 1, 'registre enregistré dans un seul fichier', rg);
  const o2 = w.ran.filter(x => /^reg/.test(x)).map(x => x.split(' ')[1]); eq(o2, ['export', 'export', 'delete', 'delete'], 'tout enregistré avant de supprimer'); ok(w.keys['HKCU:\\Software\\Autre'] === 2, 'autres clés intactes'); ok(w.logs.some(l => l[0] === 'unreg:' + C.file), 'historique');
  ok((await w.U.restore(C.file)).ok && w.ran.some(x => x.startsWith('reg.exe import')), 'registre remis'); for (const f of ['..\\x.reg', 'restes-x.reg/../y', 'autre.reg', null]) ok(!(await w.U.restore(f)).ok, 'fichier refusé : ' + f); eq((await w.U.leftovers()).items, [], 'plus rien à chercher');

  console.log('Prudence');
  const again = async (o, f) => { put('C:\\Program Files\\Zoom\\bin\\Zoom.exe'); put('C:\\Program Files\\Zoom\\uninstall\\Installer.exe'); put('C:\\Users\\J\\AppData\\Local\\Zoom\\Cache\\x'); const w = mk(o), L = await w.U.list(); await w.U.start(L.find(x => x.name === 'Zoom Workplace').id); w.reg = w.reg.filter(x => x.key !== ZO.key); if (w.stream) w.stream({ n: [], key: false, exe: false }); if (f) f(w); return [w, await w.U.leftovers()]; };
  [w, R] = await again({ admin: false }); ok(R.items.filter(x => x.need).map(x => x.p).join() === 'C:\\Program Files\\Zoom,C:\\ProgramData\\Zoom Workplace,HKLM\\SOFTWARE\\Zoom' && R.items.every(x => !x.need || !x.safe), 'sans droits : éléments de Windows signalés', R.items); C = await w.U.clean(R.items.map(x => x.n)); ok(!w.bin.some(p => /Program/.test(p.split('\\')[1])) && !w.ran.some(x => /HKLM/.test(x)), 'et jamais touchés', w.bin);
  [w, R] = await again({ admin: false }); w.U.pend(); w.admin = true; ok(w.U.pending() === 1 && w.U.pending() === 0 && (await w.U.leftovers()).items.length, 'reprise après la relance en administrateur'); w.U.pend(); w.t += 3600000; ok(!w.U.pending(), 'trop ancienne : oubliée');
  [w, R] = await again({ reg: [ZO, DOC, app(KM, 'Zoom Plugin', { loc: 'C:\\Program Files\\Zoom\\plugins\\x', u: 'MsiExec.exe /X{11111111-1111-1111-1111-111111111112}' })] }); ok(!R.items.some(x => x.p === 'C:\\Program Files\\Zoom'), 'dossier partagé avec un autre programme installé', R.items);
  [w, R] = await again({ reg: [ZO, DOC, app(KM, 'Zoom', { u: 'MsiExec.exe /X{11111111-1111-1111-1111-111111111113}' })] }); ok(!R.items.some(x => /\\Zoom$/.test(x.p) && x.p !== 'C:\\Program Files\\Zoom'), 'autre version installée : dossiers et registre laissés', R.items);
  put('C:\\Program Files\\Zoom\\Jeu\\jeu.exe'); [w, R] = await again({ games: ['C:\\Program Files\\Zoom\\Jeu\\jeu.exe'] }); ok(!R.items.some(x => x.p === 'C:\\Program Files\\Zoom'), 'un jeu vit dans le dossier'); fs.rmSync(real('C:\\Program Files\\Zoom\\Jeu'), { recursive: true });
  put('C:\\Program Files\\Zoom\\Saves\\partie1.dat'); [w, R] = await again({}); ok(R.items.find(x => x.p === 'C:\\Program Files\\Zoom').safe === false, 'sauvegardes dans le dossier : non coché'); fs.rmSync(real('C:\\Program Files\\Zoom\\Saves'), { recursive: true });
  [w, R] = await again({ noExport: true }); C = await w.U.clean(R.items.map(x => x.n)); ok(!w.ran.some(x => / delete /.test(x)) && C.keys === 0 && C.left.length === 2, 'registre pas enregistré : pas supprimé', C);
  [w, R] = await again({ noBin: /Program Files/ }); C = await w.U.clean(R.items.map(x => x.n)); ok(ff.existsSync('C:\\Program Files\\Zoom\\bin\\Zoom.exe') && C.left.includes('C:\\Program Files\\Zoom'), 'refusé par la Corbeille : gardé', C);
  { const cible = 'C:\\Users\\J\\Documents\\precieux'; put(cible + '\\a.txt'); fs.rmSync(real('C:\\Program Files\\Zoom'), { recursive: true, force: true }); const w2 = mk({}); put('C:\\Program Files\\Zoom\\uninstall\\Installer.exe'); const l = await w2.U.list(); await w2.U.start(l[0].id); w2.reg = [DOC]; w2.stream({ n: [], key: false }); fs.rmSync(real('C:\\Program Files\\Zoom'), { recursive: true }); fs.symlinkSync(real(cible), real('C:\\Program Files\\Zoom')); ok(!(await w2.U.leftovers()).items.some(x => x.p === 'C:\\Program Files\\Zoom'), 'lien vers un autre dossier : jamais proposé'); fs.unlinkSync(real('C:\\Program Files\\Zoom')); }

  console.log('Désinstalleur absent, annulation, Microsoft Store');
  put('C:\\Program Files\\Perdu\\perdu.exe', 2000); w = pc({ reg: [app(KM, 'Perdu', { loc: 'C:\\Program Files\\Perdu', u: '"C:\\Program Files\\Perdu\\unins000.exe"' }), DOC] }); L = await w.U.list(); eq(L[0].st, 'lost', 'signalé'); ok((await w.U.start(L[0].id)).ok && !w.ran.length && (await w.U.state()).st === 'gone', 'rien n’est lancé'); R = await w.U.leftovers();
  eq(R.items.map(x => x.t), ['Dossier du programme', 'Entrée dans la liste de Windows'], 'dossier et entrée proposés'); ok(!w.logs.length && w.reg.length === 2, 'rien changé avant l’accord'); w.U.keep(); eq((await w.U.leftovers()).items, [], '« Tout garder »'); await w.U.list(); await w.U.start(L[0].id); R = await w.U.leftovers(); await w.U.clean([0, 1]); ok(w.reg.length === 1 && w.bin[0] === 'C:\\Program Files\\Perdu', 'retirée après l’accord');
  put('C:\\Program Files\\Zoom\\uninstall\\Installer.exe'); w = mk({}); L = await w.U.list(); await w.U.start(L[0].id); w.stream({ n: [], key: true, exe: true }); w.t += 6000; w.stream({ n: [], key: true, exe: true }); eq((await w.U.state()).st, 'kept', 'annulée dans la fenêtre de l’éditeur'); eq((await w.U.leftovers()).items, [], 'annulée : aucun reste cherché');
  await w.U.start(L[0].id); eq((await w.U.state(true)).st, 'kept', '« Continuer » : Windows décide'); await w.U.start(L[0].id); w.reg = [DOC]; eq((await w.U.state(true)).st, 'gone', '« Continuer » après la fin'); w = mk({}); put('C:\\Program Files\\Zoom\\uninstall\\Installer.exe'); L = await w.U.list(); await w.U.start(L[0].id); fs.unlinkSync(real('C:\\Program Files\\Zoom\\uninstall\\Installer.exe')); eq((await w.U.state(true)).st, 'gone', '« C’est terminé », entrée oubliée par l’éditeur'); ok((await w.U.leftovers()).items.some(x => x.t === 'Entrée dans la liste de Windows'), 'entrée oubliée proposée');
  put('C:\\Users\\J\\AppData\\Local\\Packages\\Meteo_abc\\LocalState\\x'); w = pc({ reg: [], store: [{ full: 'Meteo_1', fam: 'Meteo_abc', pkg: 'X.Y', name: 'Météo', pub: '', loc: '' }] }); L = await w.U.list(); await w.U.start(L[0].id); await new Promise(r => setTimeout(r, 5)); eq((await w.U.state()).st, 'gone', 'application du Store retirée par Windows'); R = await w.U.leftovers(); ok(R.items.length === 1 && !R.items[0].safe, 'ses données restantes : non cochées', R.items); await w.U.clean([0]); eq(w.bin, ['C:\\Users\\J\\AppData\\Local\\Packages\\Meteo_abc'], 'nettoyées seulement si cochées');
  w = pc({ reg: [], storeFail: true, store: [{ full: 'M', fam: 'M_a', pkg: 'X.Y', name: 'M' }] }); L = await w.U.list(); await w.U.start('M'); await new Promise(r => setTimeout(r, 5)); eq((await w.U.state()), { st: 'err', msg: 'refus', who: [], wait: false, idle: false }, 'refus de Windows affiché');

  fs.rmSync(T, { recursive: true, force: true });
  console.log('\nDésinstalleur : ' + pass + ' réussis, ' + fail + ' échec(s)'); process.exit(fail ? 1 : 0);
})();
