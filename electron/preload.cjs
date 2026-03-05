const { contextBridge, ipcRenderer } = require('electron');

// Expose notification API to renderer
contextBridge.exposeInMainWorld('electronAPI', {
  showNotification: (title, body) => {
    ipcRenderer.send('show-notification', title, body);
  },
  platform: 'electron'
});
