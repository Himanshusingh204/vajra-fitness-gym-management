const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kavachDesktop', {
  get: (key) => ipcRenderer.invoke('store:get', key),
  set: (key, value) => ipcRenderer.invoke('store:set', key, value),
  notify: (note) => ipcRenderer.send('notify', note),
  saveFile: (name, bytes) => ipcRenderer.invoke('save-file', name, bytes),
  // Called with a path to open, from a notification, the tray or the shortcut. Returns a function that stops listening.
  onOpen: (listener) => {
    const handler = (_event, target) => listener(target);
    ipcRenderer.on('open', handler);
    return () => ipcRenderer.off('open', handler);
  },
});
