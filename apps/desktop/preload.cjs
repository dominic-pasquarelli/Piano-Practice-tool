// The one bridge between the desktop shell and the web app: the app's version and its updates.
// Exposed as window.desktop; the web app works without it (in a browser it is simply missing).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  /** The update state now: { state, current, version?, percent?, message?, canInstall }. */
  getUpdate: () => ipcRenderer.invoke('update:get'),
  /** Call `listener` with each new update state. Returns a function that stops it. */
  onUpdate: (listener) => {
    const handler = (_e, state) => listener(state);
    ipcRenderer.on('update:state', handler);
    return () => ipcRenderer.removeListener('update:state', handler);
  },
  /** Look for an update now. */
  checkForUpdates: () => ipcRenderer.invoke('update:check'),
  /** Restart into a downloaded update. */
  restartToUpdate: () => ipcRenderer.invoke('update:restart'),
  /** Open the new version's release page (where a Mac copy downloads it). */
  openRelease: () => ipcRenderer.invoke('update:open'),
});
