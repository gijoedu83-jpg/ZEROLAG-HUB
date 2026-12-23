/* Mises à jour depuis les releases publiques du dépôt GitHub (electron-updater).
 * Simple lecture de la dernière release : aucune donnée envoyée, rien n'est téléchargé ni installé sans accord.
 * Version installée : téléchargement et installation. Version portable : vérification seulement, la page des versions s'ouvre pour le nouveau zip. */
'use strict';
const fs = require('fs'), path = require('path');
const REPO = 'https://github.com/gijoedu83-jpg/ZEROLAG-HUB/releases';

/* Vérification automatique : délai depuis la dernière réussie. À l'ouverture de la fenêtre 10 min, fenêtre visible 1 h,
 * en arrière-plan (réduite, près de l'horloge, lancée avec Windows) 6 h : une petite requête, rien d'autre ne tourne entre deux. */
const GAP = { open: 10 * 60e3, front: 3600e3, back: 6 * 3600e3 }, RETRY = 5 * 60e3;

function createUpdater({ app, onChange, store }) {
  // Date de la dernière vérification réussie gardée sur le disque : un PC rallumé chaque jour ne revérifie pas à chaque démarrage en arrière-plan, et n'oublie rien
  let au = null, state = { status: 'idle' }, last = Number(store && store.get('updAt')) || 0, tried = 0, latestT = null, silent = false, before = null;
  const set = s => { state = Object.assign({ at: Date.now() }, s); try { onChange(state); } catch (e) {} };
  // Installée par l'installateur = désinstalleur à côté de l'exe (le zip portable contient aussi app-update.yml, il n'en a pas)
  const installed = () => app.isPackaged && fs.existsSync(path.join(path.dirname(process.execPath), 'Uninstall ZeroLag Hub.exe'));
  function load() {
    if (au) return au;
    if (!app.isPackaged) return null;
    try { au = require('electron-updater').autoUpdater; } catch (e) { return null; }
    if (!installed()) { // version portable : on vérifie seulement (même source), le téléchargement se fait depuis la page des versions
      try { const f = path.join(app.getPath('userData'), 'app-update.yml'); fs.writeFileSync(f, 'provider: github\nowner: gijoedu83-jpg\nrepo: ZEROLAG-HUB\nupdaterCacheDirName: zerolag-hub-updater\n'); au.updateConfigPath = f; } catch (e) { return null; }
    }
    au.autoDownload = false; au.autoInstallOnAppQuit = false; au.allowPrerelease = true; au.logger = null;
    au.on('checking-for-update', () => { if (!silent) set({ status: 'checking' }); }); // vérification automatique : le bouton ne clignote pas toutes les heures
    const done = () => { last = Date.now(); if (store) store.set('updAt', last); };
    au.on('update-available', i => { done(); set({ status: 'available', version: i.version }); });
    // « Vérifié » ne vaut qu'au moment de la vérification : après 10 min le bouton revient à « Vérifier » (une version a pu sortir entre-temps)
    au.on('update-not-available', () => { done(); set({ status: 'latest' }); clearTimeout(latestT); latestT = setTimeout(() => { if (state.status === 'latest') set({ status: 'idle' }); }, 10 * 60e3); if (latestT.unref) latestT.unref(); });
    au.on('download-progress', p => set({ status: 'downloading', version: state.version, percent: Math.round(p.percent || 0) }));
    au.on('update-downloaded', i => set({ status: 'ready', version: i.version }));
    au.on('error', e => set(silent && state.status !== 'downloading' ? before || { status: 'idle' } : { // vérification automatique sans Internet : pas d'alerte, une version déjà annoncée le reste
      status: 'error', version: state.version, msg: /404|Not Found|No published/i.test(String(e && e.message)) ? 'Aucune version publiée trouvée.' : 'Serveur de mise à jour injoignable. Réessayez plus tard.' }));
    return au;
  }
  /* Installateur de la dernière mise à jour (plus de 100 Mo) : inutile une fois installé. « installer.exe », à côté, sert à ne télécharger que les différences la fois suivante : gardé. */
  function tidy() {
    if (!installed() || !process.env.LOCALAPPDATA || state.status === 'downloading' || state.status === 'ready') return false;
    try { fs.rmSync(path.join(process.env.LOCALAPPDATA, 'zerolag-hub-updater', 'pending'), { recursive: true, force: true }); return true; } catch (e) { return false; } // encore utilisé : prochaine ouverture
  }
  return {
    tidy,
    state: () => Object.assign({ portable: app.isPackaged && !installed(), dev: !app.isPackaged, page: REPO }, state),
    /* kind : open, front ou back (voir GAP). Échec (Wi-Fi pas encore prêt, PC qui sort de veille) : nouvel essai dès 5 min après. */
    due(kind) { const n = Date.now(), ago = n - last; return (ago < 0 || ago >= GAP[kind]) && (n < tried || n - tried >= RETRY); },
    async check(auto, kind) {
      if (auto && !this.due(kind || 'front')) return this.state(); // demandée par l'utilisateur : toujours
      if (auto && kind === 'back' && state.status === 'available') return this.state(); // déjà annoncée : inutile de redemander
      tried = Date.now(); silent = !!auto; before = state.status === 'available' ? state : null;
      const u = load(); if (!u) return this.state();
      if (state.status === 'downloading' || state.status === 'ready') return this.state();
      if (!auto) set({ status: 'checking' });
      try { await u.checkForUpdates(); } catch (e) {}
      if (state.status === 'checking') set({ status: 'error', msg: 'Recherche impossible. Réessayez plus tard.' }); // jamais bloqué sur « Recherche… »
      return this.state();
    },
    async download() { const u = load(); if (!u || !installed() || state.status !== 'available') return this.state(); silent = false; Promise.resolve(u.downloadUpdate()).catch(() => {}); return this.state(); },
    install() { const u = load(); if (!u || !installed() || state.status !== 'ready') return false; u.quitAndInstall(true, true); return true; }
  };
}
module.exports = { createUpdater, REPO };
