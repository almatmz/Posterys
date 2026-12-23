const { app, BrowserWindow, protocol, net, dialog } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'posterys',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
]);

const devUrl = process.env.POSTERYS_DEV_URL;
if (devUrl && devUrl !== 'http://127.0.0.1:5173') throw new Error('Unexpected development origin');
const appUrl = devUrl || 'posterys://app/index.html';
const trustedOrigin = new URL(appUrl).host;
function isTrusted(value) {
  try {
    const url = new URL(value);
    return url.host === trustedOrigin && url.protocol === (devUrl ? 'http:' : 'posterys:');
  } catch {
    return false;
  }
}

async function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 820,
    minHeight: 640,
    backgroundColor: '#f5f7f5',
    title: 'Posterys',
    show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  const ses = win.webContents.session;
  let cameraAllowed = false;
  ses.setPermissionCheckHandler(
    (_contents, permission, origin, details) =>
      permission === 'media' && details.mediaType === 'video' && cameraAllowed && isTrusted(origin),
  );
  ses.setPermissionRequestHandler(async (contents, permission, callback, details) => {
    if (win.isDestroyed() || contents.isDestroyed()) {
      callback(false);
      return;
    }
    const videoOnly = details.mediaTypes?.length === 1 && details.mediaTypes[0] === 'video';
    if (
      permission !== 'media' ||
      !videoOnly ||
      contents !== win.webContents ||
      !isTrusted(details.requestingUrl)
    ) {
      callback(false);
      return;
    }
    if (!cameraAllowed) {
      try {
        const choice = await dialog.showMessageBox(win, {
          type: 'question',
          buttons: ['Allow camera', 'Cancel'],
          defaultId: 1,
          cancelId: 1,
          title: 'Camera access',
          message: 'Allow Posterys to use your camera?',
          detail: 'Frames are processed on this device. Microphone access is not requested.',
        });
        cameraAllowed = choice.response === 0;
      } catch {
        callback(false);
        return;
      }
    }
    callback(cameraAllowed && !win.isDestroyed() && !contents.isDestroyed());
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    if (!isTrusted(url)) event.preventDefault();
  });
  if (process.env.POSTERYS_SMOKE_TEST !== '1') win.once('ready-to-show', () => win.show());
  await win.loadURL(appUrl);
}

app
  .whenReady()
  .then(async () => {
    if (!devUrl) {
      const dist = path.resolve(__dirname, '../dist');
      protocol.handle('posterys', (request) => {
        const url = new URL(request.url);
        if (url.host !== 'app') return new Response('Not found', { status: 404 });
        const target = path.resolve(dist, '.' + decodeURIComponent(url.pathname));
        if (!target.startsWith(dist + path.sep)) return new Response('Forbidden', { status: 403 });
        return net.fetch(pathToFileURL(target).toString());
      });
    }
    await createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) void createWindow();
    });
  })
  .catch((error) => {
    console.error(error);
    app.quit();
  });
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
