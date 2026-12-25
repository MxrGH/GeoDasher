const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { getSong: id => ipcRenderer.invoke('get-song', id) });
