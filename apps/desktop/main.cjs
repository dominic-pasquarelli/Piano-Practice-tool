// Electron shell: a thin window around the web app. No app logic lives here.
//   pnpm desktop           build the web app and open it from disk
//   pnpm desktop:dev       open the Vite dev server (run `pnpm dev` first)
//   pnpm desktop:package   build an installer for this computer's system into apps/desktop/release
// Releases are built and published by .github/workflows/release.yml; see docs/INSTALL.md.
const { app, BrowserWindow, session, shell } = require('electron');
const path = require('node:path');
const { startUpdates } = require('./updates.cjs');

const DEV = process.argv.includes('--dev');
const DEV_URL = 'http://localhost:5173';
// Permissions the app may use without a prompt. Everything else is refused.
const ALLOWED = new Set(['midi', 'midiSysex']);
// The web build: next to the app in an installed copy (electron-builder's extraResources), in the repo otherwise.
const WEB_INDEX = app.isPackaged
  ? path.join(process.resourcesPath, 'web', 'index.html')
  : path.join(__dirname, '..', 'web', 'dist', 'index.html');

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#12151a',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),   // the window and taskbar icon on Linux and Windows
    // The preload gives the page its version and updates (window.desktop); nothing else of Electron reaches it.
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.cjs') },
  });
  // Links never navigate the app window; they open in the system browser.
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  if (DEV) win.loadURL(DEV_URL);
  else win.loadFile(WEB_INDEX);
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => callback(ALLOWED.has(permission)));
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => ALLOWED.has(permission));
  createWindow();
  startUpdates((state) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.send('update:state', state)));
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
