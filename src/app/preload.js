const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  start: (id, org) => ipcRenderer.send('start', { id, org }),
  open: (url) => ipcRenderer.send('open', url),
  getSettings: () => ipcRenderer.invoke('settings'),
  onTree: (cb) => ipcRenderer.on('tree', (_e, data) => cb(data)),
  onError: (cb) => ipcRenderer.on('error', (_e, msg) => cb(msg))
});
