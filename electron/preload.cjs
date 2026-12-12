const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('halim', {
  setIgnoreMouse: (ignore) => ipcRenderer.send('ignore-mouse', ignore),
  showMenu: () => ipcRenderer.send('show-menu'),
  rugAt: (x, y, held) => ipcRenderer.send('rug-at', x, y, held),
  handover: (s) => ipcRenderer.send('handover', s),
  saveState: (s) => ipcRenderer.send('save-state', s),
  loadState: () => ipcRenderer.invoke('load-state'),
  reportState: (s) => ipcRenderer.send('report-state', s),
  loadOwn: () => ipcRenderer.invoke('own-load'),
  ownThumbs: (t) => ipcRenderer.send('own-thumbs', t),
  onCommand: (fn) => ipcRenderer.on('command', (_e, cmd, arg) => fn(cmd, arg)),
});
// A MessagePort between the rug's window and a mirror (the rug on more than one screen): handed to the page, which
// can't receive it through the bridge.
ipcRenderer.on('mirror-port', (e) => window.postMessage('dc-mirror-port', '*', e.ports));
