/* Désinstalleur : liste de tout ce qui est installé, désinstallation par le programme de l'éditeur, puis recherche de ce qu'il a laissé.
 * Règles :
 *  - ZeroLag ne supprime jamais un programme lui-même : il lance celui de l'éditeur, et attend sa fin.
 *  - rien n'est nettoyé sans une case cochée par l'utilisateur ; dossiers et raccourcis vont à la Corbeille, le registre est enregistré avant.
 *  - données personnelles, dossiers de Windows, de Microsoft, ou partagés avec un autre programme installé : jamais cochés, ou jamais proposés.
 *  - l'interface ne donne que des numéros : aucun chemin ni aucune commande ne vient d'elle. */
'use strict';
const NP = require('path'), P = NP.win32, nodeFs = require('fs');

/* ---- règles pures (exportées pour les tests) ---- */
const flat = s => String(s || '').normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}+#]/gu, '');
const norm = p => { const t = String(p || '').trim().replace(/^"+|"+$/g, '').replace(/\//g, '\\'); return t ? P.normalize(t).replace(/\\+$/, '') : ''; };
const low = p => norm(p).toLowerCase();
const under = (p, r) => !!p && !!r && low(p).startsWith(low(r) + '\\'), same = (a, b) => !!a && !!b && low(a) === low(b);

// Mots trop courants pour reconnaître un programme, et dossiers partagés par plusieurs programmes
const COMMON = new Set(('app apps application applications bin bin32 bin64 x64 x86 win32 win64 windows microsoft program programs programme programmes programfiles software logiciels games game jeux jeu install installer installation setup uninstall uninstaller uninst unins unins000 unins001 maintenancetool ' +
  'update updater updates launcher client server service services helper common commonfiles data lib resources tools tool utils main start run icon icons logo product default system system32 temp tmp cache packages packagecache users user public desktop documents steamapps steamlibrary ' +
  'google adobe nvidia nvidiacorporation amd intel realtek apple oracle java valve epicgames ubisoft electronicarts riotgames rockstargames logitech logi corsair razer asus msi gigabyte hp dell lenovo samsung mozilla autodesk policies classes clients python nodejs dotnet').split(' '));
const VENDOR0 = new Set(['microsoft', 'windows', 'microsoftcorporation', 'microsoftcorporations', '']); // jamais fouillés

const clean = n => String(n || '').replace(/[®™©]/g, '').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\b(x64|x86|amd64|arm64|win64|(64|32)[- ]?bits?|version|release|fr-fr|en-us)\b/gi, ' ').replace(/\bv?\d+(\.\d+)+\w*\b/gi, ' ').replace(/[\s\-–:,]+$/, '').replace(/\s+/g, ' ').trim();
const pubName = p => { const f = flat(String(p || '').replace(/\b(the|inc|llc|ltd|limited|gmbh|corporation|corp|co|company|s\.?a\.?s?|s\.?a\.?r\.?l|sasu|eurl|s\.?r\.?l|s\.?p\.?a|kg|aps|nv|pte|kk|b\.?v|a\.?b|a\/s|oy|plc|pty|ag)\b\.?/gi, ' ')); return VENDOR0.has(f) || f.length < 3 ? '' : f; };
const exeName = p => { const m = String(p || '').match(/([^\\/"]+)\.exe\b/i); return m ? m[1] : ''; };
/* Noms sous lesquels un programme peut avoir laissé des dossiers ou des clés : son nom, son dossier, son .exe. */
function namesOf(a, E) {
  const l = [clean(a.name)];
  if (a.loc) l.push(P.basename(norm(a.loc)));
  if (a.icon && !(E && under(a.icon, E.win))) l.push(exeName(a.icon));
  return [...new Set(l.map(flat))].filter(n => n.length >= 3 && !/^\d+$/.test(n) && !COMMON.has(n));
}
/* Zone d'un dossier, ou null s'il ne doit jamais être proposé. E : dossiers de Windows de cet utilisateur. */
const NEVER1 = /^(\$recycle\.bin|system volume information|recovery|boot|efi|perflogs|windows(\.old)?|users|program files( \(x86\))?|programdata|msocache|inetpub|documents and settings|onedrivetemp|\$.*)$/i;
function zone(p, E) {
  const n = low(p); if (!/^[a-z]:\\[^\\]/.test(n) || /[\x00-\x1f<>|?*"]/.test(n)) return null;
  for (const [w, r] of [['prog', E.local && E.local + '\\Programs'], ['prog', E.pf], ['prog', E.pf86], ['data', E.data], ['local', E.local], ['roam', E.roam], ['low', E.low]]) {
    if (!r) continue; if (same(p, r)) return null; if (!under(p, r)) continue;
    const parts = n.slice(low(r).length + 1).split('\\'), f = flat(parts[0]);
    if (/^(microsoft|commonfiles|windowsapps|temp|packages|packagecache|programs|modifiablewindowsapps|softwaredistribution|usoshared|usoprivate|ssh|regid.*)$/.test(f) || /^(windows\b|microsoft (update|\.net|analysis|sql|sdks))/.test(parts[0])) return null;
    return parts.length === 1 && COMMON.has(f) ? null : w;
  }
  if (under(p, E.win) || same(p, E.win) || (E.home && (under(p, P.dirname(norm(E.home))) || same(p, P.dirname(norm(E.home)))))) return null; // Documents, Bureau, autres comptes…
  const parts = n.split('\\'); if (NEVER1.test(parts[1]) || COMMON.has(flat(parts[parts.length - 1]))) return null;
  return 'prog';
}
/* Un autre programme installé (ou un jeu) vit dans ce dossier. */
const housed = (p, others, games) => others.some(o => [o.loc, o.exe, exeName(o.icon) && o.icon].some(x => x && (same(x, p) || under(x, p)))) || (games || []).some(g => under(g, p));
const CACHE = /^(.*caches?|cache ?data|code cache|gpucache|.*shadercache|logs?|.*\.log|temp|tmp|crash.*|dumps?|.*\.dmp|updates?|updater|update\.exe|pending|downloads?|packages|installer.*|app-[\d.]+|\.dead|squirrel.*|.*\.ico|blob_storage|.*\.tmp|version(\.txt)?|resources)$/i;
const PERSOD = /^(saves?|saved ?(games?|data)?|savegames?|sauvegardes?|worlds?|roms?|mods?|screenshots?|captures?|recordings?|enregistrements?|projects?|projets?|documents?|user ?data|portable_config|steamapps)$/i;
const PERSOF = /\.(docx?|xlsx?|pptx?|od[tsp]|kdbx?|sav|save|psd|blend|mkv|mp4|mov|flp|als|prproj|veg)$/i;
/* Que proposer pour un dossier trouvé : coché seulement si rien de personnel ne peut s'y trouver. */
function decide(o) {
  if (!o.files && !o.more) return { safe: true, t: 'Dossier vide' };
  if (o.game) return { safe: false, t: 'Dossier du jeu', d: 'mods, réglages ou sauvegardes possibles' };
  if (o.w === 'prog') return o.perso ? { safe: false, t: 'Dossier du programme', d: 'fichiers à vous possibles' } : o.own ? { safe: true, t: 'Dossier du programme' } : { safe: false, t: 'Dossier d’installation', d: 'nom différent, à vérifier' };
  if (!o.perso && o.top.length && o.top.every(n => CACHE.test(n))) return { safe: true, t: 'Fichiers temporaires et mises à jour' };
  if (o.w === 'data') return { safe: false, t: 'Données communes du programme', d: 'réglages ou licence possibles' };
  return { safe: false, t: 'Vos données', d: 'réglages, enregistrements ou sauvegardes possibles' };
}
/* Ligne de désinstallation : programme et arguments séparés ; « /I » (menu de réparation) devient « /X » (désinstaller). */
function parseLine(line, exists, env) {
  let l = String(line || '').trim().replace(/%([\w()]+)%/g, (m, k) => { const f = Object.keys(env || {}).find(x => x.toLowerCase() === k.toLowerCase()); return f ? env[f] : m; });
  if (!l) return null;
  if (/^"?([a-z]:\\windows\\(system32|syswow64)\\)?msiexec(\.exe)?"?\s/i.test(l)) { const g = l.match(/\{[0-9a-f-]{36}\}/i); return g ? { msi: true, exe: 'msiexec.exe', args: '/X' + g[0] } : null; }
  let m = l.match(/^"([^"]+)"\s*(.*)$/); if (m) return { exe: m[1], args: m[2] };
  const re = /\.(exe|bat|cmd)(?=\s|$)/gi; let first = null; // chemin sans guillemets, avec des espaces : le premier qui existe
  while ((m = re.exec(l))) { const c = { exe: l.slice(0, m.index + m[0].length), args: l.slice(m.index + m[0].length).trim() }; first = first || c; if (exists && exists(c.exe)) return c; }
  return first;
}
const LAUNCH = /^(steam|epicgameslauncher|galaxyclient|ubisoftconnect|upc|uplay|eadesktop|ealauncher|origin|battle\.net|riotclientservices)$/i; // restent ouverts après la désinstallation d'un jeu
const IDLE = /^(chrome|msedge|firefox|brave|opera|vivaldi|iexplore|explorer|steamwebhelper|steamservice|steamerrorreporter\d*|epicwebhelper|conhost|msedgewebview2|taskkill|werfault)$/i;
/* Où en est la désinstallation. m : { n: programmes encore ouverts, key: entrée présente, exe: désinstalleur présent }. */
function progress(st, m, now) {
  const busy = (m.n || []).map(x => String(x).replace(/\.exe$/i, '')).filter(x => (st.self && x.toLowerCase() === st.self && !st.launcher) || (!IDLE.test(x) && !LAUNCH.test(x))); // self : un navigateur peut être son propre désinstalleur
  st.quiet = busy.length ? 0 : st.quiet || now;
  if (!m.key) { st.gone = st.gone || now; return !busy.length || now - st.gone > 45000 ? 'gone' : 'run'; }
  st.gone = 0;
  if (busy.length || now - st.quiet < 5000) return 'run';
  if (st.hadExe && !m.exe) return 'gone'; // désinstallé, mais l'entrée est restée dans la liste de Windows
  return st.launcher ? 'run' : 'kept'; // jeu : c'est la fenêtre du lanceur (Steam…) qui attend une réponse
}
const CARE = [['xbox', /^(xbox|game bar)\b|gamingservices/i], ['anti', /easy ?anti-?cheat|battleye|vanguard|faceit ?(ac|anti)|ea anti-?cheat/i],
  ['runtime', /visual c\+\+.*(redistributable|runtime)|\.net (framework|runtime|desktop|core|host)|windows desktop runtime|asp\.net|webview2|directx|openal|physx|xna framework|vulkan run|windows app runtime|visual studio 2010 tools for office runtime/i],
  ['driver', /\b(driver|drivers|pilote|pilotes|chipset)\b|realtek.*audio|amd software|nvidia (control panel|panneau)|panneau de configuration nvidia|intel.*(management engine|rapid storage|serial io|wireless|graphics)/i]];
const careOf = n => (CARE.find(x => x[1].test(n)) || [''])[0];
const LOCKED = /^(Microsoft\.(WindowsStore|StorePurchaseApp|DesktopAppInstaller|GamingServices|XboxIdentityProvider|SecHealthUI|WindowsAppRuntime)|MicrosoftWindows\.)/i; // Microsoft Store et composants dont dépendent les jeux
const dateOf = d => { const m = String(d || '').match(/^(\d{4})(\d\d)(\d\d)$/); if (!m) return Number(d) > 1e11 ? Number(d) : null; const t = Date.UTC(+m[1], +m[2] - 1, +m[3], 12); return t > 6e11 && t < Date.now() + 2 * 864e5 && +m[2] <= 12 ? t : null; };

function dirs(env) {
  const e = k => { const f = Object.keys(env).find(x => x.toLowerCase() === k.toLowerCase()); return f ? norm(env[f]) : ''; };
  const local = e('LOCALAPPDATA');
  return { pf: e('ProgramW6432') || e('ProgramFiles'), pf86: e('ProgramFiles(x86)'), data: e('ProgramData'), local, roam: e('APPDATA'), low: local ? P.join(P.dirname(local), 'LocalLow') : '', win: e('SystemRoot') || 'C:\\Windows', home: e('USERPROFILE'), pub: e('PUBLIC') };
}

/* ---- actions ---- */
function create(o) { // o : { b, log, games, store, shell, desktop, backups, env, fs, now }
  const b = o.b, F = o.fs || nodeFs, fsp = F.promises, E = dirs(o.env || process.env), now = o.now || Date.now;
  const there = p => { try { return F.existsSync(p); } catch (e) { return false; } };
  const arr = v => (Array.isArray(v) ? v : v ? [v] : []);
  let last = new Map(), meas = new Map(), gone = [], found = [], job = null, left = 0;

  async function list() {
    const [reg, st, procs] = await Promise.all([b.ps('programs'), b.ps('storeApps').catch(() => []), b.ps('processes').catch(() => [])]), run = arr(procs).map(p => p.path).filter(Boolean), out = [], seen = new Set();
    for (const r of arr(reg)) {
      if (!r || !r.name || /^ZeroLag Hub\b/i.test(r.name)) continue;
      const u = parseLine(r.u, there, o.env || process.env), k = [r.name, r.ver, low(u ? u.exe + u.args : '')].join('|'); if (seen.has(k)) continue; seen.add(k); // même programme inscrit deux fois
      const a = { id: r.key, key: r.key, name: String(r.name).trim(), pub: String(r.pub || '').trim(), ver: String(r.ver || ''), size: r.kb > 0 ? r.kb * 1024 : 0, date: dateOf(r.date), loc: r.loc ? norm(r.loc) : '', icon: r.icon ? norm(String(r.icon).replace(/,\s*-?\d+$/, '')) : '', u, exe: u && !u.msi ? norm(u.exe) : '' };
      if (!a.loc) for (const x of [a.icon, a.exe]) if (/^[a-z]:\\.+\\/i.test(x || '') && zone(P.dirname(x), E) && !/^(uninstall(er)?|_?uninst.*|bin|bin64|installer|setup)$/i.test(P.basename(P.dirname(x)))) { a.loc = P.dirname(x); break; }
      const full = /^[a-z]:\\/i.test(a.exe), drive = full ? a.exe.slice(0, 3) : '';
      a.st = r.lock ? 'lock' : !u ? (r.u || (r.loc && there(a.loc)) ? 'win' : 'lost') : u.msi || !full ? 'ok' : there(a.exe) ? 'ok' : there(drive) ? 'lost' : 'off'; // off : disque débranché, le programme est peut-être intact
      a.direct = !!(u && /update\.exe$/i.test(u.exe) && /--uninstall/i.test(u.args));
      a.launcher = !!(u && (LAUNCH.test(exeName(u.exe)) || /\\Rockstar Games\\Launcher\\/i.test(u.exe))); a.care = careOf(a.name); a.game = a.launcher || /\\steamapps\\common\\/i.test(a.loc) || (a.loc && arr(o.games && o.games()).some(g => under(g, a.loc)));
      a.run = run.some(p => (a.loc && zone(a.loc, E) && under(p, a.loc)) || (a.icon && same(p, a.icon)));
      out.push(a);
    }
    for (const r of arr(st)) {
      if (!r || !r.name) continue; const cn = (String(r.pub || '').match(/CN="?([^",]+)/) || [])[1] || '', id = String(r.pkg || '').split('.')[0];
      const pub = /^[0-9A-F-]{36}$/i.test(cn) || !cn ? (/^\d|^[0-9A-F]{8}$/i.test(id) ? '' : id) : cn.replace(/ Corporation$/, '');
      out.push({ id: r.full, full: r.full, fam: r.fam, store: true, name: String(r.name).trim(), pub, ver: String(r.ver || ''), size: 0, date: null, loc: norm(r.loc), icon: '', exe: '', st: r.lock || LOCKED.test(r.pkg || '') ? 'lock' : 'ok', direct: true, care: careOf(r.name) || (/NVIDIAControlPanel/i.test(r.pkg || '') ? 'driver' : /^Microsoft\.(GamingApp|Xbox)/i.test(r.pkg || '') ? 'xbox' : ''), run: run.some(p => under(p, r.loc)) });
    }
    last = new Map(out.map(a => [a.id, a]));
    return out.map(a => ({ id: a.id, name: a.name, pub: a.pub, ver: a.ver, size: a.size, date: a.date, st: a.st, store: !!a.store, direct: a.direct, launcher: !!a.launcher, care: a.care, run: a.run }));
  }
  /* Tailles que Windows ne donne pas : mesurées à part, sans retarder la liste. D'abord 2 s par dossier au plus ; les très gros (long = true) ensuite, 15 s au plus. Une seule mesure à la fois, gardée tant que l'app est ouverte. */
  let sizing = null;
  async function sizes(long) {
    while (sizing) await sizing; const key = a => a.id + a.ver, ok = a => (long ? meas.get(key(a)) === 0 : !meas.has(key(a)));
    const l = [...last.values()].filter(a => !a.size && a.loc && (a.store || zone(a.loc, E)) && ok(a) && there(a.loc)).slice(0, 150), out = {};
    if (l.length) { sizing = b.ps('dirSizes', { l: l.map(a => a.loc), s: long ? 45 : 20, m: long ? 15 : 2 }, { low: true }).then(r => l.forEach((a, i) => meas.set(key(a), arr(r)[i] > 0 ? arr(r)[i] : long ? -1 : 0)), () => {}); await sizing; sizing = null; }
    for (const a of last.values()) { const n = !a.size && meas.get(key(a)); if (n > 0) { a.size = n; out[a.id] = n; } } return out;
  }

  function stop() { if (job && job.w) job.w.stop(); job = null; }
  function end(st, msg) { if (!job || job.st !== 'run') return; job.st = st; if (msg) job.msg = msg; if (job.w) job.w.stop(); if (st === 'gone') { gone = gone.filter(a => a.id !== job.a.id).concat(job.a); if (!job.quietLog) o.log('uninst:' + job.a.name, 'Désinstallation : ' + job.a.name, 'terminée'); } }
  /* Lance la désinstallation et suit sa fin. */
  async function start(id) {
    const a = last.get(id); if (!a) return { ok: false, msg: 'Application introuvable : actualisez la liste.' };
    stop(); job = { a, st: 'run', at: now(), s: { launcher: a.launcher, self: a.u ? exeName(a.u.exe).toLowerCase() : '', hadExe: !!a.exe && there(a.exe) } }; const me = job;
    if (a.st === 'lock' || a.st === 'off') { job = null; return { ok: false, msg: 'Windows garde cette application.' }; }
    if (a.st === 'lost') { a.entry = true; me.quietLog = true; end('gone'); return { ok: true }; } // plus de désinstalleur : rien n'est lancé, tout se décide dans la fenêtre des restes
    if (a.store) { b.ps('storeRemove', { id: a.full }).then(r => { if (job === me) end(r && r.ok ? 'gone' : 'err', (r && r.msg) || 'Windows a refusé.'); }).catch(e => { if (job === me) end('err', e.message); }); return { ok: true }; }
    let pid = 0;
    try { if (a.st === 'win') throw new Error('ligne inconnue'); pid = b.runLine('"' + (a.u.msi ? P.join(E.win, 'System32', 'msiexec.exe') : a.u.exe) + '"' + (a.u.args ? ' ' + a.u.args : '')); }
    catch (e) { job = null; await b.open('ms-settings:appsfeatures'); return { ok: true, settings: true }; }
    o.log('uninst:' + a.name, 'Désinstallation : ' + a.name, 'lancée');
    me.w = b.psStream('uninstWatch', { pid: pid || 0, pp: process.pid, at: me.at, key: a.key, exe: me.s.hadExe ? a.exe : '', dir: a.loc && zone(a.loc, E) ? norm(a.loc) : me.s.hadExe && zone(P.dirname(a.exe), E) ? P.dirname(a.exe) : '' }, m => { if (job !== me) return; me.m = m; const s = progress(me.s, m, now()); if (s !== 'run') end(s); }, e => { if (job === me && me.st === 'run') { me.lost = true; } });
    return { ok: true };
  }
  /* « Continuer » : l'utilisateur dit que c'est fini ; l'entrée de Windows décide. */
  async function state(force) {
    if (!job) return { st: 'none' };
    if (job.st === 'run' && job.a.key && (force || job.lost)) { const here = await b.ps('keyHere', { key: job.a.key }); if (!job || job.st !== 'run') return state(); if (!here || (force && job.s.hadExe && !there(job.a.exe))) end('gone'); else if (force) end('kept'); }
    if (!job) return { st: 'none' };
    return { st: job.st, msg: job.msg || '', who: (job.m && arr(job.m.n)) || [], wait: job.st === 'run' && !!job.s.gone, idle: !!(job.s.launcher && job.s.quiet && now() - job.s.quiet > 4000) };
  }

  /* Contenu d'un dossier : taille, premiers noms, fichiers personnels possibles. Les liens ne sont jamais suivis. */
  async function look(dir) {
    const r = { bytes: 0, files: 0, top: [], perso: false, more: false }, stack = [[dir, 0]], t = now();
    while (stack.length) {
      const [d, n] = stack.pop(); let l; try { l = await fsp.readdir(d, { withFileTypes: true }); } catch (e) { r.more = true; continue; } // illisible : jamais annoncé vide
      for (const e of l) {
        if (!n) r.top.push(e.name); if (e.isSymbolicLink()) { r.files++; continue; }
        if (e.isDirectory()) { if (n < 3 && PERSOD.test(e.name)) r.perso = true; stack.push([P.join(d, e.name), n + 1]); continue; }
        r.files++; if (PERSOF.test(e.name)) r.perso = true;
        try { r.bytes += (await fsp.lstat(P.join(d, e.name))).size; } catch (x) {}
      }
      if (now() - t > 6000) { r.more = true; break; }
    }
    return r;
  }
  const ls = async d => { try { return (await fsp.readdir(d, { withFileTypes: true })).filter(e => !e.isSymbolicLink()); } catch (e) { return []; } };
  async function links(dir, n) { let out = []; for (const e of await ls(dir)) { const p = P.join(dir, e.name); if (e.isDirectory()) { if (n) out = out.concat(await links(p, n - 1)); } else if (/\.lnk$/i.test(e.name)) out.push(p); } return out; }

  /* Restes des programmes qui viennent d'être désinstallés. */
  async function leftovers() {
    found = []; if (!gone.length) return { apps: [], items: [] };
    const apps = gone.slice(), ids = new Set(apps.map(a => a.id)), before = last, classic = m => [...m.values()].filter(x => !x.store && !ids.has(x.id)).length; await list().catch(() => {}); if (classic(last) < classic(before) / 2) last = before; // réponse incomplète de Windows : les autres programmes restent protégés par la liste précédente
    if (!last.size && apps.some(a => !a.store)) return { apps: apps.map(a => a.name), items: [] }; // aucune liste : rien n'est proposé
    const others = [...last.values()].filter(x => !ids.has(x.id)), games = arr(o.games && o.games()).filter(there), admin = b.isAdmin(), items = [];
    const taken = new Set(others.filter(x => !x.store).flatMap(x => namesOf(x, E).concat(pubName(x.pub) || [])));
    const lnk = [...new Set((await Promise.all([[E.roam && P.join(E.roam, 'Microsoft\\Windows\\Start Menu\\Programs'), 2], [E.data && P.join(E.data, 'Microsoft\\Windows\\Start Menu\\Programs'), 2], [o.desktop, 0], [E.pub && P.join(E.pub, 'Desktop'), 0]].map(([d, n]) => (d ? links(d, n) : [])))).flat())];
    const Q = [];
    for (let i = 0; i < apps.length; i++) {
      const a = apps[i], mine = namesOf(a, E).filter(n => !taken.has(n)), pub = pubName(a.pub), dirsL = new Map();
      if (a.store) { const p = E.local && a.fam && /^[\w.-]+_[a-z0-9]+$/i.test(a.fam) ? P.join(E.local, 'Packages', a.fam) : ''; if (p && there(p) && !others.some(x => x.fam === a.fam)) dirsL.set(low(p), [p, 'low']); }
      else {
        Q.push({ i, names: mine, pubs: pub ? [pub] : [] });
        const add = p => { const w = zone(p, E); if (w && there(p) && !housed(p, others, games)) dirsL.set(low(p), [norm(p), w]); };
        if (a.loc && !/^[a-z]:$/i.test(a.loc)) add(a.loc);
        for (const r of [E.pf, E.pf86, E.local && P.join(E.local, 'Programs'), E.data, E.local, E.roam, E.low]) {
          if (!r) continue; for (const e of await ls(r)) { if (!e.isDirectory()) continue; const f = flat(e.name), p = P.join(r, e.name);
            if (mine.includes(f)) add(p); else if (pub && f === pub) for (const c of await ls(p)) if (c.isDirectory() && mine.includes(flat(c.name))) add(P.join(p, c.name)); } }
      }
      const L = [...dirsL.values()].filter(([p]) => ![...dirsL.values()].some(([q]) => under(p, q)));
      for (const [p, w] of L) {
        let s; try { s = await fsp.lstat(p); } catch (e) { continue; } if (s.isSymbolicLink() || !s.isDirectory()) continue;
        const k = await look(p), n = flat(clean(a.name)), f = flat(P.basename(p)), own = f === n || (f.length > 3 && n.includes(f)) || (n.length > 3 && f.includes(n)) || (a.icon && f === flat(exeName(a.icon)));
        items.push({ i, k: 'dir', p, bytes: k.bytes, more: k.more, need: !admin && [E.pf, E.pf86, E.data].some(x => under(p, x)), ...decide({ w, own, game: a.game, ...k }) });
      }
      const dead = []; for (const p of a.store ? [] : lnk) { let t = ''; try { t = (o.shell.readShortcutLink(p) || {}).target || ''; } catch (e) { continue; } // raccourci spécial : laissé
        if (!/^[a-z]:\\/i.test(t) || there(t) || !there(t.slice(0, 3))) continue; if ((a.loc && zone(a.loc, E) && under(t, a.loc)) || (mine.includes(flat(clean(P.basename(p, '.lnk')))) && !under(t, E.win))) dead.push(p); }
      if (dead.length) items.push({ i, k: 'lnk', l: dead, safe: true, need: !admin && dead.some(p => under(p, E.data) || under(p, E.pub)), t: dead.length > 1 ? dead.length + ' raccourcis qui ne mènent plus à rien' : 'Raccourci qui ne mène plus à rien', p: (under(dead[0], E.roam) || under(dead[0], E.data) ? 'Menu Démarrer' : 'Bureau') + ' › ' + P.basename(dead[0], '.lnk') + (dead.length > 1 ? '…' : '') });
    }
    const keys = Q.length ? arr(await b.ps('regLeft', { apps: Q.map(q => ({ i: q.i, names: q.names, pubs: q.pubs })), here: apps.filter(a => a.key).map(a => a.key) }).catch(() => [])) : [];
    for (const k of keys) {
      if (!k || !/^HK(CU|LM):\\/i.test(k.key || '')) continue; const e = apps.findIndex(a => a.key && a.key.toLowerCase() === k.key.toLowerCase()), i = e >= 0 ? e : k.i; if (!apps[i]) continue;
      const hklm = /^HKLM/i.test(k.key), g = apps[i].game && e < 0;
      items.push({ i, k: 'reg', p: k.key.replace(/^(HK..):/i, '$1'), n: k.n, safe: !g, need: !admin && hklm, t: e >= 0 ? 'Entrée dans la liste de Windows' : 'Réglages dans le registre', d: g ? 'progression du jeu possible' : '' });
    }
    found = items; left = now();
    const show = p => { for (const [r, t] of [[E.local, 'AppData\\Local'], [E.roam, 'AppData\\Roaming'], [E.low, 'AppData\\LocalLow']]) if (r && under(p, r)) return t + norm(p).slice(r.length); return p; };
    return { apps: apps.map(a => a.name), admin, items: items.map((x, n) => ({ n, i: x.i, k: x.k, t: x.t, d: x.d || '', p: x.k === 'dir' ? show(x.p) : x.p, bytes: x.bytes || 0, more: !!x.more, vals: x.n, safe: !!x.safe && !x.need, sure: !!x.safe, need: !!x.need })) };
  }

  const regFile = names => { const d = new Date(now()), z = n => String(n).padStart(2, '0'); return ('restes-' + (names.map(n => flat(clean(n)).replace(/[^a-z0-9]/g, '')).filter(Boolean).slice(0, 3).join('-') || 'app') + '-' + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()) + '.reg').slice(0, 90); };
  /* Nettoie seulement les éléments cochés de la dernière recherche. */
  async function cleanUp(nums) {
    const L = [...new Set(arr(nums))].map(n => found[n]).filter(x => x && !x.need), r = { ok: true, bytes: 0, dirs: 0, keys: 0, links: 0, left: [], file: '' }; if (!L.length) { gone = []; found = []; return r; }
    const others = [...last.values()].filter(x => !gone.some(g => g.id === x.id)), names = [...new Set(L.map(x => (gone[x.i] || {}).name).filter(Boolean))], trash = async p => { await o.shell.trashItem(p); if (there(p)) throw new Error('toujours là'); };
    const regs = L.filter(x => x.k === 'reg'); let body = '';
    for (const x of regs) { // enregistré, vérifié, puis supprimé
      const tmp = NP.join(o.backups, 'tmp.reg'); let txt = '';
      try { await fsp.mkdir(o.backups, { recursive: true }); try { await fsp.unlink(tmp); } catch (e) {} const e = await b.run('reg.exe', ['export', x.p, tmp, '/y']); if (e.code === 0) txt = (await fsp.readFile(tmp)).toString('utf16le').replace(/^\ufeff/, ''); } catch (e) {}
      try { await fsp.unlink(tmp); } catch (e) {}
      const i = txt.indexOf('['); if (i < 0) { r.left.push(x.p); continue; } x.txt = txt.slice(i);
    }
    const good = regs.filter(x => x.txt);
    if (good.length) { r.file = regFile(names); body = '\ufeffWindows Registry Editor Version 5.00\r\n\r\n' + good.map(x => x.txt.trim()).join('\r\n\r\n') + '\r\n'; try { await fsp.writeFile(NP.join(o.backups, r.file), Buffer.from(body, 'utf16le')); } catch (e) { r.file = ''; } }
    for (const x of good) { if (!r.file) { r.left.push(x.p); continue; } const d = await b.run('reg.exe', ['delete', x.p, '/f']); if (d.code === 0) r.keys++; else r.left.push(x.p); }
    for (const x of L) {
      if (x.k === 'dir') {
        if ((!zone(x.p, E) && !(under(x.p, E.local && P.join(E.local, 'Packages')))) || housed(x.p, others, arr(o.games && o.games()).filter(there))) { r.left.push(x.p); continue; } if (!there(x.p)) continue; // déjà parti tout seul
        try { await trash(x.p); r.dirs++; r.bytes += x.bytes || 0; const up = P.dirname(x.p); if (zone(up, E) && !(await ls(up)).length) await fsp.rmdir(up).catch(() => {}); } catch (e) { r.left.push(x.p); }
      }
      if (x.k === 'lnk') for (const p of x.l) { if (!there(p)) continue; try { await trash(p); r.links++; const up = P.dirname(p); if (/\\Start Menu\\Programs\\/i.test(up)) await fsp.rmdir(up).catch(() => {}); } catch (e) { r.left.push(p); } } // dossier du menu Démarrer : retiré seulement s'il est vide
    }
    const w = []; if (r.dirs) w.push(r.dirs + (r.dirs > 1 ? ' dossiers' : ' dossier') + ' à la Corbeille'); if (r.links) w.push(r.links + (r.links > 1 ? ' raccourcis' : ' raccourci')); if (r.keys) w.push('registre enregistré puis nettoyé'); if (r.left.length) w.push(r.left.length + ' gardé' + (r.left.length > 1 ? 's' : ''));
    o.log(r.keys ? 'unreg:' + r.file : 'unleft', 'Restes de ' + names.join(', '), w.join(' · ') || 'rien à faire'); gone = []; found = []; return r;
  }
  /* Remet les clés de registre enregistrées avant un nettoyage. */
  async function restore(file) {
    if (!/^restes-[\w-]+\.reg$/.test(String(file || ''))) return { ok: false, msg: 'Fichier inconnu.' }; const p = NP.join(o.backups, file); if (!there(p)) return { ok: false, msg: 'La sauvegarde n’est plus dans son dossier.' };
    const r = await b.run('reg.exe', ['import', p]); if (r.code !== 0) return { ok: false, msg: b.isAdmin() ? 'Windows a refusé.' : 'Droits administrateur requis.' };
    o.log('unleft', 'Registre remis', file.replace(/^restes-|-\d{8}-\d{6}\.reg$/g, '')); return { ok: true };
  }
  /* Relance en administrateur demandée depuis la fenêtre des restes : la recherche reprend après. */
  const pend = () => { o.store.set('unPend', gone.length ? { at: now(), apps: gone } : null); return true; };
  function pending() { const p = o.store.get('unPend'); if (!p) return 0; o.store.set('unPend', null); if (now() - p.at > 15 * 60000 || !b.isAdmin()) return 0; gone = arr(p.apps).filter(a => a && a.name && a.id); return gone.length; }
  return { list, sizes, start, state, stop, leftovers, clean: cleanUp, keep: () => { gone = []; found = []; return true; }, restore, pend, pending, busy: () => !!(job && job.st === 'run'), foundAt: () => left };
}

module.exports = { create, flat, clean, pubName, namesOf, zone, housed, decide, parseLine, progress, careOf, dateOf, dirs };
