const { app, BrowserWindow, ipcMain, shell } = require('electron');
const fs = require('fs');
const path = require('path');
let win;

app.whenReady().then(() => {
  win = new BrowserWindow({ width: 1280, height: 760, autoHideMenuBar: true, backgroundColor: '#0b0b1e',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), autoplayPolicy: 'no-user-gesture-required' } });
  win.loadFile(path.join(__dirname, '..', 'index.html'));
  // Links open in the normal browser, never inside the game window.
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
});
app.on('window-all-closed', () => app.quit());

// Shows the real Newgrounds page in a locked-down window and captures the MP3 the player downloads.
ipcMain.handle('get-song', (event, id) => new Promise((resolve, reject) => {
  if (event.sender !== win.webContents || !Number.isInteger(id) || id <= 0) return reject(new Error('Bad request'));
  const ng = new BrowserWindow({ parent: win, width: 1000, height: 750, autoHideMenuBar: true,
    webPreferences: { partition: 'persist:newgrounds', sandbox: true } });
  let done = false;
  const onDownload = (_e, item, contents) => {
    if (contents !== ng.webContents) return;
    if (!item.getMimeType().startsWith('audio/') && !item.getFilename().toLowerCase().endsWith('.mp3')) return item.cancel();
    const file = path.join(app.getPath('temp'), `gd-song-${id}.mp3`);
    item.setSavePath(file);
    item.once('done', (_ev, state) => {
      if (state !== 'completed') return;
      done = true; resolve(fs.readFileSync(file)); fs.rmSync(file, { force: true }); ng.close();
    });
  };
  ng.webContents.session.on('will-download', onDownload);
  const session = ng.webContents.session;
  ng.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ng.on('closed', () => { session.removeListener('will-download', onDownload); if (!done) reject(new Error('No song was downloaded')); });
  ng.loadURL(`https://www.newgrounds.com/audio/listen/${id}`);
}));
