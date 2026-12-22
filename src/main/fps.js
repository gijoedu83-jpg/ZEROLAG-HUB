/* Images par seconde pendant une partie : PresentMon (Intel, licence MIT, signé) lit les événements d'affichage que Windows
 * publie déjà (ETW) : rien n'est injecté dans le jeu, aucun anti-triche concerné. Coût : moins de 1 % d'un cœur, en priorité basse.
 * Droits administrateur requis par Windows pour lire ces événements. Les temps d'image sont rangés dans un histogramme
 * (taille fixe, quelle que soit la durée de la partie) : moyenne, 1 % low, saccades. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawn } = require('child_process');

const BIN = 0.1, MAXMS = 250, NB = MAXMS / BIN; // temps d'image au dixième de ms jusqu'à 250 ms ; au-delà : pause (chargement, alt-tab)

function stats() {
  return { h: new Uint32Array(NB), n: 0, sum: 0, long: 0, pause: 0, win: { n: 0, sum: 0, lg: 0 }, lastLg: 0 };
}
function add(st, ms) {
  if (!(ms > 0)) return;
  if (ms >= MAXMS) { st.pause++; return; }
  st.h[Math.min(NB - 1, Math.floor(ms / BIN))]++; st.n++; st.sum += ms; st.win.n++; st.win.sum += ms;
  if (ms >= 50) { st.long++; st.win.lg++; } // image de plus de 50 ms : saccade visible
}
/* Temps d'image du percentile p (0..1) : 1 % low = 1000 / temps du 99e percentile. */
function pct(st, p) {
  const want = st.n * p; let c = 0;
  for (let i = 0; i < NB; i++) { c += st.h[i]; if (c >= want) return (i + 0.5) * BIN; }
  return MAXMS;
}
function summary(st) {
  if (st.n < 300) return null; // moins de quelques secondes d'images : pas de chiffre trompeur
  const avg = 1000 * st.n / st.sum, p99 = pct(st, 0.99), p50 = pct(st, 0.5);
  return { fps: Math.round(avg), low1: Math.round(1000 / p99), med: Math.round(1000 / p50), frames: st.n, long: st.long, pause: st.pause };
}
/* Moyenne depuis la dernière lecture (courbe de la partie, une valeur par mesure de 5 s). */
function window_(st) { const w = st.win; const r = w.n >= 10 ? Math.round(1000 * w.n / w.sum) : null; st.lastLg = w.lg || 0; st.win = { n: 0, sum: 0, lg: 0 }; return r; }

/* Mesures en direct (surcouche) : la dernière minute d'images, avec le mode d'affichage du jeu
 * (« direct » = flip indépendant, sans le compositeur de Windows ; « composé » = une image de latence en plus). */
const LIVE = 60000; // une minute d'images (1 % bas)
function liveBuf() { return { t: [], m: [], md: [], i0: 0 }; }
/* Horodatage : les images arrivent par paquets (lecture du fichier toutes les 0,3 s, sortie écrite par blocs) ; chaque image est datée
 * par son propre temps d'image à la suite de la précédente (pas l'heure de lecture), jamais plus de 2,5 s de retard : courbe régulière. */
function liveAdd(L, ms, mode, now) { if (!(ms > 0) || ms >= MAXMS) return; const t = Math.min(now, Math.max((L.vt || 0) + ms, now - 2500)); L.vt = t; L.rx = now; L.t.push(t); L.m.push(ms); L.md.push(mode); if (L.t.length > 40000) { const k = L.t.length - 30000; L.t.splice(0, k); L.m.splice(0, k); L.md.splice(0, k); L.i0 = 0; } }
function modeOf(s) { s = String(s || ''); return /independent flip/i.test(s) ? 'direct' : /composed/i.test(s) ? 'composed' : /legacy flip|fullscreen/i.test(s) ? 'exclusive' : ''; }
/* Surcouche, même méthode qu'un overlay en jeu de référence :
 * - FPS et durée d'image : images de la dernière seconde ;
 * - 1 % bas : moyenne du 1 % d'images les plus lentes de la dernière minute ;
 * - courbe : 12 dernières secondes de durées d'image, tranches de 0,2 s = moyenne de la tranche, sauf si une image dépasse
 *   le seuil de saccade (1,5 × la médiane, 30 ms au moins) : la tranche montre alors cette image (pic). */
const GRAPH = 12000, LOWS = 60000;
function live(L, now, pts) {
  pts = pts || 60; now = now || Date.now();
  let i = L.i0; while (i < L.t.length && L.t[i] < now - LIVE) i++; L.i0 = i;
  if (L.i0 > 5000) { L.t.splice(0, L.i0); L.m.splice(0, L.i0); L.md.splice(0, L.i0); L.i0 = 0; i = 0; }
  const n = L.t.length - i; if (n < 10) return null;
  const tl = L.t[L.t.length - 1];
  let s1 = 0, n1 = 0; const md = {}, low = [], gr = [];
  for (let j = i; j < L.t.length; j++) {
    const t = L.t[j], ms = L.m[j]; low.push(ms);
    if (t >= tl - 1000) { s1 += ms; n1++; }
    if (t >= tl - 1000 && L.md[j]) md[L.md[j]] = (md[L.md[j]] || 0) + 1; // mode d'affichage de la dernière seconde (jeu quitté par Alt+Tab : vite repéré)
    if (t >= now - GRAPH) gr.push(j);
  }
  // 1 % bas (dernière minute) : moyenne des images les plus lentes
  let low1 = null;
  if (low.length >= 100) { low.sort((a, b) => b - a); const k = Math.ceil(low.length / 100); let s = 0; for (let q = 0; q < k; q++) s += low[q]; low1 = Math.round(1000 / (s / k)); }
  // courbe
  const gm = gr.map(j => L.m[j]).sort((a, b) => a - b), gn = gm.length;
  const med = gn ? (gm[gn >> 1] + gm[(gn - 1) >> 1]) / 2 : 16, thr = Math.max(30, 1.5 * med);
  const B = new Array(pts).fill(0), Bs = new Array(pts).fill(0), Bn = new Array(pts).fill(0), step = GRAPH / pts; let lg = 0;
  for (const j of gr) { const ms = L.m[j], b = Math.min(pts - 1, Math.max(0, Math.floor((L.t[j] - (now - GRAPH)) / step))); if (ms > B[b]) B[b] = ms; Bs[b] += ms; Bn[b]++; if (ms > thr) lg++; }
  const g = B.map((m, b) => Bn[b] ? +(m > thr ? m : Bs[b] / Bn[b]).toFixed(1) : 0);
  for (let b = 1; b < pts; b++) if (!g[b] && g[b - 1]) g[b] = g[b - 1]; // tranche sans image reçue (paquet en retard) : valeur précédente
  const mode = Object.keys(md).sort((a, b) => md[b] - md[a])[0] || '';
  let mnow = ''; for (let j = L.t.length - 1, c = 0; j >= i && c < 12; j--, c++) if (L.md[j]) { mnow = L.md[j]; break; } // mode des toutes dernières images (sortie / retour dans le jeu)
  return { fps: n1 ? Math.round(1000 * n1 / s1) : null, ft: n1 ? +(s1 / n1).toFixed(1) : null, low1, lg, g, thr: +thr.toFixed(1), mode, mnow, age: Math.max(0, Math.round(now - (L.rx || tl))) }; // age = temps depuis la dernière image REÇUE (les dates d'images ont jusqu'à 2,5 s de retard)
}

/* Lecture d'une sortie CSV de PresentMon (--v1_metrics) : colonnes MsBetweenPresents et PresentMode. */
/* Programmes qui affichent des images mais ne sont jamais le jeu (bureau, navigateurs, discussion, lanceurs, surcouches). */
const NOT_GAME = /^(dwm|explorer|zerolag hub|electron|chrome|msedge|msedgewebview2|firefox|opera|brave|vivaldi|discord|steam|steamwebhelper|epicgameslauncher|eadesktop|ubisoftconnect|upc|battle\.net|riotclientux|obs64|obs32|nvidia overlay|nvcontainer|gamebar|gamebarftserver|textinputhost|searchhost|searchapp|startmenuexperiencehost|shellexperiencehost|applicationframehost|lockapp|systemsettings|code|spotify|teams|ms-teams|slack|whatsapp|telegram|claude|chatgpt)\.exe$|launcher|webhelper|webview|overlay|crashhandler|crashreport/i;
/* app : exe du jeu. S'il n'affiche aucune image après 3 s alors que d'autres programmes en affichent (lanceur enregistré
   à la place du jeu, exe renommé…), la mesure se cale sur le programme qui en affiche le plus, hors NOT_GAME. */
/* Texte de PresentMon : UTF-8 ou UTF-16 (sortie redirigée selon la version) ; détecté sur les premiers octets, octet impair gardé pour la suite. */
function decoder() {
  let enc = null, carry = null;
  return b => {
    if (typeof b === 'string') return b;
    if (carry) { b = Buffer.concat([carry, b]); carry = null; }
    if (!enc) { if (b.length < 2) { carry = b; return ''; } enc = (b[0] === 0xff && b[1] === 0xfe) || (b[1] === 0 && b[0] !== 0) ? 'utf16le' : 'utf8'; if (b[0] === 0xff && b[1] === 0xfe) b = b.subarray(2); else if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) b = b.subarray(3); }
    if (enc === 'utf16le' && b.length % 2) { carry = b.subarray(b.length - 1); b = b.subarray(0, b.length - 1); }
    return b.toString(enc);
  };
}

/* Diagnostic de la dernière mesure (page Compteur FPS) : programme suivi et images reçues par seconde pour chaque programme, comptées
 * sans passer par les durées d'image. Reste sur le PC. */
let lastDiag = null;
function parser(onFrame, app, now) {
  let buf = '', col = -1, mcol = -1, acol = -1; app = app ? String(app).toLowerCase() : '';
  now = now || Date.now; const t0 = now(), cnt = new Map(); let mine = 0, use = app;
  const weak = /launcher|start_protected/i.test(app); // un lanceur n'est jamais le jeu : ses images ne bloquent pas la recherche du vrai programme
  let rate = new Map(), rateAt = t0;
  const dec = decoder(), seen = { rows: 0, hdr: false };
  const f = chunk => {
    buf += dec(chunk); let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!l) continue;
      const c = l.split(',');
      seen.rows++;
      if (col < 0) { const h = c.map(x => x.trim().toLowerCase()); col = ['msbetweenpresents', 'frametime', 'msbetweenappstart'].map(k => h.indexOf(k)).find(k => k >= 0); if (col === undefined) col = -2; mcol = h.indexOf('presentmode'); acol = h.indexOf('application'); continue; } // ligne d'en-tête (colonnes v1 ou v2)
      seen.hdr = col >= 0;
      if (app && acol >= 0) {
        const a = String(c[acol]).toLowerCase();
        rate.set(a, (rate.get(a) || 0) + 1);
        { const el = now() - rateAt; if (el >= 5000) { lastDiag = { at: now(), app: use, top: [...rate].map(([n, k]) => ({ app: n, ips: Math.round(k * 1000 / el) })).sort((x, y) => y.ips - x.ips).slice(0, 4) }; rate = new Map(); rateAt = now(); } }
        if (weak && a === app) continue;
        if (a === app) { mine++; if (use !== app) { use = app; f.app = app; } } // le jeu attendu affiche des images : toujours lui
        else if (a !== use) {
          if (!mine && !NOT_GAME.test(a)) { const n = (cnt.get(a) || 0) + 1; cnt.set(a, n); if (now() - t0 > 3000 && n >= 60 && n === Math.max(...cnt.values())) { use = a; f.app = a; } }
          if (a !== use) continue;
        }
      }
      const ms = col >= 0 ? parseFloat(c[col]) : NaN; if (!(ms > 0)) continue; f.n = (f.n || 0) + 1;
      onFrame(ms, mcol >= 0 ? modeOf(c[mcol]) : '');
    }
    if (buf.length > 1 << 20) buf = '';
  };
  f.app = app;
  /* Diagnostic affiché par la surcouche si rien n'arrive : fichier vide, en-tête illisible, jeu absent de la mesure */
  f.why = () => !seen.rows ? 'vide' : !seen.hdr ? 'entete' : !f.n ? 'absent' : '';
  return f;
}

function exePath() {
  const cands = [process.resourcesPath && path.join(process.resourcesPath, 'presentmon', 'PresentMon.exe'), path.join(__dirname, '..', '..', 'build', 'presentmon', 'PresentMon.exe')];
  return cands.find(p => p && fs.existsSync(p)) || null;
}

/* Lance la mesure pour un exe (nom de fichier du jeu). Retourne null si impossible (outil absent, pas administrateur). */
function start(exe, opt) {
  opt = opt || {};
  const bin = opt.bin || exePath();
  if (!bin || !opt.admin || !/^[\w .()+-]{1,80}\.exe$/i.test(exe || '')) return null;
  const st = stats(), L = liveBuf();
  let child = null, err = '';
  try {
    child = spawn(bin, ['--exclude', 'dwm.exe', '--output_stdout', '--no_console_stats', '--v1_metrics', '--no_track_gpu', '--no_track_input', '--no_track_display',
      '--session_name', 'ZeroLagHub', '--stop_existing_session'], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) { return null; }
  try { os.setPriority(child.pid, os.constants.priority.PRIORITY_ABOVE_NORMAL); } catch (e) {}
  const pf = parser((ms, md) => { add(st, ms); liveAdd(L, ms, md, Date.now()); }, exe);
  child.stdout.on('data', pf);
  child.stderr.setEncoding('utf8'); child.stderr.on('data', d => { err = (err + d).slice(-500); });
  let alive = true; child.on('exit', () => { alive = false; }); child.on('error', () => { alive = false; });
  return {
    exe, sample: () => window_(st), live: () => live(L), long: () => st.lastLg, result: () => summary(st), alive: () => alive, error: () => err.trim(), why: () => pf.why(),
    stop() {
      if (alive) { try { child.kill(); } catch (e) {} }
      alive = false;
      // Arrêt brutal du processus : la session de traçage Windows est fermée proprement par une seconde commande
      try { spawn(bin, ['--session_name', 'ZeroLagHub', '--terminate_existing_session'], { windowsHide: true, stdio: 'ignore' }).on('error', () => {}); } catch (e) {}
      return summary(st);
    }
  };
}
/* Sans mode administrateur : PresentMon lancé par la tâche planifiée installée une fois (droits élevés, dossier protégé).
 * Il écrit un CSV de tous les programmes ; ZeroLag le lit au fur et à mesure et ne garde que le jeu. */
function startTask(exe, opt) {
  if (!opt || !opt.run || !opt.name || !opt.out || !/^[\w .()+-]{1,80}\.exe$/i.test(exe || '')) return null;
  const st = stats(), L = liveBuf(), t0 = Date.now();
  let off = 0, feed = null, alive = true, err = '', timer = null, seen = false, busy = false;
  opt.run('schtasks.exe', ['/run', '/tn', opt.name]).then(r => { if (r && r.code) { alive = false; err = 'tâche introuvable'; } }).catch(() => { alive = false; err = 'tâche'; });
  function poll() {
    if (busy || !alive) return; busy = true;
    fs.stat(opt.out, (e, f) => {
      if (e || f.mtimeMs < t0 - 2000) { busy = false; if (!seen && Date.now() - t0 > 20000) { alive = false; err = 'aucune mesure'; } return; } // fichier d'une partie précédente : pas encore réécrit
      if (!seen || f.size < off) { seen = true; off = 0; feed = parser((ms, md) => { add(st, ms); liveAdd(L, ms, md, Date.now()); }, exe); }
      if (f.size === off) { busy = false; return; }
      const len = Math.min(f.size - off, 4 << 20);
      fs.open(opt.out, 'r', (e2, fd) => {
        if (e2) { busy = false; return; }
        const b = Buffer.alloc(len);
        fs.read(fd, b, 0, len, off, (e3, n) => { fs.close(fd, () => {}); if (!e3 && n) { off += n; feed(b.subarray(0, n)); } busy = false; });
      });
    });
  }
  timer = setInterval(poll, 150); // lecture du fichier de mesure : moins de retard (simple test de taille la plupart du temps)
  return {
    exe, task: true, sample: () => window_(st), live: () => live(L), long: () => st.lastLg, result: () => summary(st), alive: () => alive, error: () => err, why: () => !seen ? 'fichier' : feed ? feed.why() : '',
    stop() { // /end n'arrête que cmd : la tâche « - fin » ferme la session de mesure, PresentMon s'arrête alors de lui-même
      clearInterval(timer); opt.run('schtasks.exe', ['/end', '/tn', opt.name]).catch(() => {});
      if (opt.stop) opt.run('schtasks.exe', ['/run', '/tn', opt.stop]).catch(() => {});
      alive = false; return summary(st);
    }
  };
}
module.exports = { diag: () => lastDiag, start, startTask, exePath, NOT_GAME, _live: live, _liveBuf: liveBuf, _liveAdd: liveAdd, _modeOf: modeOf, _stats: stats, _add: add, _summary: summary, _parser: parser, _window: window_ };
