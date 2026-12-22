/* Pont minimal entre l'interface et le processus principal (aucun accès Node dans la page). */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('zlBridge', {
  call: (method, ...args) => ipcRenderer.invoke('zl', method, ...args),
  win: cmd => ipcRenderer.send('zl:win', cmd),
  onWin: fn => ipcRenderer.on('zl:win', (e, s) => fn(s)),
  onRefresh: fn => ipcRenderer.on('zl:refresh', (e, what) => fn(what)),
  onUpd: fn => ipcRenderer.on('zl:upd', (e, s) => fn(s))
});
