/* ZeroLag Hub — processus principal Electron. */
'use strict';
const { app, BrowserWindow, ipcMain, shell, dialog, Menu, Tray, Notification, nativeImage } = require('electron');
const path = require('path');
const { createEngine } = require('../shared/engine');
const backendWin = require('./backend-win');
const storeMod = require('./store');
const watcherMod = require('./watcher');
const { createUpdater } = require('./updater');
const ICON = path.join(__dirname, '..', '..', 'build', 'icon.ico'), TRAY = path.join(__dirname, '..', '..', 'build', 'tray.ico'); // TRAY : logo réduit au Z et à l'éclair, lisible en 16 pixels
const HIDDEN = process.argv.includes('--hidden');

app.setAppUserModelId('com.zerolag.hub');
// --elevated : relance en administrateur ; l'ancienne fenêtre peut encore tourner une fraction de seconde → on attendra le verrou.
const ELEVATED = process.argv.includes('--elevated');
// --menage : lancé par le désinstalleur, sans fenêtre (build/installer.nsh)
const MENAGE = process.argv.includes('--menage');
if (MENAGE) app.disableHardwareAcceleration();
let gotLock = MENAGE || app.requestSingleInstanceLock();
if (!gotLock && !ELEVATED) { app.quit(); process.exit(0); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* Désinstallation : Boost resté actif rendu, démarrage avec Windows retiré ; en administrateur, mesure des FPS retirée. Jamais plus de 40 s. */
async function menage() {
  const work = (async () => {
    const store = storeMod.create(app.getPath('userData')); backend = backendWin.create({ store, shell }); engine = createEngine(backend); await backend.init();
    if (!store.fresh && engine.boostState()) await engine.boost(false).catch(() => {});
    app.setLoginItemSettings({ openAtLogin: false, args: ['--hidden'] });
    if (backend.isAdmin()) await backend.ps('fpsTaskRemove', { name: FPS_TASK.name }).catch(() => {});
  })();
  try { await Promise.race([work, sleep(40000)]); } catch (e) {}
  app.exit(0);
}

const HIDE_MS = (!app.isPackaged && +process.env.ZL_HIDE_MS) || 5 * 60000; // ZL_HIDE_MS : essais seulement
let hideTimer = null, inflight = 0; // inflight : demandes de l'interface en cours (nettoyage, analyse…)
/* Mémoire de la fenêtre : réouverture instantanée depuis l'icône (quelques Ko, aucun travail en arrière-plan). */
const uiCache = {};
let keepBoost = false;
/* Mesure des FPS sans mode administrateur (activée par défaut) : tâche planifiée installée une seule fois en mode admin. */
const FPS_TASK = (() => {
  const u = String(require('os').userInfo().username || 'user').replace(/[^\w.-]/g, '_'), dir = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'ZeroLag Hub FPS');
  const name = 'ZeroLag Hub - mesure des FPS (' + u + ')';
  return { name, stop: name + ' - fin', simple: name + ' - simple', dir, out: path.join(dir, 'live-' + u + '.csv') };
})();
let fpsTaskOk = false, fpsTaskOld = false;
async function fpsTaskCheck() {
  // Version actuelle exigée, sinon réinstallée au prochain lancement en admin : arrière-plan (S4U, aucune fenêtre), sortie par redirection
  // (--output_stdout : fichier lisible pendant l'écriture ; --output_file le verrouillait) et tâche d'arrêt « - fin »
  try { const r = await backendWin.run('schtasks.exe', ['/query', '/tn', FPS_TASK.name, '/xml']), x = String((r && r.out) || '').replace(/\u0000/g, '');
    const r2 = await backendWin.run('schtasks.exe', ['/query', '/tn', FPS_TASK.stop]);
    fpsTaskOk = !!(r && r.code === 0) && !!(r2 && r2.code === 0) && /<LogonType>\s*S4U\s*<\/LogonType>/i.test(x) && /--output_stdout/.test(x) && require('fs').existsSync(path.join(FPS_TASK.dir, 'PresentMon.exe'));
    fpsTaskOld = fpsTaskOk && !(/<Priority>2<\/Priority>/.test(x) && /--track_frame_type/.test(x)); } catch (e) { fpsTaskOk = false; } // ancienne tâche : priorité basse (plus de mesure quand le processeur est chargé), sans mode d'affichage ni images générées
  return fpsTaskOk;
}
async function fpsTaskInstall() {
  const src = require('./fps').exePath(); if (!src || !backend.isAdmin()) return { ok: false, msg: src ? 'mode administrateur requis' : 'PresentMon absent' };
  const r = (await backend.ps('fpsTaskInstall', { src, out: FPS_TASK.out, name: FPS_TASK.name }).catch(e => ({ ok: false, msg: e.message }))) || { ok: false };
  await fpsTaskCheck();
  try { engine.note('fpsTask', 'Mesure des FPS sans mode administrateur : autorisée (tâche planifiée « ' + FPS_TASK.name + ' »)', r.ok ? 'exécuté' : 'échec : ' + (r.msg || '')); } catch (e) {}
  return r;
}
async function fpsTaskRemove() {
  if (!backend.isAdmin()) return { ok: false, msg: 'mode administrateur requis' };
  const r = (await backend.ps('fpsTaskRemove', { name: FPS_TASK.name }).catch(e => ({ ok: false, msg: e.message }))) || { ok: false };
  await fpsTaskCheck();
  try { engine.note('fpsTask', 'Mesure des FPS sans mode administrateur : retirée', r.ok ? 'exécuté' : 'échec : ' + (r.msg || '')); } catch (e) {}
  return r;
}
function fpsStartFor(exe) {
  const F = require('./fps');
  if (backend.isAdmin()) { const h = F.start(exe, { admin: true }); return h ? { h } : { why: F.exePath() ? 'start' : 'missing' }; }
  if (fpsTaskOk) { const h = F.startTask(exe, { run: backendWin.run, name: FPS_TASK.name, stop: FPS_TASK.stop, simple: fpsTaskOld ? '' : FPS_TASK.simple, out: FPS_TASK.out }); return h ? { h } : { why: 'start' }; }
  return { why: 'admin' };
}
/* Vérification automatique des mises à jour, jamais pendant un jeu. Appelée toutes les 10 min : simple comparaison de dates,
 * la requête ne part que si le délai est passé (updater.js : 1 h fenêtre visible, 6 h en arrière-plan). */
const winSeen = () => !!win && !win.isDestroyed() && win.isVisible() && !win.isMinimized();
function updAuto(open) {
  if (!updater || !engine || engine.settings().updCheck === false || (watcher && (watcher.current() || watcher.playing()))) return;
  updater.check(true, winSeen() ? (open ? 'open' : 'front') : 'back').catch(() => {});
}
/* Nouvelle version trouvée en arrière-plan : une seule petite notification par version, et l'icône près de l'horloge le rappelle. */
function updFound(st) {
  if (win && !win.isDestroyed()) win.webContents.send('zl:upd', Object.assign(updater ? updater.state() : {}, st));
  if (st.status !== 'available' && st.status !== 'ready') return;
  if (st.status === 'available' && backend && backend.store.get('updSeen') !== st.version) { backend.store.set('updSeen', st.version); if (!winSeen()) notify('Version ' + st.version + ' disponible', 'Ouvrez ZeroLag Hub pour la télécharger, quand vous voulez.'); }
  buildTray();
}
let updater = null, drivers = null, uninst = null, sessionRec = null, overlay = null, awake = null, win = null, engine = null, backend = null, tray = null, watcher = null, quitting = false, opened = 0;

/* Fenêtre : 1240 × 860 au premier lancement (réduite si l'écran est plus petit), puis taille et place laissées par l'utilisateur.
 * Écran débranché ou résolution changée : ramenée dans la zone visible. */
function winBox() {
  const { screen } = require('electron'), m = backend && backend.store.get('winBox'), d = m && [m.x, m.y, m.width, m.height].every(Number.isFinite) ? screen.getDisplayMatching(m) : screen.getPrimaryDisplay(), a = d.workArea;
  const width = Math.min(m && m.width >= 1000 ? m.width : 1240, a.width), height = Math.min(m && m.height >= 600 ? m.height : 860, a.height);
  const min = { minWidth: Math.min(1000, a.width), minHeight: Math.min(600, a.height) }; // petit écran agrandi par Windows : jamais plus grande que l'écran
  if (!m || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return { width, height, ...min };
  return { width, height, ...min, x: Math.max(a.x, Math.min(m.x, a.x + a.width - width)), y: Math.max(a.y, Math.min(m.y, a.y + a.height - height)) };
}
/* Taille de l'interface selon la fenêtre. Sous 1000 × 600 (petit écran agrandi à 150 % ou plus par Windows) : réduite d'autant, rien ne se chevauche.
   Au-delà d'un écran 1080p : agrandie par pas de 5 %, jusqu'à 25 % en 1440p et 75 % en 4K, au lieu d'un petit contenu au milieu du vide. */
function zoomFor(cw, ch) { const small = Math.min(1, cw / 1000, ch / 600); return small < 1 ? Math.max(.5, small) : Math.max(1, Math.min(1.75, Math.round(Math.min(cw / 2048, ch / 1114) * 20) / 20)); }
function fitZoom(w) { const [cw, ch] = w.getContentSize(); if (w.isMinimized() || cw < 300) return; const z = zoomFor(cw, ch); if (Math.abs(w.webContents.getZoomFactor() - z) > .004) w.webContents.setZoomFactor(z); }
function keepBox(w) { // enregistré une fois le déplacement fini ; plein écran : la taille d'avant est gardée
  let t = null; const put = () => { if (w.isDestroyed() || !backend) return; const o = backend.store.get('winBox') || {}; backend.store.set('winBox', Object.assign({}, w.getNormalBounds(), { max: w.isMinimized() ? !!o.max : w.isMaximized() })); }, later = () => { clearTimeout(t); t = setTimeout(put, 600); };
  for (const e of ['resize', 'move', 'maximize', 'unmaximize']) w.on(e, later);
  w.on('close', () => { clearTimeout(t); put(); });
}
function createWindow() {
  const box = winBox();
  win = new BrowserWindow({
    ...box,
    frame: false, backgroundColor: '#06080c', show: false, title: 'ZeroLag Hub',
    icon: ICON,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, devTools: !app.isPackaged
    }
  });
  Menu.setApplicationMenu(null);
  // Réouverture depuis la zone de notification : sans l'animation d'intro.
  // Réouverture : sans intro si les données sont gardées (affichage immédiat) ; sinon écran de chargement dès le départ
  // (avant : l'app vide s'affichait, puis le logo de chargement, puis l'app).
  // Relance en administrateur : rien n'est encore en mémoire, l'intro est la toute première image (avant : l'Accueil vide se voyait, puis l'intro arrivait par-dessus)
  const q = opened && uiCache.states ? { nointro: '1' } : opened || ELEVATED ? { reload: '1' } : undefined;
  opened++;
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'), q ? { query: q } : undefined);
  if (box.x !== undefined) win.setBounds({ x: box.x, y: box.y, width: box.width, height: box.height }); // écrans à échelles différentes (100 % / 150 %) : taille recalculée pour le bon écran
  keepBox(win);
  const w = win; for (const e of ['resize', 'show']) w.on(e, () => { if (!w.isDestroyed()) fitZoom(w); }); w.webContents.on('dom-ready', () => fitZoom(w));
  win.once('ready-to-show', () => { const m = backend && backend.store.get('winBox'); if (m && m.max) win.maximize(); win.show(); });
  // Aucune navigation ni fenêtre externe depuis l'interface.
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.on('maximize', () => win.webContents.send('zl:win', 'max'));
  win.on('unmaximize', () => win.webContents.send('zl:win', 'restore'));
  /* Économie en arrière-plan : fermer = cacher la fenêtre (réouverture instantanée, sans rechargement) ;
     après 5 min cachée, elle est détruite (le moteur d'affichage libère sa mémoire) et seul le processus principal reste. */
  win.on('close', e => {
    if (quitting || !engine || !engine.settings().tray) return;
    e.preventDefault();
    win.hide(); freeLater(win);
  });
  // Réaffichée (icône près de l'horloge) ou rouverte depuis la barre des tâches : l'interface relit ce qui a pu changer dehors
  for (const ev of ['show', 'restore']) win.on(ev, () => { clearTimeout(hideTimer); clearTimeout(restTimer); loginItem(); win.webContents.send('zl:win', 'show'); });
  // Réduite ou cachée depuis 10 s : les mesures en continu s'arrêtent (Accueil, Moniteur)
  for (const ev of ['minimize', 'hide']) win.on(ev, () => { clearTimeout(restTimer); restTimer = setTimeout(() => { gpuLiveStop(); try { engine.monStop(); } catch (e) {} }, 10000); });
  // Affichage planté : page rechargée une fois (jamais une fenêtre vide), sinon fenêtre fermée jusqu'à la prochaine ouverture
  win.webContents.on('render-process-gone', (e, d) => {
    if (quitting || (d && d.reason === 'clean-exit') || !win || win.isDestroyed()) return;
    const seen = win.isVisible(), again = Date.now() - crashAt > 60000; crashAt = Date.now(); crashing = true; win.destroy(); crashing = false; win = null;
    if (seen && again) createWindow(); else if (seen) notify('Affichage arrêté', 'Rouvrez ZeroLag Hub depuis son icône près de l’horloge.', 'warn');
  });
  win.on('show', () => setTimeout(() => updAuto(true), 3000)); win.on('restore', () => setTimeout(() => updAuto(true), 3000)); // réouverture : vérification si la dernière date de plus de 10 min
  // Zone de notification désactivée : fermer la fenêtre quitte vraiment, même si le compteur FPS ou une notification est encore affiché
  win.on('closed', () => { win = null; if (!crashing && !quitting && engine && !engine.settings().tray) quit(); });
}
let crashAt = 0, crashing = false, restTimer = null;
/* Fenêtre cachée depuis 5 min : mémoire rendue. Repoussé si une demande est en cours : son résultat ne doit pas être perdu. */
function freeLater(w) { clearTimeout(hideTimer); hideTimer = setTimeout(() => { if (!w || w.isDestroyed() || w.isVisible()) return; if (inflight || (uninst && uninst.busy())) return freeLater(w); w.destroy(); }, HIDE_MS); }
/* « Lancer avec Windows » : écrit seulement si nécessaire. Coupé ou remis depuis le Gestionnaire des tâches ou la page Démarrage : ce choix est repris
 * (avant : l'entrée était réactivée à chaque changement de réglage et à chaque Boost). */
function loginItem(force) {
  if (!app.isPackaged || !engine) return;
  const args = ['--hidden'], want = !!engine.settings().autostart, g = app.getLoginItemSettings({ args });
  if (force || (want && !g.openAtLogin)) app.setLoginItemSettings({ openAtLogin: want, args });
  else if (g.openAtLogin && want !== !!g.executableWillLaunchAtLogin) engine.settings({ autostart: !want });
}
function showWindow() {
  clearTimeout(hideTimer);
  if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } else createWindow();
}
let quitP = null, again = null; // again : app rouverte pendant sa fermeture
const quit = () => quitP || (quitP = doQuit().finally(() => { quitP = null; }));
async function doQuit() {
  // Installation de pilotes en cours : fermer l'app l'interromprait (le pilote en cours resterait à refaire).
  if (drivers && drivers.busy()) {
    const r = dialog.showMessageBoxSync(win && !win.isDestroyed() ? win : null, { type: 'warning', buttons: ['Attendre', 'Quitter quand même'], defaultId: 0, cancelId: 0, title: 'ZeroLag Hub', message: 'Installation de pilotes en cours', detail: 'Windows Update installe des pilotes demandés depuis ZeroLag. Attendez la fin (quelques minutes) pour ne pas l’interrompre.' });
    if (r === 0) { showWindow(); return; }
    drivers.stop();
  }
  quitting = true; if (win && !win.isDestroyed()) win.hide(); if (tray) { tray.destroy(); tray = null; } // tout disparaît tout de suite, le Boost est rendu derrière
  gpuLiveStop(); if (uninst) uninst.stop(); if (watcher) watcher.stop(); try { engine.monStop(); } catch (e) {} if (overlay) overlay.stop(); if (sessionRec) sessionRec.stop(); require('./fps').stopAll(); // rapport de la partie en cours enregistré
  // Quitter pendant un Boost : tout est rétabli avant de fermer (alimentation, services, priorité, applications).
  // Relance en administrateur pendant une partie : le Boost reste en place, la nouvelle instance le reprend.
  try { if (engine && engine.boostState() && !keepBoost) await Promise.race([engine.boost(false), sleep(8000)]); } catch (e) {}
  if (again) { app.relaunch({ args: (app.isPackaged ? [] : process.argv.slice(1, 2)).concat(again) }); again = null; } // fermée puis rouverte aussitôt : la nouvelle ouverture n'est pas perdue
  app.quit();
}
const cpuTimes = () => require('os').cpus().reduce((a, c) => { const x = c.times; a.idle += x.idle; a.all += x.user + x.nice + x.sys + x.idle + x.irq; return a; }, { idle: 0, all: 0 });
let quickPrev = cpuTimes(), quickAt = 0;
/* Carte graphique pour l'Accueil : un PowerShell continu (priorité basse) tant que l'Accueil la demande, arrêté 20 s après la dernière demande. */
const gpuLive = { s: null, last: null, idle: null };
function gpuLiveStop() { clearTimeout(gpuLive.idle); const x = gpuLive.s; gpuLive.s = null; if (x) x.stop(); }
function gpuLiveTouch() {
  if (!gpuLive.s && backendWin.psStream) {
    const me = gpuLive.s = backendWin.psStream('gpuQuickLoop', { pp: process.pid }, r => { gpuLive.last = r; }, () => { if (gpuLive.s === me) gpuLive.s = null; }, { low: true });
  }
  clearTimeout(gpuLive.idle); gpuLive.idle = setTimeout(gpuLiveStop, 20000);
  return gpuLive.last;
}
const NOTES = require('./notes');
const notes = NOTES.create({ open: NOTES.opener({ BrowserWindow, screen: () => require('electron').screen }), fallback: n => new Notification({ title: n.title, body: (n.acts && n.acts.plain) || n.body, icon: ICON, silent: true }).show() });
function notify(title, body, kind, acts) { if (!quitting) notes.notify(title, body, kind, acts); }
/* Jeu reconnu pendant un Boost et absent de la liste : proposé une fois le jeu fermé, avec la réponse dans la notification. */
function seenNote(g) {
  notify('Nouveau jeu reconnu', g.name + ' n’est pas dans votre liste. L’ajouter ?', '', { ok: 'Ajouter', no: 'Ignorer', plain: g.name + ' n’est pas dans votre liste. Ajoutez-le depuis l’Accueil.', on: async k => {
    if (k === 'no') { engine.seenIgnore(g.exe); return refreshUi(); } if (k !== 'ok') return;
    const r = await engine.seenAdd(g.exe).catch(e => ({ ok: false, msg: e.message })); if (!r.ok) { notify('Ajout impossible', r.msg, 'warn'); return refreshUi(); }
    notify('Jeu ajouté', g.name + ' est maintenant dans votre liste.');
    await engine.games().catch(() => {}); gamesChanged(); if (win) win.webContents.send('zl:refresh', 'games'); // liste relue : le Boost automatique le connaît tout de suite
  } });
}
const exeKey = x => String(x || '').split('\\').pop().toLowerCase(), playedKey = () => { const c = watcher && (watcher.current() || watcher.playing()); return c ? c.key : ''; };
const bilan = require('./bilan').create({ notify, wanted: () => engine.settings().boostNotify !== false,
  counter: k => { k = k || playedKey(); return !!k && (engine.boostConfig() || {}).ov === true && !(engine.settings().noOv || []).includes(k) && !(overlay && overlay.state().userHidden); }, // le compteur FPS affiche déjà « BOOST » dans ce jeu
  testing: k => { const T = engine.boostTest(); return !!T && T.step !== 'done' && T.key === k; },
  reporting: () => { const T = engine.boostTest(); return (engine.boostConfig() || {}).report === true || (!!T && T.step === 'on'); } });
const boostNote = (name, r, exe) => bilan.start(name, r, exeKey(exe)), boostEnd = name => bilan.stop(name);
/* Test du Boost : partie repérée (r absent) ou terminée. Renvoie true si la partie comptait pour le test. */
function testStep(r, o) {
  if (!r) { notify('Test du Boost : ' + o.game, (o.boost ? 'Partie avec le Boost' : 'Partie sans Boost') + ' en cours de mesure. Jouez au moins 10 minutes.'); return false; }
  const x = engine.boostTestAdd(r, o.boost, o.key); if (!x) return false;
  if (o.keep && r.verdicts[0].id !== 'short') engine.addSession(r);
  const R = x.s === 'done' ? require('../shared/trend').result(x.T.off, x.T.on) : null, t = 'Test du Boost : ' + x.T.name;
  if (x.s === 'short') bilan.end(t, 'Partie trop courte pour être fiable. Refaites-la, au moins 10 minutes.', 'warn');
  else if (x.s === 'nofps') bilan.end(t, 'Les images par seconde n’ont pas pu être mesurées. Ouvrez ZeroLag en administrateur, puis refaites cette partie.', 'warn');
  else if (x.s === 'next') bilan.end(t, 'Partie sans Boost mesurée. Rejouez dans les mêmes conditions : ZeroLag active le Boost pour vous.');
  else bilan.end(t, (R.id === 'gain' ? '+' + R.pct + ' % ' + (R.main === 'low' ? 'd’images dans les pires moments.' : 'd’images en moyenne.') : R.t + '.') + ' Résultat dans Jeux › Rapports de partie.');
  if (!quitting) { applySettings(); refreshUi(); } return true; // ZeroLag se ferme : la partie est gardée, rien n'est relancé
}
function refreshUi() { if (win) win.webContents.send('zl:refresh'); buildTray(); }

async function toggleBoost() {
  const on = !engine.boostState();
  const r = await engine.boost(on);
  if (on) boostNote(null, r); else boostEnd('');
  applySettings(); refreshUi();
}
async function quickClean() {
  let freed = 0, hold = '';
  const CAT = require('../shared/catalog');
  const sel = (engine.settings().cleanSel || CAT.CLEAN_DEF).filter(id => { const a = CAT.ACTIONS.find(x => x.id === id) || {}; return a.scan && !a.repairOnly && (backend.isAdmin() || !a.admin); }); // shaders : dépannage seulement
  // Nettoyage rapide (sans confirmation) : les nettoyages cochés ; navigateurs = cache seulement
  for (const id of sel) { try { const r = await engine.action(id, 'run'); freed += (r && r.freed) || 0; if (r && r.hold) hold = r.msg; } catch (e) {} }
  const mo = Math.round(freed / 1048576);
  notify('Nettoyage rapide', (!sel.length ? 'Aucun nettoyage coché : choisissez-les dans Entretien › Nettoyage.' : mo < 1 ? 'Rien à nettoyer, votre PC est déjà propre.' : (mo >= 1024 ? (freed / 1073741824).toFixed(1).replace('.', ',') + ' Go' : mo + ' Mo') + ' libérés.') + (hold ? ' Windows Update ignoré. ' + hold : ''));
  refreshUi();
}
/* Jeux Xbox (Microsoft Store) : lancés par Windows avec leur identifiant d'application (sinon le jeu refuse de démarrer). */
async function openGame(exe) {
  const fs = require('fs'), find = f => (backend.store.get('gamesCache') || []).find(f), id = x => x.store + '|' + (x.orig || x.name);
  let g = find(x => x.exe && x.exe.toLowerCase() === String(exe).toLowerCase());
  if (g && !g.app && g.store !== 'Ajouté' && !fs.existsSync(exe)) { const was = id(g); await engine.games().catch(() => {}); g = find(x => id(x) === was) || g; exe = g.exe; watcher.refreshGames(); } // déplacé par une mise à jour (Roblox à chaque fois) : retrouvé avant de lancer
  if (g && g.app && /^[\w.-]+_[a-z0-9]+![\w.-]+$/i.test(g.app)) return new Promise(res => require('child_process').execFile('explorer.exe', ['shell:AppsFolder\\' + g.app], () => res('')));
  // Riot (client + numéro du jeu, par un raccourci : seul moyen de garder les droits normaux), Minecraft et Roblox : lancés par leur lanceur
  if (g && g.run && fs.existsSync(g.run)) {
    if (!g.arg) return backend.openApp(g.run);
    const lnk = path.join(app.getPath('userData'), 'jeu-riot.lnk');
    if (RIOT_ARG.test(g.arg) && /\\RiotClientServices\.exe$/i.test(g.run) && require('electron').shell.writeShortcutLink(lnk, 'create', { target: g.run, args: g.arg, cwd: path.dirname(g.run) })) return backend.openApp(lnk);
  }
  if (/\\javaw?\.exe$/i.test(exe)) return 'Ce jeu Java se lance depuis son propre lanceur (Minecraft, Prism, CurseForge…).';
  // Steam, Epic, Ubisoft : lancés par leur magasin, comme leur raccourci du bureau (connexion au compte, options de lancement) ; à défaut, le programme directement
  if (g && g.uri && LAUNCH_URI.test(g.uri) && require('fs').existsSync(exe) && app.getApplicationNameForProtocol(g.uri) && !(await backend.openApp(g.uri))) return '';
  return backend.openApp(exe);
}
const RIOT_ARG = /^--launch-product=[a-z_]{2,40} --launch-patchline=(live|pbe)$/;
const LAUNCH_URI = /^(steam:\/\/rungameid\/\d{1,20}|com\.epicgames\.launcher:\/\/apps\/[\w.%-]{3,300}\?action=launch&silent=true|uplay:\/\/launch\/\d{1,10}\/0)$/;
/* « Jouer » : Boost puis jeu. Jeu impossible à lancer : le Boost mis pour lui est retiré. */
async function startGame(exe, name) {
  const r = await engine.boost(true, exe); if (!r.already) engine.markGame(exe);
  const err = await openGame(exe);
  if (err) { if (!r.already) await engine.boost(false); } else { boostNote(name, r, exe); }
  applySettings(); return err;
}
function gamesChanged() { if (watcher) watcher.refreshGames(); buildTray(); }
async function playGame(g) { const err = await startGame(g.exe, g.name); if (err) notify(g.name + ' : lancement impossible', err, 'warn'); refreshUi(); }

/* Clic droit sur l'icône de la zone de notification. */
async function buildTray() {
  const set = engine.settings();
  if (!set.tray || quitting) { if (tray) { tray.destroy(); tray = null; } return; }
  if (!tray) {
    tray = new Tray(nativeImage.createFromPath(TRAY));
    tray.on('click', showWindow);
  }
  const up = updater ? updater.state() : {}, upv = up.status === 'available' || up.status === 'ready' ? up.version : '';
  tray.setToolTip('ZeroLag Hub' + (upv ? ' · version ' + upv + (up.status === 'ready' ? ' prête' : ' disponible') : ''));
  const boosting = !!engine.boostState();
  const games = (engine.cachedGames && engine.cachedGames()) || [];
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Ouvrir ZeroLag Hub', click: showWindow },
    ...(upv ? [{ label: 'Mettre à jour (version ' + upv + ')', click: showWindow }] : []),
    { type: 'separator' },
    { label: boosting ? 'Arrêter le Boost' : 'Activer le Boost', click: toggleBoost },
    { label: 'Jouer avec Boost', enabled: games.length > 0, submenu: games.slice(0, 15).map(g => ({ label: g.name, click: () => playGame(g) })) },
    { label: 'Boost automatique au lancement d’un jeu', type: 'checkbox', checked: !!set.autoBoost, click: m => { engine.settings({ autoBoost: m.checked }); applySettings(); refreshUi(); } },
    { type: 'separator' },
    { label: 'Nettoyage rapide', click: quickClean },
    { label: 'Vider le cache DNS', click: async () => { const r = await engine.action('flushDns').catch(() => null); notify(r && r.ok ? 'Cache DNS vidé' : 'Cache DNS non vidé', r && r.ok ? '' : 'Relancez ZeroLag Hub en administrateur.', r && r.ok ? '' : 'warn'); } },
    { type: 'separator' },
    { label: 'Lancer avec Windows', type: 'checkbox', checked: !!set.autostart, click: m => { engine.settings({ autostart: m.checked }); loginItem(true); applySettings(); refreshUi(); } },
    { label: 'Quitter', click: quit }
  ]));
}
/* Clic droit sur l'icône de la barre des tâches (liste de raccourcis Windows). */
function jumpList() {
  if (!app.isPackaged) return;
  const t = (args, title, description) => ({ program: process.execPath, arguments: args, iconPath: process.execPath, iconIndex: 0, title, description });
  app.setUserTasks([
    t('--boost', 'Activer / arrêter le Boost', 'Configuration jeu en un clic'),
    t('--clean', 'Nettoyage rapide', 'Fichiers temporaires et caches'),
    t('--show', 'Ouvrir ZeroLag Hub', '')
  ]);
}
function applySettings() {
  const set = engine.settings();
  loginItem();
  const bc = engine.boostConfig() || {};
  const T = engine.boostTest(), test = !!T && T.step !== 'done';
  if (set.autoBoost || engine.boostState() || bc.ov === true || bc.report === true || test) watcher.start(); else watcher.stop(); // surveillance seulement si utile (Boost auto, Boost en cours, compteur FPS, rapport ou test du Boost)
  keepAwake(); buildTray();
}
/* Seulement un jeu de la liste en cours pendant un Boost : un Boost oublié ne garde pas l'écran allumé toute la nuit. */
function keepAwake() { if (awake) awake.set(!!(engine.boostState() && watcher && watcher.playing() && engine.boostConfig().awake !== false)); }
function handleArgs(argv) {
  if (argv.includes('--boost')) return toggleBoost();
  if (argv.includes('--clean')) return quickClean();
  if (!argv.includes('--hidden')) showWindow();
}

/* App rouverte (raccourci, menu Démarrer) : pendant le démarrage, la demande attend que tout soit prêt ; pendant la fermeture, l'app repart juste après. */
let ready = false; const waiting = [];
app.on('second-instance', (e, argv) => {
  const a = (argv || []).filter(x => ['--boost', '--clean', '--show', '--hidden'].includes(x));
  if (quitting) { if (!a.includes('--hidden')) again = a; return; }
  if (ready) return handleArgs(a);
  if (a.length) waiting.push(a); else if (engine) showWindow();
});

app.whenReady().then(async () => {
  if (MENAGE) return menage();
  for (let i = 0; !gotLock && i < 40; i++) { await sleep(250); gotLock = app.requestSingleInstanceLock(); }
  if (!gotLock) { app.quit(); return; }
  const store = storeMod.create(app.getPath('userData'));
  backend = backendWin.create({ store, shell });
  if (store.fresh) store.set('settings', { autoBoost: true }); // toute première ouverture : Boost automatique activé ; une installation existante garde son choix
  engine = createEngine(backend);
  let okReady; const readyP = new Promise(r => { okReady = r; }); // fenêtre affichée tout de suite ; ses demandes attendent la fin de la préparation (droits, Boost à rendre)
  drivers = require('./drivers').create({ backend, engine, log: engine.note });
  uninst = require('./uninstall').create({ b: backend, log: engine.note, store, shell, games: () => (engine.cachedGames() || []).map(g => g.exe), desktop: app.getPath('desktop'), backups: path.join(app.getPath('userData'), 'backups') });
  backend.gpuLink = require('./gputemp').link;
  backend.wuBusy = () => drivers.busy(); backend.onBattery = () => require('electron').powerMonitor.isOnBatteryPower(); // le Boost ne met pas Windows Update en pause pendant une installation de pilotes
  let retireP = Promise.resolve(); // fonctions retirées : valeur d’origine rétablie si une ancienne version les avait appliquées

  /* Méthodes autorisées depuis l'interface (liste fermée). */
  /* Mémoire de la fenêtre : réouverture instantanée depuis l'icône (quelques Ko, aucun travail en arrière-plan). */
  let rebarP = null; // Resizable BAR : lu une fois par ouverture de l'app
  // Presse-papiers (Electron 45 : une liste d'éléments par type) ; un échec remonte jusqu'à l'interface, qui le dit
  const toClip = async o => { const { clipboard, ClipboardItem } = require('electron'), b = {}; for (const t in o) b[t] = new Blob([o[t]], { type: t }); await clipboard.write([new ClipboardItem(b)]); return true; };
  const API = {
    bootCache: () => (uiCache.states ? uiCache : null),
    info: () => ({ version: app.getVersion(), admin: backend.isAdmin(), platform: process.platform, mock: false }),
    snapshot: force => engine.snapshot(force),
    restoreOriginal: () => engine.restoreOriginal(),
    windowsDefaults: () => engine.windowsDefaults(),
    original: () => (uiCache.original = engine.original()),
    states: async ids => { const r = await engine.states(ids); if (!ids) uiCache.states = r; return r; },
    retired: async seen => { await retireP; return engine.retired(seen); }, rebar: () => (rebarP = rebarP || require('./gputemp').bar1()),
    mine: () => engine.mine(), // réglages changés par ZeroLag (sauvegarde présente)
    svcList: () => engine.svcList(),
    svcHw: () => engine.svcHw(),
    health: () => engine.health(), netInfo: () => engine.netInfo(),
    // Seule connexion en ligne de l'app, à la demande (cœur de l'app ; l'interface reste sans accès extérieur).
    uninstallApp: id => engine.uninstallApp(id),
    unList: () => uninst.list(), unSizes: l => uninst.sizes(!!l), unStart: id => uninst.start(id), unState: f => uninst.state(!!f), unStop: () => { uninst.stop(); return true; }, unLeft: () => uninst.leftovers(), unClean: l => uninst.clean(l), unKeep: () => uninst.keep(), unPend: () => uninst.pend(), unPending: () => uninst.pending(), unRestore: f => uninst.restore(f),
    idxState: () => engine.idxState(), volumes: () => engine.volumes(), volAction: (l, k, v) => engine.volAction(l, k, v), volCare: () => engine.volCare(), rpLast: () => backend.ps('rpLast'), consoles: () => backend.consoles(), fpsDiag: () => require('./fps').diag(),
    apply: (changes, label) => engine.apply(changes, label),
    drift: () => engine.drift(), driftKeep: ids => engine.driftKeep(ids), // réglages posés par ZeroLag et changés ensuite en dehors de l'app
    action: (id, phase, params) => engine.action(id, phase, params),
    startupList: () => engine.startupList(),
    startupSet: (item, on) => engine.startupSet(item, on),
    detectApps: () => engine.detectApps(),
    closeApp: id => engine.closeApp(id),
    games: async () => { const g = await engine.games(); watcher.refreshGames(); buildTray(); engine.settings({ gamesScanVer: app.getVersion(), gamesScanAt: Date.now() }); return g; },
    removeGame: async exe => { const r = await engine.removeGame(exe); gamesChanged(); return r; }, hiddenGames: () => engine.hiddenGames(),
    unhideGame: exe => { const r = engine.unhideGame(exe); gamesChanged(); return r; }, renameGame: (exe, name) => { const r = engine.renameGame(exe, name); gamesChanged(); return r; },
    gamesSeen: () => engine.gamesSeen(), seenIgnore: exe => engine.seenIgnore(exe), seenAdd: async exe => { const r = await engine.seenAdd(exe); gamesChanged(); return r; }, // jeu reconnu pendant un Boost, absent de la liste
    gamesKnown: () => engine.cachedGames(),
    exeStates: exe => engine.exeStates(exe),
    sessions: () => engine.sessions(), trend: () => engine.trend(),
    // Test du Boost : une partie sans, une partie avec (run : le jeu testé est en cours de mesure)
    boostTest: () => { const T = engine.boostTest(), lv = T && T.step !== 'done' && sessionRec ? sessionRec.live() : null; return T ? Object.assign(T, { run: !!(lv && lv.key === T.key && lv.boost === (T.step === 'on')) }) : null; },
    boostTestStart: exe => { const T = engine.boostTestStart(exe); applySettings(); return T; },
    boostTestStop: () => { engine.boostTestStop(); applySettings(); return true; },
    async boostTestPlay() {
      const T = engine.boostTest(); if (!T || T.step === 'done') return { ok: false, msg: 'Aucun test en cours.' };
      let err; if (T.step === 'on') err = await startGame(T.exe, T.name); else { if (engine.boostState()) await engine.boost(false); applySettings(); err = await openGame(T.exe); refreshUi(); }
      return { ok: !err, msg: err };
    },
    boost: async on => { const r = await engine.boost(on); applySettings(); return r; },
    monitor: since => (win && !win.isDestroyed() && win.isVisible() && !win.isMinimized() ? engine.monitor(+since || 0) : null), // fenêtre cachée ou réduite : aucune mesure (arrêt seul après 1 min)
    copyText: (t, h) => { const s = x => String(x || '').slice(0, 12000); return toClip(h ? { 'text/plain': s(t), 'text/html': s(h) } : { 'text/plain': s(t) }); }, // « Copier ma configuration »
    copyImage: d => { // rapport ou test du Boost en image : dessinée dans la page, copiée telle quelle, jamais envoyée
      if (typeof d !== 'string' || d.length > 12e6 || !/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(d)) return false;
      const im = nativeImage.createFromDataURL(d); if (im.isEmpty()) return false; return toClip({ 'image/png': im.toPNG() });
    },
    /* Mini-moniteur de l'Accueil : processeur et mémoire lus par Node (aucun PowerShell), carte graphique seulement si demandé. */
    async quickStats(withGpu) {
      const os = require('os');
      let t = cpuTimes();
      let prev = quickPrev; quickPrev = t;
      if (Date.now() - quickAt > 4000) { await sleep(300); prev = t; t = cpuTimes(); quickPrev = t; } // après une pause (fenêtre cachée, autre page) : charge du moment, pas la moyenne de toute la pause
      quickAt = Date.now();
      const cpu = prev && t.all > prev.all ? Math.round(100 * (1 - (t.idle - prev.idle) / (t.all - prev.all))) : null;
      const r = { cpu, ramTotal: os.totalmem(), ramUsed: os.totalmem() - os.freemem() };
      // Carte graphique : jamais de mesure supplémentaire pendant une partie (le rapport la mesure déjà, toutes les 15 s, valeur reprise)
      // ni fenêtre cachée ou réduite (l'arrière-plan n'est pas mis en pause par Electron) : dernière mesure connue, sans attente.
      const lv = sessionRec && sessionRec.live ? sessionRec.live() : null, seen = win && !win.isDestroyed() && win.isVisible() && !win.isMinimized();
      if (lv || !seen) { gpuLiveStop(); if (lv && typeof lv.gpu === 'number') r.gpu = lv.gpu; else if (gpuLive.last) r.gpu = gpuLive.last.gpu; if (gpuLive.last) r.vram = gpuLive.last.vram; }
      else if (withGpu) { try { const g = gpuLiveTouch(); if (g) { r.gpu = g.gpu; r.vram = g.vram; } } catch (e) {} }
      return r;
    },
    killProc: name => engine.killProc(name),
    boostConfig: cfg => { const r = engine.boostConfig(cfg); if (cfg) applySettings(); return r; }, gameCfg: (exe, cfg) => engine.gameCfg(exe, cfg), gameCfgs: () => engine.gameCfgs(),
    boostState: () => engine.boostState(),
    history: () => engine.history(),
    settings: p => { const r = engine.settings(p); if (p) { if ('autostart' in p) loginItem(true); applySettings(); } return r; },
    sysinfo: async () => { // écrans allumés, avec leur nom : Windows ne relie pas ses propres listes entre elles
      const r = await engine.sysinfo(); if (r) try { const { screen } = require('electron'); r.displays = screen.getAllDisplays().map(d => { const b = process.platform === 'win32' ? screen.dipToScreenRect(null, d.bounds) : d.bounds; return { name: d.label || '', w: b.width, h: b.height, hz: d.displayFrequency }; }); } catch (e) {}
      return (uiCache.sys = r);
    },
    closeCandidates: () => engine.closeCandidates(),
    openProcs: () => engine.openProcs(), ovApps: () => engine.ovApps(), addGameProc: exe => engine.addGameProc(exe),
    setClose: (id, on, meta) => engine.setClose(id, on, meta),
    async addCloseApp() {
      const r = await dialog.showOpenDialog(win, { title: 'Application à fermer pendant le Boost', filters: [{ name: 'Programmes', extensions: ['exe'] }], properties: ['openFile'] });
      if (r.canceled || !r.filePaths[0]) return { ok: false };
      return engine.addCloseExe(r.filePaths[0]);
    },
    async addGame() {
      const r = await dialog.showOpenDialog(win, { title: 'Ajouter un jeu', filters: [{ name: 'Programmes', extensions: ['exe'] }], properties: ['openFile'] });
      if (r.canceled || !r.filePaths[0]) return { ok: false };
      return engine.addGame(r.filePaths[0]);
    },
    async launch(exe, withBoost) {
      const g = (engine.cachedGames() || []).find(x => x.exe === exe);
      const err = withBoost ? await startGame(exe, g ? g.name : String(exe).split('\\').pop().replace(/\.exe$/i, '')) : await openGame(exe);
      return { ok: !err, msg: err };
    },
    async icon(exe) { if (/\\javaw?\.exe$/i.test(exe)) return null; try { return (await app.getFileIcon(exe, { size: 'large' })).toDataURL(); } catch (e) { return null; } },
    fpsTask: async () => ({ ok: await fpsTaskCheck(), old: fpsTaskOld, on: engine.settings().fpsTask !== false, admin: backend.isAdmin() }),
    async fpsTaskSet(on) {
      engine.settings({ fpsTask: !!on });
      if (!backend.isAdmin()) return { ok: false, need: 'admin' };
      return on ? fpsTaskInstall() : fpsTaskRemove();
    },
    async relaunchAdmin(playExe, extra) {
      // Version portable : process.execPath pointe vers un dossier temporaire supprimé à la fermeture → vrai .exe.
      const exe = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
      const args = (app.isPackaged ? '' : '"' + app.getAppPath() + '" ') + '--elevated' + (engine.boostState() ? ' --keep-boost' : '') +
        // Jeu à lancer juste après la relance (clic sur « Jouer ») : seulement un jeu de la liste, chemin encodé (pas d'espaces ni guillemets)
        (playExe && (engine.cachedGames() || []).some(g => g.exe === playExe) ? ' --play=' + encodeURIComponent(playExe) : '') + (extra === 'fpstask-off' ? ' --fpstask-off' : '');
      app.releaseSingleInstanceLock(); // sinon la nouvelle instance (admin) se ferme aussitôt
      const r = await backendWin.ps('relaunchAdmin', { exe, args });
      if (r && r.ok) { keepBoost = !!engine.boostState(); if (win && !win.isDestroyed()) win.hide(); setTimeout(quit, 50); } // la fenêtre disparaît dès l'accord UAC
      else gotLock = app.requestSingleInstanceLock(); // UAC refusé : on garde la main
      return r;
    },
    openBackups: () => shell.openPath(path.join(app.getPath('userData'), 'backups')),
    // Mises à jour : lecture de la dernière release publique du dépôt, téléchargement et installation seulement sur demande
    drvScan: () => drivers.scan(), drvSearch: () => drivers.search(), drvInstall: (ids, eula) => drivers.install(ids, eula), drvState: () => drivers.state(), drvTool: async v => {
      // Application du fabricant si elle est installée (NVIDIA App, GeForce Experience, AMD Software…), sinon sa page officielle.
      const t = require('../shared/drivers').TOOLS[v]; if (!t) return false;
      const fs = require('fs'), env = n => process.env[n] || (n === 'ProgramFiles(x86)' ? 'C:\\Program Files (x86)' : 'C:\\Program Files');
      for (const a of t.apps || []) { const p = a.replace(/%([^%]+)%/g, (m, n) => env(n)); if (fs.existsSync(p) && !(await shell.openPath(p))) return 'app'; }
      shell.openExternal(t.url); return 'web';
    },
    drvReboot: () => { if (drivers.busy()) return false; backend.run('shutdown.exe', ['/r', '/t', '15', '/c', 'Redémarrage demandé dans ZeroLag Hub.']); return true; },
    drvRebootCancel: () => { backend.run('shutdown.exe', ['/a']); return true; },
    updState: () => updater.state(),
    updCheck: () => updater.check(false),
    updDownload: () => updater.download(),
    updPage: () => shell.openExternal(updater.state().page),
    browserClose: names => backend.browserClose ? backend.browserClose(Array.isArray(names) ? names.map(String) : []) : { ok: false, left: [] }, // fermeture normale, choisie par l'utilisateur
    openRepo: () => shell.openExternal('https://github.com/gijoedu83-jpg/ZEROLAG-HUB'), // adresse fixe : rien n'est transmis
    updInstall: async () => { if (drivers && drivers.busy()) return 'drivers'; if (updater.state().status !== 'ready') return false; quitting = true; if (watcher) watcher.stop(); if (overlay) overlay.stop(); if (sessionRec) sessionRec.stop(); require('./fps').stopAll();
      try { if (engine.boostState()) await Promise.race([engine.boost(false), sleep(8000)]); } catch (e) {} // Boost rétabli avant l'installation
      gpuLiveStop(); engine.monStop();
      if (updater.install()) return true;
      quitting = false; overlay.start(); sessionRec.start(); applySettings(); return false; } // installation impossible : l'app reprend normalement
  };
  ipcMain.handle('zl', async (e, method, ...args) => {
    if (e.senderFrame && !/^file:/.test(e.senderFrame.url)) throw new Error('Origine refusée');
    if (!Object.prototype.hasOwnProperty.call(API, method)) throw new Error('Méthode inconnue');
    if (!(method === 'bootCache' || (method === 'settings' && !args[0]))) await readyP;
    inflight++; try { return await API[method](...args); } finally { inflight--; }
  });
  ipcMain.on('zl:win', (e, cmd) => {
    if (!win) return;
    if (cmd === 'min') win.minimize();
    else if (cmd === 'max') win.isMaximized() ? win.unmaximize() : win.maximize();
    else if (cmd === 'close') win.close();
  });
  if (!HIDDEN || !engine.settings().tray) createWindow();
  await backend.init();
  retireP = engine.retireOld().catch(() => {});
  // Boost resté actif après un plantage ou un arrêt du PC : on rétablit tout au démarrage.
  if (engine.boostState() && !process.argv.includes('--boost') && !process.argv.includes('--keep-boost')) {
    try { const r = await engine.boost(false); setTimeout(() => notify('Boost interrompu', 'ZeroLag Hub avait été fermé pendant un Boost : tout est rétabli.'), 1500); } catch (e) {}
  }
  // Mesure des FPS sans mode admin : vérifiée au démarrage ; installée d'office dès que ZeroLag tourne en admin (option activée par défaut)
  fpsTaskCheck().then(async ok => {
    if (!backend.isAdmin()) return;
    if (process.argv.includes('--fpstask-off')) { engine.settings({ fpsTask: false }); if (ok) await fpsTaskRemove(); refreshUi(); return; }
    if (ok && fpsTaskOld && engine.settings().fpsTask !== false) { await fpsTaskInstall(); refreshUi(); return; } // mise à niveau discrète
    if (!ok && engine.settings().fpsTask !== false) { const r = await fpsTaskInstall(); if (r.ok) notify('FPS sans mode administrateur', 'Autorisé une fois pour toutes : compteur et rapports liront les FPS sans relancer ZeroLag en administrateur.'); refreshUi(); }
  }).catch(() => {});
  // Relance en administrateur depuis « Jouer » : le jeu demandé est lancé avec le Boost dès que tout est prêt
  const playArg = process.argv.find(a => a.startsWith('--play='));
  if (playArg) setTimeout(() => { try { const exe = decodeURIComponent(playArg.slice(7)), g = (engine.cachedGames() || []).find(x => x.exe === exe); if (g) playGame(g); } catch (e) {} }, 2500);
  awake = require('./awake').create(require('electron').powerSaveBlocker);
  watcher = watcherMod.create({ engine, run: backendWin.run, notify, onTick: keepAwake, onBoost: boostNote, onEnd: boostEnd, onSeen: seenNote, onChange: () => { applySettings(); refreshUi(); } });
  // Rapport de partie : mesures légères pendant le Boost, verdict à la fin (rien n'est envoyé en ligne)
  sessionRec = require('./session').create({ engine, gpuTemp: require('./gputemp').create(), ps: backend.ps, stream: (n, p, d, e) => backend.psStream(n, p, d, e, { low: true }),
    gameName: () => { const c = watcher && (watcher.current() || watcher.playing()); return c ? c.name : ''; }, // seulement un jeu en cours
    gameExe: () => { const c = watcher && (watcher.current() || watcher.playing()); return c ? c.exe : ''; },
    gameAlt: () => { const c = watcher && (watcher.current() || watcher.playing()), g = c && (engine.cachedGames() || []).find(x => String(x.exe).split('\\').pop().toLowerCase() === c.key); return g ? [g.exe, g.real].concat(g.alt || [], g.also || []).filter(Boolean) : []; },
    gameKey: () => { const c = watcher && (watcher.current() || watcher.playing()); return c ? c.key : ''; }, pcSig: () => require('./pcsig').read(backend.regGet, engine.winVer),
    pcInfo: () => { const { screen } = require('electron'); return { ramGb: Math.round(require('os').totalmem() / 1073741824), hz: Math.round(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).displayFrequency || 0) }; }, // écran où se trouve la souris au lancement du jeu
    fpsStart: fpsStartFor, onBattery: () => require('electron').powerMonitor.isOnBatteryPower(),
    onTest: testStep,
    onReport: r => { const d = engine.addSession(r), v = r.verdicts[0]; if (v) bilan.end('Rapport de partie' + (r.game ? ' : ' + r.game : ''), (d ? d.pct + (d.k === 'avg' ? ' % d’images en moins sur vos dernières parties' : ' % de moins dans les pires moments sur vos dernières parties') : v.t) + '. Détail dans Jeux › Rapports de partie.', d ? 'warn' : ''); refreshUi(); } });
  sessionRec.start();
  // Surcouche en jeu (choix séparé du rapport de partie) : fenêtre transparente sur l'écran du jeu, rien d'injecté
  overlay = require('./overlay').create({ metrics: () => app.getAppMetrics(), BrowserWindow, screen: require('electron').screen, globalShortcut: require('electron').globalShortcut, engine, session: sessionRec, notify,
    gameNow: () => { const c = watcher && (watcher.current() || watcher.playing()); return c && (engine.settings().noOv || []).includes(c.key || c.exe) ? null : c; }, // compteur FPS désactivé pour ce jeu
    fpsStart: fpsStartFor,
    gpuRead: () => backend.ps('gpuLite', undefined, { low: true }), gpuTemp: require('./gputemp').create(),
    // Ordre des fenêtres : liste d'Electron, taille d'image 0 = aucune capture ; fenêtres du jeu : numéro donné par PowerShell, une fois par partie
    front: require('./front').create({
      list: () => require('electron').desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 }, fetchWindowIcons: false }),
      handles: p => { const id = (/#(\d+)$/.exec(p) || [])[1]; return backend.ps('gameWin', id ? { id: +id } : { n: String(p).replace(/\.exe$/i, '') }); },
      mine: () => BrowserWindow.getAllWindows().filter(w => w !== win && !w.isDestroyed()).map(w => w.getMediaSourceId()),
      alone: () => require('electron').screen.getAllDisplays().length === 1 }) });
  overlay.start();
  updater = createUpdater({ app, onChange: updFound, store: backend.store });
  setTimeout(() => updater.tidy(), 90000); // après une mise à jour, l'installateur est encore ouvert quelques instants
  setTimeout(() => updAuto(true), 20000);
  setInterval(() => updAuto(), 10 * 60e3); // aussi après un jeu, une sortie de veille ou un retour d'Internet
  jumpList();
  applySettings();
  // Liste des jeux relue en fond après une mise à jour de ZeroLag (nouvelles règles de détection) ou si elle date de plus de 7 jours,
  // même si la fenêtre n'est jamais ouverte : un jeu doit être reconnu au lancement sans passer par l'app.
  setTimeout(async () => {
    try {
      const st = engine.settings(), ver = app.getVersion();
      if (st.gamesScanVer === ver && Date.now() - (st.gamesScanAt || 0) < 7 * 864e5) return;
      if (watcher && (watcher.current() || watcher.playing())) return; // pas pendant une partie
      await engine.games(); watcher.refreshGames(); buildTray();
      engine.settings({ gamesScanVer: ver, gamesScanAt: Date.now() });
    } catch (e) {}
  }, 30000);
  // Jeu installé pendant que ZeroLag tourne : reconnu sans rouvrir l'app (dates des dossiers de Steam, Epic et Xbox toutes les 2 min, jamais pendant une partie)
  const stores = require('./stores'); let gamesBusy = false;
  setInterval(async () => {
    try {
      const at = engine.settings().gamesScanAt || 0, now = Date.now();
      if (gamesBusy || now - at < 5 * 60000 || engine.boostState() || (watcher && (watcher.current() || watcher.playing()))) return;
      if (!stores.changed(stores.dirs(engine.cachedGames(), process.env), at, now)) return;
      gamesBusy = true; engine.settings({ gamesScanAt: now }); await engine.games(); watcher.refreshGames(); buildTray();
      if (win && !win.isDestroyed()) win.webContents.send('zl:refresh', 'games');
    } catch (e) {} finally { gamesBusy = false; }
  }, 120000);
  const first = process.argv.slice(1);
  ready = true; okReady();
  if (first.includes('--boost') || first.includes('--clean')) handleArgs(first);
  waiting.splice(0).forEach(handleArgs);
  // Lancée avec Windows : la liste gardée suffit (un nouveau jeu est vu par la date des dossiers), le démarrage du PC n'est pas ralenti
  if (!HIDDEN || !engine.cachedGames().length) engine.games().then(() => { engine.settings({ gamesScanVer: app.getVersion(), gamesScanAt: Date.now() }); watcher.refreshGames(); buildTray(); }).catch(() => {});
});

// Fenêtre fermée : l'application reste dans la zone de notification si l'option est active.
app.on('window-all-closed', () => { if (quitting || !engine || !engine.settings().tray) quit(); });
app.on('before-quit', () => { quitting = true; });
