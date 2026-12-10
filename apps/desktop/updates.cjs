// Updates from the project's GitHub Releases (electron-builder's `publish` setting), for an installed copy only.
// Windows and Linux download a new version in the background and install it on restart. macOS needs a signed
// app to install updates, so an unsigned Mac copy only says a new version exists and links to its release page.
//
// The state goes to the window as 'update:state'; preload.cjs passes it on as window.desktop.
//   PPT_UPDATE_URL=http://localhost:…/   check a local folder instead of GitHub (testing an update by hand)
const { app, ipcMain, shell } = require('electron');

const RELEASES = 'https://github.com/dominic-pasquarelli/Piano-Practice-tool/releases';
const FIRST_CHECK_MS = 5_000;
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
// Installing needs a signed app on macOS (Squirrel.Mac checks the new copy's signature).
const CAN_INSTALL = process.platform !== 'darwin';

/** Start checking for updates; `send` delivers each state to the window. Returns nothing: it runs for the app's life. */
function startUpdates(send) {
  let updater = null;
  let state = { state: 'idle', current: app.getVersion(), canInstall: CAN_INSTALL };
  const set = (next) => { state = { ...next, current: app.getVersion(), canInstall: CAN_INSTALL }; send(state); };

  ipcMain.handle('update:get', () => state);
  ipcMain.handle('update:check', () => check());
  ipcMain.handle('update:restart', () => { if (state.state === 'ready') updater?.quitAndInstall(true, true); });
  ipcMain.handle('update:open', () => shell.openExternal(state.version ? `${RELEASES}/tag/v${state.version}` : RELEASES));

  const local = process.env.PPT_UPDATE_URL;
  const testing = !!local && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(local);
  if (!app.isPackaged && !testing) { set({ state: 'off', reason: 'dev' }); return; }

  try {
    ({ autoUpdater: updater } = require('electron-updater'));
  } catch (e) {
    set({ state: 'error', message: `The updater did not load: ${e.message}` });
    return;
  }
  if (testing) updater.setFeedURL({ provider: 'generic', url: local });
  updater.autoDownload = CAN_INSTALL;
  updater.autoInstallOnAppQuit = CAN_INSTALL;
  updater.logger = console;

  updater.on('checking-for-update', () => set({ state: 'checking' }));
  updater.on('update-not-available', () => set({ state: 'none' }));
  updater.on('update-available', (info) => set({ state: CAN_INSTALL ? 'downloading' : 'available', version: info.version, percent: 0 }));
  updater.on('download-progress', (p) => { if (state.state === 'downloading') set({ ...state, percent: Math.round(p.percent) }); });
  updater.on('update-downloaded', (info) => set({ state: 'ready', version: info.version }));
  // A failed check (offline, GitHub unreachable) is not worth an alarm: it is shown in Settings and tried again later.
  updater.on('error', (e) => set({ state: 'error', message: String(e?.message ?? e).split('\n')[0] }));

  function check() {
    if (!updater || state.state === 'downloading' || state.state === 'ready') return state;
    return updater.checkForUpdates().then(() => state, () => state);
  }
  setTimeout(check, FIRST_CHECK_MS);
  setInterval(check, CHECK_EVERY_MS);
}

module.exports = { startUpdates };
