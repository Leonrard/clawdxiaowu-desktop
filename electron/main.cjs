const { app, BrowserWindow, shell, Menu, Notification } = require('electron');
const path = require('path');

const isDev = process.env.NODE_ENV === 'development';

// Remove default menu
Menu.setApplicationMenu(null);

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs')
    },
    title: 'AI工作台'
  });

  // Enable F12 for devtools
  win.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F12') {
      win.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  if (isDev) {
    win.loadURL('http://localhost:8080');
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
  
  // Expose notification API to renderer
  win.webContents.on('ipc-message', (event, channel, ...args) => {
    if (channel === 'show-notification') {
      const [title, body] = args;
      if (Notification.isSupported()) {
        new Notification({
          title: title || 'AI工作台',
          body: body || '',
          silent: false
        }).show();
      }
    }
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
