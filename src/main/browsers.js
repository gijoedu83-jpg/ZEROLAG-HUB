/* Nettoyage du cache des navigateurs, fait directement par l'application (Node), sans PowerShell.
   Cache seulement (go = nettoyer, sinon mesurer). Navigateur ouvert = ignoré. */
'use strict';
const fsp = require('fs').promises;
const path = require('path');

const CACHE = ['Cache', 'Code Cache', 'GPUCache', 'DawnCache', 'DawnGraphiteCache', 'DawnWebGPUCache', 'Service Worker/CacheStorage']; // jamais ScriptCache : il contient aussi le programme des extensions, qui ne démarrent plus sans lui
const ROOT = ['ShaderCache', 'GrShaderCache', 'GraphiteDawnCache'];
const FF_CACHE = ['cache2', 'startupCache', 'thumbnails', 'jumpListCache', 'shader-cache'];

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

async function targets(env) {
  const Q = [];
  for (const b of list(env)) {
    if (!(await exists(b.u))) continue;
    const t = ROOT.map(x => path.join(b.u, x));
    const pp = (await profiles(b.u, false)).concat(b.c ? await profiles(b.c, true) : []);
    for (const pf of pp) {
      for (const x of CACHE) t.push(path.join(pf, x));
    }
    Q.push({ n: b.n, p: b.p, t, h: true });
  }
  const fl = path.join(env.LOCALAPPDATA || '', 'Mozilla', 'Firefox', 'Profiles');
  if (await exists(fl)) {
    const t = [];
    for (const pf of await dirs(fl)) for (const x of FF_CACHE) t.push(path.join(pf, x));
    Q.push({ n: 'Firefox', p: 'firefox', t, h: false });
  }
  return Q;
}

/* procs : Set des noms de processus en minuscules, sans « .exe ». */
async function scan(params, { env, procs }) {
  const go = !!(params && params.go);
  const Q = await targets(env);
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

/* Fermeture NORMALE des navigateurs choisis par l'utilisateur (taskkill sans /F = comme la croix de la fenêtre).
   Jamais d'arrêt forcé : tuer un navigateur avant de lire ses dossiers est le comportement d'un voleur de données (antivirus).
   Ce qui reste ouvert (ex. Edge « Démarrage rapide » en arrière-plan) est renvoyé dans left, puis ignoré par le nettoyage.
   deps : run(file, args) → { out }, sleep(ms). */
const PROC = { Chrome: 'chrome', Edge: 'msedge', Brave: 'brave', Vivaldi: 'vivaldi', Opera: 'opera', 'Opera GX': 'opera', Firefox: 'firefox' };
async function close(names, { run, sleep, wait }) {
  const want = [...new Set((names || []).filter(n => PROC[n]))];
  const procs = [...new Set(want.map(n => PROC[n]))];
  if (!procs.length) return { ok: true, closed: [], left: [] };
  await run('taskkill.exe', procs.reduce((a, p) => a.concat(['/IM', p + '.exe']), []));
  let open = new Set(procs), t = 0;
  const lim = wait || 12000;
  while (t < lim) {
    await sleep(500); t += 500;
    const now = parseTasklist((await run('tasklist.exe', ['/FO', 'CSV', '/NH'])).out);
    open = new Set(procs.filter(p => now.has(p)));
    if (!open.size) break;
  }
  const left = want.filter(n => open.has(PROC[n]));
  return { ok: true, closed: want.filter(n => !left.includes(n)), left };
}

module.exports = { scan, targets, parseTasklist, size, wipe, close, PROC };
