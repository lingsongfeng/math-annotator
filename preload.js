const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  openFolder: () => ipcRenderer.invoke('select-folder'),
  onMenuOpenFolder: (callback) => {
    const subscription = (_event) => callback();
    ipcRenderer.on('menu-open-folder', subscription);
    return () => ipcRenderer.removeListener('menu-open-folder', subscription);
  },
  saveAnnotations: (filename, data) => ipcRenderer.invoke('save-annotations', filename, data)
}); 