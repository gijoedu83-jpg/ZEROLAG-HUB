/* Bouton de version : étapes du module de mise à jour, avec un faux electron-updater.
 * Fichier à part (lancé par run.js) : l'horloge et le chemin du programme y sont simulés. */
'use strict';
const fs = require('fs'), path = require('path'); let good = 0, bad = 0;
const ok = (c, m) => { if (c) good++; else { bad++; console.log('  ÉCHEC : ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ' ' + JSON.stringify(a));
(async () => {
  const os = require('os'), Mod = require('module'), EE = require('events'), load0 = Mod._load, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zlu-')), exe0 = process.execPath, now0 = Date.now; let t = now0(), mode = 'none', calls = 0;
  const au = new EE(); au.checkForUpdates = async () => { calls++; au.emit('checking-for-update'); await 0; if (mode === 'off') { au.emit('error', new Error('net::ERR_INTERNET_DISCONNECTED')); throw new Error('x'); } if (mode === 'mute') throw new Error('x'); au.emit(mode === 'new' ? 'update-available' : 'update-not-available', { version: '9.0.0' }); };
  au.downloadUpdate = async () => { au.emit('download-progress', { percent: 41.6 }); if (mode === 'cut') { au.emit('error', new Error('cut')); throw new Error('cut'); } au.emit('update-downloaded', { version: '9.0.0' }); }; let inst = 0; au.quitAndInstall = () => { inst++; };
  fs.writeFileSync(path.join(dir, 'Uninstall ZeroLag Hub.exe'), ''); process.execPath = path.join(dir, 'ZeroLag Hub.exe'); Date.now = () => t; Mod._load = function (n) { return n === 'electron-updater' ? { autoUpdater: au } : load0.apply(this, arguments); };
  let disk = {}; const store = { get: k => disk[k], set: (k, v) => { disk[k] = v; } };
  const seen = [], mk = () => { delete require.cache[require.resolve('../src/main/updater')]; au.removeAllListeners(); return require('../src/main/updater').createUpdater({ app: { isPackaged: true, getPath: () => dir }, store, onChange: s => seen.push(s.status) }); };
  try {
    let u = mk(); ok((await u.check(true, 'open')).status === 'latest' && !seen.includes('checking'), 'vérification automatique : le bouton ne clignote pas'); await u.check(true, 'open'); eq(calls, 1, 'pas deux vérifications de suite');
    const go = async (min, kind) => { t += min * 60e3; const c = calls; await u.check(true, kind); return calls - c; };
    eq([await go(9, 'open'), await go(2, 'open'), await go(50, 'front'), await go(11, 'front'), await go(5 * 60, 'back'), await go(61, 'back')], [0, 1, 0, 1, 0, 1], 'délais : ouverture 10 min, fenêtre visible 1 h, arrière-plan 6 h');
    let n = 0; for (let i = 0; i < 6 * 24; i++) n += await go(10, 'back'); eq(n, 4, 'arrière-plan : 4 petites requêtes par jour');
    u = mk(); eq([await go(60, 'back'), await go(5 * 60 + 1, 'back')], [0, 1], 'PC rallumé : la date est gardée, ni oubli ni vérification à chaque démarrage'); disk.updAt = t + 9e9; u = mk(); eq(await go(0, 'back'), 1, 'horloge du PC reculée : jamais bloqué');
    seen.length = 0; await u.check(false); eq(seen.filter((x, i) => x !== seen[i - 1]), ['checking', 'latest'], 'vérification demandée : Recherche…, puis À jour');
    disk = {}; u = mk(); mode = 'off'; ok((await u.check(true, 'back')).status === 'idle' && !disk.updAt, 'automatique sans Internet : aucune alerte'); eq(await go(2, 'back'), 0, 'pas de nouvel essai avant 5 min'); mode = 'new'; eq(await go(8, 'back'), 1, 'réseau revenu : nouvel essai au passage suivant, pas 6 h après'); ok(u.state().status === 'available', 'version trouvée en arrière-plan'); eq(await go(7 * 60, 'back'), 0, 'déjà annoncée : plus de requête en arrière-plan');
    mode = 'off'; await go(2 * 60, 'front'); ok(u.state().status === 'available', 'version déjà annoncée : gardée sans Internet'); ok((await u.check(false)).status === 'error', 'demandée sans Internet : « Réessayer »');
    mode = 'mute'; ok((await u.check(false)).status === 'error', 'échec sans message : jamais bloqué sur « Recherche… »');
    mode = 'new'; await u.check(false); ok(u.install() === false && !inst, 'rien ne s’installe avant le téléchargement'); mode = 'cut'; await u.download(); await 0; ok(u.state().status === 'error', 'téléchargement coupé : « Réessayer »'); mode = 'new'; await u.check(false); seen.length = 0; await u.download(); await 0; eq([seen, u.state().status, u.state().version], [['downloading', 'ready'], 'ready', '9.0.0'], 'téléchargement puis « Installer »'); ok(u.install() === true && inst === 1, 'installation au clic seulement');
    fs.unlinkSync(path.join(dir, 'Uninstall ZeroLag Hub.exe')); u = mk(); const st = await u.check(false); ok(st.portable && st.status === 'available' && (await u.download()).status === 'available', 'version portable : prévenue, rien n’est téléchargé');
  } catch (e) { ok(false, 'mise à jour : ' + e.stack); } finally { Mod._load = load0; process.execPath = exe0; Date.now = now0; fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('mise à jour : ' + good + ' réussis' + (bad ? ', ' + bad + ' échec(s)' : '')); process.exit(bad ? 1 : 0);
})();
