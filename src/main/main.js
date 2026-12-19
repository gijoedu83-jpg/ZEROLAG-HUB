/* ZeroLag Hub — processus principal Electron. */
'use strict';
const { app, BrowserWindow, ipcMain, shell, dialog, Menu } = require('electron');
const path = require('path');
const { createEngine } = require('../shared/engine');
const backendWin = require('./backend-win');
const storeMod = require('./store');

app.setAppUserModelId('com.zerolag.hub');
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

let win = null, engine = null, backend = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1240, height: 860, minWidth: 1040, minHeight: 700,
    frame: false, backgroundColor: '#06080c', show: false, title: 'ZeroLag Hub',
    icon: path.join(__dirname, '..', '..', 'build', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, devTools: !app.isPackaged
    }
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  // Aucune navigation ni fenêtre externe depuis l'interface.
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.on('maximize', () => win.webContents.send('zl:win', 'max'));
  win.on('unmaximize', () => win.webContents.send('zl:win', 'restore'));
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(async () => {
  const store = storeMod.create(app.getPath('userData'));
  backend = backendWin.create({ store, shell });
  await backend.init();
  engine = createEngine(backend);

  /* Méthodes autorisées depuis l'interface (liste fermée). */
  const API = {
    info: () => ({ version: app.getVersion(), admin: backend.isAdmin(), platform: process.platform, mock: false }),
    snapshot: force => engine.snapshot(force),
    restoreOriginal: () => engine.restoreOriginal(),
    windowsDefaults: () => engine.windowsDefaults(),
    original: () => engine.original(),
    states: ids => engine.states(ids),
    apply: changes => engine.apply(changes),
    action: (id, phase, params) => engine.action(id, phase, params),
    startupList: () => engine.startupList(),
    startupSet: (item, on) => engine.startupSet(item, on),
    detectApps: () => engine.detectApps(),
    closeApp: id => engine.closeApp(id),
    games: () => engine.games(),
    removeGame: exe => engine.removeGame(exe),
    exeStates: exe => engine.exeStates(exe),
    boost: on => engine.boost(on),
    boostConfig: cfg => engine.boostConfig(cfg),
    boostState: () => engine.boostState(),
    history: () => engine.history(),
    settings: p => engine.settings(p),
    sysinfo: () => engine.sysinfo(),
    async addGame() {
      const r = await dialog.showOpenDialog(win, { title: 'Ajouter un jeu', filters: [{ name: 'Programmes', extensions: ['exe'] }], properties: ['openFile'] });
      if (r.canceled || !r.filePaths[0]) return { ok: false };
      return engine.addGame(r.filePaths[0]);
    },
    async launch(exe, withBoost) {
      if (withBoost) await engine.boost(true);
      const err = await shell.openPath(exe);
      return { ok: !err, msg: err };
    },
    async icon(exe) { try { return (await app.getFileIcon(exe, { size: 'large' })).toDataURL(); } catch (e) { return null; } },
    async relaunchAdmin() {
      const args = app.isPackaged ? '' : '"' + app.getAppPath() + '"';
      const r = await backendWin.ps('relaunchAdmin', { exe: process.execPath, args });
      if (r && r.ok) setTimeout(() => app.quit(), 300);
      return r;
    },
    openBackups: () => shell.openPath(path.join(app.getPath('userData'), 'backups'))
  };
  ipcMain.handle('zl', async (e, method, ...args) => {
    if (e.senderFrame && !/^file:/.test(e.senderFrame.url)) throw new Error('Origine refusée');
    if (!Object.prototype.hasOwnProperty.call(API, method)) throw new Error('Méthode inconnue');
    return API[method](...args);
  });
  ipcMain.on('zl:win', (e, cmd) => {
    if (!win) return;
    if (cmd === 'min') win.minimize();
    else if (cmd === 'max') win.isMaximized() ? win.unmaximize() : win.maximize();
    else if (cmd === 'close') win.close();
  });
  createWindow();
});

app.on('window-all-closed', () => app.quit());
