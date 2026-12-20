/* Nettoyage des navigateurs, fait directement par l'application (Node), sans PowerShell.
   Une ligne de commande PowerShell qui liste les dossiers de profils des navigateurs (cookies, historique)
   est bloquée par les antivirus comme un voleur de données : ce travail reste donc dans notre processus.
   mode = cache | history | deep ; go = nettoyer (sinon mesurer). Navigateur ouvert = ignoré.
   Jamais touchés : mots de passe, favoris, extensions, réglages, saisie automatique. */
'use strict';
const fsp = require('fs').promises;
const path = require('path');

const CACHE = ['Cache', 'Code Cache', 'GPUCache', 'DawnCache', 'DawnGraphiteCache', 'DawnWebGPUCache', 'Service Worker/CacheStorage', 'Service Worker/ScriptCache'];
const HIST = ['History', 'History-journal', 'Visited Links', 'Top Sites', 'Top Sites-journal', 'Shortcuts', 'Shortcuts-journal'];
const DEEP = ['Network/Cookies', 'Network/Cookies-journal', 'Cookies', 'Cookies-journal', 'Local Storage', 'Session Storage', 'IndexedDB', 'Service Worker', 'databases', 'File System', 'WebStorage'];
const ROOT = ['ShaderCache', 'GrShaderCache', 'GraphiteDawnCache'];
const FF_CACHE = ['cache2', 'startupCache', 'thumbnails', 'jumpListCache', 'shader-cache'];
const FF_DEEP = ['cookies.sqlite', 'cookies.sqlite-wal', 'cookies.sqlite-shm', 'webappsstore.sqlite', 'storage/default'];

function list(env) {
  const l = env.LOCALAPPDATA || '', r = env.APPDATA || '';
  return [
    { n: 'Chrome', p: 'chrome', u: path.join(l, 'Google', 'Chrome', 'User Data') },
    { n: 'Edge', p: 'msedge', u: path.join(l, 'Microsoft', 'Edge', 'User Data') },
    { n: 'Brave', p: 'brave', u: path.join(l, 'BraveSoftware', 'Brave-Browser', 'User Data') },
    { n: 'Vivaldi', p: 'vivaldi', u: path.join(l, 'Vivaldi', 'User Data') },
    { n: 'Opera', p: 'opera', u: path.join(r, 'Opera Software', 'Opera Stable'), c: path.join(l, 'Opera Software', 'Opera Stable') },
    { n: 'Opera GX', p: 'opera', u: path.join(r, 'Opera Software', 'Opera GX Stable'), c: path.join(l, 'Opera Software', 'Opera GX Stable') }
  ];
}

const exists = async p => { try { await fsp.lstat(p); return true; } catch (e) { return false; } };
const dirs = async p => { try { return (await fsp.readdir(p, { withFileTypes: true })).filter(d => d.isDirectory()).map(d => path.join(p, d.name)); } catch (e) { return []; } };

/* Taille d'un fichier ou d'un dossier (liens symboliques jamais suivis). */
async function size(p) {
  let st; try { st = await fsp.lstat(p); } catch (e) { return 0; }
  if (st.isSymbolicLink()) return 0;
  if (!st.isDirectory()) return st.size;
  let t = 0; let ents = [];
  try { ents = await fsp.readdir(p); } catch (e) { return 0; }
  for (const e of ents) t += await size(path.join(p, e));
  return t;
}
const sizeAll = async a => { let t = 0; for (const p of a) t += await size(p); return t; };

/* Vide un dossier (le dossier reste) ou supprime un fichier ; ce qui est verrouillé est laissé. */
async function wipe(p) {
  let st; try { st = await fsp.lstat(p); } catch (e) { return; }
  if (!st.isDirectory()) { try { await fsp.unlink(p); } catch (e) {} return; }
  let ents = []; try { ents = await fsp.readdir(p); } catch (e) { return; }
  for (const e of ents) { try { await fsp.rm(path.join(p, e), { recursive: true, force: true, maxRetries: 0 }); } catch (x) {} }
}

async function profiles(u, all) {
  if (!(await exists(u))) return [];
  const o = [];
  if (all || await exists(path.join(u, 'Preferences'))) o.push(u);
  for (const d of await dirs(u)) { const b = path.basename(d); if (b === 'Default' || /^Profile /.test(b)) o.push(d); }
  return o;
}

async function targets(env, mode) {
  const Q = [];
  for (const b of list(env)) {
    if (!(await exists(b.u))) continue;
    const t = ROOT.map(x => path.join(b.u, x));
    const pp = (await profiles(b.u, false)).concat(b.c ? await profiles(b.c, true) : []);
    for (const pf of pp) {
      for (const x of CACHE) t.push(path.join(pf, x));
      if (mode !== 'cache') for (const x of HIST) t.push(path.join(pf, x));
      if (mode === 'deep') for (const x of DEEP) t.push(path.join(pf, x));
    }
    Q.push({ n: b.n, p: b.p, t, h: true });
  }
  const fl = path.join(env.LOCALAPPDATA || '', 'Mozilla', 'Firefox', 'Profiles'), fr = path.join(env.APPDATA || '', 'Mozilla', 'Firefox', 'Profiles');
  if (await exists(fr) || await exists(fl)) {
    const t = [];
    for (const pf of await dirs(fl)) for (const x of FF_CACHE) t.push(path.join(pf, x));
    if (mode === 'deep') for (const pf of await dirs(fr)) for (const x of FF_DEEP) t.push(path.join(pf, x));
    Q.push({ n: 'Firefox', p: 'firefox', t, h: false });
  }
  return Q;
}

/* procs : Set des noms de processus en minuscules, sans « .exe ». */
async function scan(params, { env, procs }) {
  const mode = ['cache', 'history', 'deep'].includes(params && params.mode) ? params.mode : 'cache';
  const go = !!(params && params.go);
  const Q = await targets(env, mode);
  const out = []; let tot = 0, freed = 0;
  for (const x of Q) {
    const open = procs.has(x.p);
    let s = await sizeAll(x.t), f = 0;
    if (go && !open) { for (const d of x.t) await wipe(d); const a = await sizeAll(x.t); f = Math.max(0, s - a); s = a; }
    tot += s; freed += f;
    out.push({ n: x.n, bytes: s, open, freed: f, hist: x.h });
  }
  return { ok: true, bytes: tot, freed, list: out };
}

/* Liste des processus par tasklist (sortie CSV : "nom.exe","pid",...). */
function parseTasklist(txt) {
  const s = new Set();
  for (const line of String(txt || '').split(/\r?\n/)) { const m = line.match(/^"([^"]+?)(?:\.exe)?"/i); if (m) s.add(m[1].toLowerCase()); }
  return s;
}

module.exports = { scan, targets, parseTasklist, size, wipe };
