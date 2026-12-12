const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('halim', {
  setIgnoreMouse: (ignore) => ipcRenderer.send('ignore-mouse', ignore),
  showMenu: () => ipcRenderer.send('show-menu'),
  rugAt: (x, y, held) => ipcRenderer.send('rug-at', x, y, held),
  moveReady: () => ipcRenderer.send('move-ready'),
  saveState: (s) => ipcRenderer.send('save-state', s),
  loadState: () => ipcRenderer.invoke('load-state'),
  reportState: (s) => ipcRenderer.send('report-state', s),
  loadOwn: () => ipcRenderer.invoke('own-load'),
  ownThumbs: (t) => ipcRenderer.send('own-thumbs', t),
  onCommand: (fn) => ipcRenderer.on('command', (_e, cmd, arg) => fn(cmd, arg)),
});
