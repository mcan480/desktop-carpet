const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dc', {
  platform: process.platform,
  ready: () => ipcRenderer.send('panel-ready'),
  onState: (fn) => ipcRenderer.on('state', (_e, s) => fn(s)),
  activate: (key) => ipcRenderer.invoke('license-activate', key),
  recheck: () => ipcRenderer.invoke('license-recheck'),
  deactivate: () => ipcRenderer.invoke('license-deactivate'),
  forget: () => ipcRenderer.invoke('license-forget'),
  recover: (email) => ipcRenderer.invoke('license-recover', email),
  rug: (cmd, arg) => ipcRenderer.send('rug', cmd, arg),
  setting: (name, value) => ipcRenderer.send('setting', name, value),
  open: (which) => ipcRenderer.send('open-url', which),
  report: (r) => ipcRenderer.invoke('report', r),
  onOpenReport: (fn) => ipcRenderer.on('open-report', () => fn()),
  quit: () => ipcRenderer.send('quit'),
  installUpdate: () => ipcRenderer.send('install-update'),
  ownSet: (bytes) => ipcRenderer.invoke('own-set', bytes),
  ownClear: () => ipcRenderer.invoke('own-clear'),
  onOpenOwn: (fn) => ipcRenderer.on('open-own', () => fn()),
});
