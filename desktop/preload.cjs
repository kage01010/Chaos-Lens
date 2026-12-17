const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld(
  'lensDesktop',
  Object.freeze({ directory: () => ipcRenderer.invoke('directory') }),
)
