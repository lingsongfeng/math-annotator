const { app, BrowserWindow, dialog, ipcMain, Menu, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    }
  });

  mainWindow.loadFile('index.html');

  buildAppMenu();
  registerGlobalShortcuts();
}

function registerGlobalShortcuts() {
  globalShortcut.register('F12', () => {
    if (mainWindow) {
      mainWindow.webContents.toggleDevTools();
    }
  });
}

function buildAppMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    }] : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Open Folder…',
          accelerator: 'CmdOrCtrl+O',
          click: () => {
            if (mainWindow) {
              mainWindow.webContents.send('menu-open-folder');
            }
          }
        },
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    }
  ];
  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

async function pickFolderAndListImages(browserWindow) {
  const result = await dialog.showOpenDialog(browserWindow, {
    title: '选择包含页码 JPG 的文件夹',
    properties: ['openDirectory']
  });

  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { images: [], folder: null };
  }

  const folder = result.filePaths[0];
  const pattern = /^(\d+)\.(jpe?g)$/i;

  const dirents = await fs.promises.readdir(folder, { withFileTypes: true });

  const matched = dirents
    .filter(d => d.isFile() && pattern.test(d.name))
    .map(d => {
      const match = d.name.match(pattern);
      const pageNum = parseInt(match[1], 10);
      const absolutePath = path.join(folder, d.name);
      const fileUrl = pathToFileURL(absolutePath).toString();
      return { pageNum, fileUrl, name: d.name };
    })
    .sort((a, b) => a.pageNum - b.pageNum);

  const images = matched.map(m => m.fileUrl);

  return { images, folder };
}

async function saveAnnotationsToFile(filename, data) {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: '保存标注文件',
    defaultPath: filename,
    filters: [
      { name: 'JSON Files', extensions: ['json'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (result.canceled || !result.filePath) {
    throw new Error('用户取消了保存');
  }

  await fs.promises.writeFile(result.filePath, data, 'utf8');
  return result.filePath;
}

ipcMain.handle('select-folder', async (event) => {
  const bw = BrowserWindow.fromWebContents(event.sender);
  return pickFolderAndListImages(bw);
});

ipcMain.handle('save-annotations', async (event, filename, data) => {
  return saveAnnotationsToFile(filename, data);
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
}); 