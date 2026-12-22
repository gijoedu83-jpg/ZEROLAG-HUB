/* Images par seconde pendant une partie : PresentMon (Intel, licence MIT, signé) lit les événements d'affichage que Windows
 * publie déjà (ETW) : rien n'est injecté dans le jeu, aucun anti-triche concerné. Jamais en priorité basse : processeur chargé,
 * PresentMon ne rend alors plus rien (vérifié sur un vrai Windows, tests/win-ov).
 * Chiffre affiché = images réellement affichées à l'écran (MsBetweenDisplayChange), images générées comprises quand le jeu, le pilote ou
 * leur kit les présente à Windows ; à défaut (affichage non suivi), images présentées par le jeu (MsBetweenPresents).
 * Droits administrateur requis par Windows pour lire ces événements. Les temps d'image sont rangés dans un histogramme
 * (taille fixe, quelle que soit la durée de la partie) : moyenne, 1 % low, saccades. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawn } = require('child_process');

const BIN = 0.1, MAXMS = 250, NB = MAXMS / BIN; // temps d'image au dixième de ms jusqu'à 250 ms ; au-delà : pause (chargement, alt-tab)

function stats() {
  return { h: new Uint32Array(NB), n: 0, sum: 0, long: 0, pause: 0, win: { n: 0, sum: 0, lg: 0 }, lastLg: 0, thr: 50 };
}
function add(st, ms) {
  if (!(ms > 0)) return;
  if (ms >= MAXMS) { st.pause++; return; }
  st.h[Math.min(NB - 1, Math.floor(ms / BIN))]++; st.n++; st.sum += ms; st.win.n++; st.win.sum += ms;
  if (ms >= st.thr) { st.long++; st.win.lg++; } // saccade : même règle que le compteur (1,5 × la durée habituelle, 30 ms au moins)
}
/* Temps d'image du percentile p (0..1). */
function pct(st, p) {
  const want = st.n * p; let c = 0;
  for (let i = 0; i < NB; i++) { c += st.h[i]; if (c >= want) return (i + 0.5) * BIN; }
  return MAXMS;
}
function summary(st) {
  if (st.n < 300) return null; // moins de quelques secondes d'images : pas de chiffre trompeur
  const avg = 1000 * st.n / st.sum, p50 = pct(st, 0.5), k = Math.ceil(st.n / 100);
  let c = 0, s = 0; for (let i = NB - 1; i >= 0 && c < k; i--) { const q = Math.min(st.h[i], k - c); c += q; s += q * (i + 0.5) * BIN; } // 1 % low : moyenne du 1 % d'images les plus lentes, comme le compteur
  return { fps: Math.round(avg), low1: Math.round(1000 * c / s), med: Math.round(1000 / p50), frames: st.n, long: st.long, pause: st.pause };
}
/* Moyenne depuis la dernière lecture (courbe de la partie, une valeur par mesure de 5 s). */
function window_(st) { const w = st.win; const r = w.n >= 10 ? Math.round(1000 * w.n / w.sum) : null; st.lastLg = w.lg || 0; if (r) st.thr = Math.max(30, 1500 / r); st.win = { n: 0, sum: 0, lg: 0 }; return r; }

/* Mesures en direct (surcouche) : la dernière minute d'images, avec le mode d'affichage du jeu
 * (« direct » = flip indépendant, sans le compositeur de Windows ; « composé » = une image de latence en plus). */
const LIVE = 60000; // une minute d'images (1 % bas)
function liveBuf() { return { t: [], m: [], md: [], i0: 0 }; }
/* Horodatage : heure donnée par PresentMon (colonne TimeInMs ou TimeInSeconds), recalée sur l'horloge du PC par le plus petit retard
 * constaté. Sans cette colonne : chaque image à la suite de la précédente, jamais plus de 2,5 s de retard. */
function liveAdd(L, ms, mode, now, tm) {
  if (!(ms > 0)) return; L.rx = now;
  let t;
  if (tm >= 0) { const o = now - tm; if (L.off === undefined || o < L.off) L.off = o; t = tm + L.off; } else t = Math.min(now, Math.max((L.vt || 0) + ms, now - 2500));
  L.vt = t; if (ms >= MAXMS) return;
  L.t.push(t); L.m.push(ms); L.md.push(mode);
  if (L.t.length > 40000) { const k = L.t.length - 30000; L.t.splice(0, k); L.m.splice(0, k); L.md.splice(0, k); L.i0 = 0; }
}
function modeOf(s) { s = String(s || ''); return /hardware composed/i.test(s) ? 'plane' : /independent flip/i.test(s) ? 'direct' : /composed/i.test(s) ? 'composed' : /legacy flip|fullscreen/i.test(s) ? 'exclusive' : ''; }
/* Surcouche, même méthode qu'un overlay en jeu de référence :
 * - FPS et durée d'image : images de la dernière seconde ;
 * - 1 % bas : moyenne du 1 % d'images les plus lentes de la dernière minute ;
 * - courbe : 12 dernières secondes de durées d'image, tranches de 0,2 s = moyenne de la tranche, sauf si une image dépasse
 *   le seuil de saccade (1,5 × la médiane, 30 ms au moins) : la tranche montre alors cette image (pic). */
const GRAPH = 12000;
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

/* Diagnostic de la dernière mesure (page Compteur FPS) : programme suivi, images par seconde de chaque programme. Reste sur le PC. */
let lastDiag = null;
/* Choix du programme mesuré :
 * - le jeu attendu dès qu'il affiche vraiment (10 images en 2 s : l'écran de démarrage d'un lanceur ne suffit pas) ; après 600 images, plus de doute ;
 * - sinon, après 3 s, le programme qui affiche le plus d'images (ni navigateur, ni lanceur, ni outil) ;
 * - un jeu protégé peut apparaître « <unknown> » : chaque processus sans nom est suivi à part.
 * Dans ce programme, une seule chaîne d'images (celle qui en affiche le plus) : une petite fenêtre annexe ne fausse pas le chiffre. */
function parser(onFrame, app, now) {
  let buf = '', C = null; app = app ? String(app).toLowerCase() : '';
  now = now || Date.now; const t0 = now(), dec = decoder(), seen = { rows: 0, hdr: false };
  const weak = /launcher|start_protected/i.test(app); // un lanceur n'est jamais le jeu
  let use = app, mine = 0, cnt = new Map(), win = new Map(), winAt = t0, prevWin = new Map(), chains = new Map(), chain = null, chAt = t0;
  let rate = new Map(), gen = 0, shown = 0, rateAt = t0, rowsG = 0, disp = null; // disp : true = images affichées suivies ; false = repli sur les images présentées
  const pick = a => { if (a === use) return; use = a; f.app = a; chains = new Map(); chain = null; rowsG = 0; disp = null; };
  const cols = c => {
    const h = c.map(x => x.trim().toLowerCase()), ix = (...k) => { const v = k.map(n => h.indexOf(n)).find(n => n >= 0); return v === undefined ? -1 : v; };
    C = { ms: ix('msbetweenpresents', 'frametime', 'msbetweenappstart'), dc: ix('msbetweendisplaychange', 'displayedtime'), md: ix('presentmode'), app: ix('application'), pid: ix('processid'), sc: ix('swapchainaddress'), ty: ix('frametype'), tms: ix('timeinms'), ts: ix('timeinseconds') };
    seen.hdr = C.ms >= 0;
  };
  function row(c) {
    if (app && C.app >= 0) {
      const T = now(); let a = String(c[C.app]).toLowerCase(); if (a[0] === '<') a += '#' + c[C.pid];
      rate.set(a, (rate.get(a) || 0) + 1);
      if (T - rateAt >= 5000) {
        const el = T - rateAt, ips = n => Math.round(n * 1000 / el);
        lastDiag = { at: T, app: use, disp: disp === true, shown: ips(shown), gen: ips(gen), top: [...rate].map(([n, k]) => ({ app: n, ips: ips(k) })).sort((x, y) => y.ips - x.ips).slice(0, 4) };
        rate = new Map(); gen = shown = 0; rateAt = T;
      }
      if (T - winAt >= 2000) { prevWin = T - winAt < 4000 ? win : new Map(); win = new Map(); winAt = T; }
      win.set(a, (win.get(a) || 0) + 1); const recent = n => (win.get(n) || 0) + (prevWin.get(n) || 0);
      if (a === app && !weak) { mine++; if (use !== app && recent(app) >= 10) pick(app); }
      else if (a !== use && mine < 600 && !NOT_GAME.test(a) && !(a === app)) {
        const n = (cnt.get(a) || 0) + 1; cnt.set(a, n);
        if (T - t0 > 3000 && n >= 60 && n === Math.max(...cnt.values()) && recent(a) >= 30 && (use !== app || weak || !recent(app))) pick(a);
      }
      if (a !== use || (weak && a === app)) return;
      if (C.sc >= 0) { // chaîne d'images principale de ce programme
        const k = c[C.pid] + ':' + c[C.sc]; chains.set(k, (chains.get(k) || 0) + 1);
        if (chain === null) chain = k;
        if (k !== chain && chains.get(k) > 1.5 * (chains.get(chain) || 0) + 10) { chain = k; rowsG = 0; disp = null; }
        if (T - chAt >= 3000) { chains = new Map(); chAt = T; }
        if (k !== chain) return;
      }
    }
    let ms = C.ms >= 0 ? parseFloat(c[C.ms]) : NaN; const d = C.dc >= 0 ? parseFloat(c[C.dc]) : NaN; f.n = (f.n || 0) + 1; rowsG++;
    if (C.dc >= 0) {
      if (d > 0) { if (disp !== true) disp = true; ms = d; }
      else if (disp === null && rowsG < 200) return; // pas encore su si l'affichage est suivi
      else if (disp === true) return; // image jamais affichée (jeu caché, image remplacée avant l'affichage)
      else disp = false;
    }
    if (!(ms > 0)) return;
    shown++; if (C.ty >= 0 && /fg|afmf|repeated/i.test(c[C.ty])) gen++;
    const tm = C.tms >= 0 ? parseFloat(c[C.tms]) : C.ts >= 0 ? 1000 * parseFloat(c[C.ts]) : NaN;
    onFrame(ms, C.md >= 0 ? modeOf(c[C.md]) : '', tm);
  }
  const f = chunk => {
    buf += dec(chunk); let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l) continue;
      const c = l.split(','); seen.rows++;
      if (!C) { cols(c); continue; }
      row(c);
    }
    if (buf.length > 1 << 20) buf = '';
  };
  f.app = app;
  /* Diagnostic : fichier vide, en-tête illisible, jeu absent de la mesure */
  f.why = () => !seen.rows ? 'vide' : !seen.hdr ? 'entete' : !f.n ? 'absent' : '';
  return f;
}

function exePath() {
  const cands = [process.resourcesPath && path.join(process.resourcesPath, 'presentmon', 'PresentMon.exe'), path.join(__dirname, '..', '..', 'build', 'presentmon', 'PresentMon.exe')];
  return cands.find(p => p && fs.existsSync(p)) || null;
}

const EXE_OK = /^[\w .()+-]{1,80}\.exe$/i;
/* Suivi complet : mode d'affichage, images affichées, images générées. Repli sans affichage si Windows ne le fournit pas (machine virtuelle, pilote). */
const ARGS = ['--exclude', 'dwm.exe', '--output_stdout', '--no_console_stats', '--no_track_gpu', '--no_track_input'];
const FULL = ['--track_frame_type'], SIMPLE = ['--no_track_display'];
let simpleOnly = false, simpleHits = 0, sessN = 0; // repli retenu jusqu'à la fermeture de ZeroLag s'il a servi à deux parties

/* Une source = un PresentMon qui voit tous les programmes. push(texte) reçoit sa sortie. */
function procSource(bin, simple, push) {
  let child, err = '', alive = true; const name = 'ZeroLagHub' + (sessN++ % 2 ? 'B' : 'A'); // deux noms en alternance : fermer l'ancienne session ne coupe jamais la nouvelle
  try { child = spawn(bin, [...ARGS, ...(simple ? SIMPLE : FULL), '--session_name', name, '--stop_existing_session'], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return null; }
  try { os.setPriority(child.pid, os.constants.priority.PRIORITY_ABOVE_NORMAL); } catch (e) {}
  child.stdout.on('data', push); child.stderr.setEncoding('utf8'); child.stderr.on('data', d => { err = (err + d).slice(-500); });
  child.on('exit', () => { alive = false; }); child.on('error', () => { alive = false; });
  return { alive: () => alive, error: () => err.trim(), why: () => '',
    stop() {
      if (alive) { try { child.kill(); } catch (e) {} } alive = false;
      // Arrêt brutal du processus : la session de traçage Windows est fermée proprement par une seconde commande
      try { spawn(bin, ['--session_name', name, '--terminate_existing_session'], { windowsHide: true, stdio: 'ignore' }).on('error', () => {}); } catch (e) {}
    } };
}
/* Sans mode administrateur : PresentMon lancé par la tâche planifiée installée une fois (droits élevés, dossier protégé).
 * Il écrit un CSV de tous les programmes ; ZeroLag le lit au fur et à mesure et ne garde que le jeu. */
function taskSource(o, simple, push) {
  const t0 = Date.now(), task = simple && o.simple ? o.simple : o.name;
  let off = 0, alive = true, err = '', seen = false, busy = false;
  o.run('schtasks.exe', ['/run', '/tn', task]).then(r => { if (r && r.code) { alive = false; err = 'tâche introuvable'; } }).catch(() => { alive = false; err = 'tâche'; });
  function poll() {
    if (busy || !alive) return; busy = true;
    fs.stat(o.out, (e, f) => {
      if (e || f.mtimeMs < t0 - 2000) { busy = false; if (!seen && Date.now() - t0 > 20000) { alive = false; err = 'aucune mesure'; } return; } // fichier d'une partie précédente : pas encore réécrit
      if (!seen || f.size < off) { seen = true; off = 0; push(null); } // nouveau fichier : nouvel en-tête
      if (f.size === off) { busy = false; return; }
      const len = Math.min(f.size - off, 4 << 20);
      fs.open(o.out, 'r', (e2, fd) => {
        if (e2) { busy = false; return; }
        const b = Buffer.alloc(len);
        fs.read(fd, b, 0, len, off, (e3, n) => { fs.close(fd, () => {}); if (!e3 && n && alive) { off += n; push(b.subarray(0, n)); } busy = false; });
      });
    });
  }
  const timer = setInterval(poll, 150); // simple test de taille la plupart du temps
  return { task: true, alive: () => alive, error: () => err, why: () => !seen ? 'fichier' : '',
    stop() { // /end n'arrête que cmd : la tâche « - fin » ferme la session de mesure, PresentMon s'arrête alors de lui-même
      clearInterval(timer); alive = false; o.run('schtasks.exe', ['/end', '/tn', task]).catch(() => {});
      if (o.stop) o.run('schtasks.exe', ['/run', '/tn', o.stop]).catch(() => {});
    } };
}
/* UNE mesure pour toute l'application : le compteur et le rapport de partie la partagent. Avant, chacun lançait la sienne sous le même nom,
 * et l'arrêt de l'une coupait l'autre (compteur disparu en cours de partie). Changer de programme suivi ne relance rien. */
/* Processeur saturé par le jeu : ZeroLag, en priorité normale, restait figé 6 à 14 s (vérifié sur un vrai Windows), donc le compteur aussi.
 * Un cran au-dessus pendant la mesure seulement : 2 ms de retard. Il ne calcule presque rien, le jeu n'y perd pas. */
function selfPrio(up) { try { os.setPriority(0, up ? os.constants.priority.PRIORITY_ABOVE_NORMAL : os.constants.priority.PRIORITY_NORMAL); } catch (e) {} }
let hub = null, stoppedAt = 0; const T = { none: 10000, relay: 2500, check: 1000 };
function hubOpen(mk, linger) {
  const h = { subs: new Set(), head: null, src: null, simple: simpleOnly, at: Date.now(), rows: 0, timer: null, off: null, mk, linger };
  let dec = decoder(), buf = '', gen = 0;
  const push = d => {
    if (d === null) { dec = decoder(); buf = ''; h.head = null; h.subs.forEach(x => x.reset()); return; }
    buf += dec(d); const i = buf.lastIndexOf('\n'); if (i < 0) return;
    let t = buf.slice(0, i + 1); buf = buf.slice(i + 1);
    if (h.head === null) { const j = t.search(/[^\s]/); if (j < 0) return; t = t.slice(j); h.head = t.slice(0, t.indexOf('\n') + 1); t = t.slice(h.head.length); h.subs.forEach(x => x.feed(h.head)); }
    if (t) { h.rows++; h.subs.forEach(x => x.feed(t)); }
  };
  const open = () => { selfPrio(true); h.at = Date.now(); h.rows = 0; push(null); const g = ++gen; h.src = mk(h.simple, d => { if (g === gen) push(d); }); return !!h.src; }; // sortie tardive d'une source arrêtée : ignorée
  h.close = () => { gen++; selfPrio(false); clearInterval(h.timer); clearTimeout(h.off); clearTimeout(h.late); if (h.src) h.src.stop(); h.src = null; stoppedAt = Date.now(); if (hub === h) hub = null; };
  h.alive = () => h.late ? true : !!(h.src && h.src.alive());
  // Aucune ligne en 10 s avec le suivi complet : Windows ne fournit pas l'affichage ici → mesure simple (images présentées). Toujours rien
  // (jeu en chargement, écran noir) : retour au suivi complet, et ainsi de suite jusqu'à la première image.
  h.timer = setInterval(() => {
    if (!h.src || !h.src.alive() || h.src.why() !== '') return;
    const el = Date.now() - h.at;
    if (h.rows) { if (h.simple && !h.ok) { h.ok = true; if (el < 6000 && ++simpleHits >= 2) simpleOnly = true; } return; }
    if (el > T.none && !simpleOnly) { gen++; h.src.stop(); h.src = null; h.simple = !h.simple; h.late = setTimeout(() => { h.late = null; open(); }, linger ? T.relay : 0); }
  }, T.check);
  if (h.timer.unref) h.timer.unref();
  const wait = linger && Date.now() - stoppedAt < 3000 ? 3000 - (Date.now() - stoppedAt) : 0; // la fermeture précédente (tâche « - fin ») doit être terminée
  if (wait) { h.late = setTimeout(() => { h.late = null; open(); }, wait); return h; }
  return open() ? h : null;
}
function lease(exe, mk, kind, linger) {
  if (hub && (hub.kind !== kind || !hub.alive())) hub.close();
  if (!hub) { hub = hubOpen(mk, linger); if (!hub) return null; hub.kind = kind; }
  const h = hub; clearTimeout(h.off); h.off = null;
  const st = stats(), L = liveBuf(); let pf, on = true;
  const mkp = () => { pf = parser((ms, md, tm) => { add(st, ms); liveAdd(L, ms, md, Date.now(), tm); }, exe); L.off = undefined; };
  mkp(); const sub = { feed: t => pf(t), reset: mkp }; if (h.head) pf(h.head); h.subs.add(sub);
  return {
    exe, task: kind === 'task', sample: () => window_(st), live: () => { const r = live(L); if (r) r.app = pf.app; return r; }, long: () => st.lastLg, result: () => summary(st), alive: () => on && h.alive(), error: () => (h.src && h.src.error()) || '', why: () => (h.src && h.src.why()) || pf.why(),
    stop() {
      if (on) { on = false; h.subs.delete(sub); if (!h.subs.size && hub === h) { if (linger) h.off = setTimeout(() => { if (!h.subs.size) h.close(); }, linger); else h.close(); } }
      return summary(st);
    }
  };
}
const LINGER = 4000; // compteur et rapport se relaient sans relancer la mesure
/* Mode administrateur. Retourne null si impossible (outil absent, pas administrateur). */
function start(exe, opt) {
  opt = opt || {}; const bin = opt.bin || exePath();
  if (!bin || !opt.admin || !EXE_OK.test(exe || '')) return null;
  return lease(exe, (simple, push) => procSource(bin, simple, push), 'admin', opt.linger === undefined ? LINGER : opt.linger);
}
function startTask(exe, opt) {
  if (!opt || !opt.run || !opt.name || !opt.out || !EXE_OK.test(exe || '')) return null;
  return lease(exe, (simple, push) => taskSource(opt, simple, push), 'task', opt.linger === undefined ? LINGER : opt.linger);
}
/* Fermeture de ZeroLag : rien ne reste en arrière-plan. */
function stopAll() { if (hub) hub.close(); }
module.exports = { _T: T, diag: () => lastDiag, simple: () => simpleOnly, stopAll, start, startTask, exePath, NOT_GAME, _live: live, _liveBuf: liveBuf, _liveAdd: liveAdd, _modeOf: modeOf, _stats: stats, _add: add, _summary: summary, _parser: parser, _window: window_ };
