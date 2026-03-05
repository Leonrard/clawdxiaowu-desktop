const { app, BrowserWindow, shell, Menu, Notification, Tray, nativeImage } = require('electron');
const path = require('path');

const isDev = process.env.NODE_ENV === 'development';

// Remove default menu
Menu.setApplicationMenu(null);

let mainWindow = null;
let tray = null;

// 创建一个简单的图标 (16x16 像素)
function createTrayIcon() {
  // 创建一个简单的机器人图标 (base64)
  const iconDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAABHNCSVQICAgIfAhkiAAAAAlwSFlzAAAAbwAAAG8B8aLcQwAAABl0RVh0U29mdHdhcmUAd3d3Lmlua3NjYXBlLm9yZ5vuPBoAAAEZSURBVDiNpZMxTsNAEEX/rNeOHEEciIImDkBcgCOAOAIdHRfgCHABIj9B4gA0VBQgJCRaO4Tl2eVlx0kcS7K1M+/9Z2Z3NYZh+AXAOYA+AN9lWNZ1vQsgD0AeAKIoiq7LsgQA1HV9H0BOFEXx8zzvPgBcC4DzAJBl2TiA5wGAJQBAIISQUQCvcs6FEEJKKa8ByAJACIGU8k0Az58FQFIURQ+AVgA4juM4juM4/zmqmt8A4P0EoA/AHIA5AM8kSSqapllKKYui6AWA1HX9EEBOFEXxEATBO4CPBEEwBqAOAKZp2nVdDwCIIAjmAbwA8AHAJ0VRFACapmlVVf8AUBRF0QRAM8bYCoDXAMoAkCSJb9s2yrIMhmE4juM4/0kqANwHcAbAMwDkeZ6P53lekiT5eZ4XAMBLkqQsXdeXAAgASCnRdd0PAPAAgGmaVte1DQBEIYTUdb0EQJrn+T0A5J8B0DRNW5Zl7TmABQAPAMB13Q8AEEJY1/U9AN0kSXIAdM/z3N+i+wA8x3GeF/gFJGq5k2lX9aIAAAAASUVORK5CYII=';
  
  return nativeImage.createFromDataURL(iconDataUrl);
}

function createWindow() {
  mainWindow = new BrowserWindow({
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
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F12') {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:8080');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
  
  // 窗口关闭时最小化到托盘（而不是退出）
  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
  
  // Expose notification API to renderer
  mainWindow.webContents.on('ipc-message', (event, channel, ...args) => {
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

function createTray() {
  // 创建系统托盘图标
  const icon = createTrayIcon();
  tray = new Tray(icon);
  
  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示窗口',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      }
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        app.isQuitting = true;
        app.quit();
      }
    }
  ]);
  
  tray.setToolTip('AI工作台');
  tray.setContextMenu(contextMenu);
  
  // 点击托盘图标显示窗口
  tray.on('click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

app.whenReady().then(() => {
  createTray();
  createWindow();
});

app.on('window-all-closed', () => {
  // 不退出，保持后台运行
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  } else {
    mainWindow.show();
  }
});
