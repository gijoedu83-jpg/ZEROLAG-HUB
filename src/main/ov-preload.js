/* Surcouche en jeu : reçoit seulement les chiffres à afficher (aucun accès Node dans la page). */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('zlOv', { onData: fn => ipcRenderer.on('ov:data', (e, d) => fn(d)) });
