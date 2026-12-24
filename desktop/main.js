const { app, BrowserWindow, Menu, Notification, Tray, dialog, globalShortcut, ipcMain, nativeImage, net, protocol, safeStorage, session, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { APP, isApp, isExternal, fileFor, isStoreKey, storeLimit, isSavable } = require('./rules');

// The app has its own screens (built from ../mobile). Only the data comes from the website's API.
const SITE = new URL(process.env.KAVACH_URL || require('./package.json').siteUrl).origin;
const SCREENS = app.isPackaged ? path.join(process.resourcesPath, 'app-screens') : path.join(__dirname, 'app');
const ICON = path.join(__dirname, 'icon.png');
const QUICK_KEY = 'Ctrl+Shift+K';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf',
  '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.svg': 'image/svg+xml',
};
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self' "
  // Live updates come straight from the always-on server.
  + `${SITE.replace(/^http/, 'ws')} wss://*.onrender.com; img-src 'self' data: blob: https: ${SITE}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
const FORWARDED = ['accept', 'content-type', 'authorization', 'x-client', 'x-gym-id', 'idempotency-key'];

let win;
let tray;
let quitting = false;

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

/** Passes an API call on to the website, with only the headers it needs. */
async function callApi(request, url) {
  const headers = {};
  for (const name of FORWARDED) if (request.headers.has(name)) headers[name] = request.headers.get(name);
  const body = ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer();
  return net.fetch(`${SITE}${url.pathname}${url.search}`, { method: request.method, headers, body, credentials: 'omit' });
}

async function serve(request) {
  const url = new URL(request.url);
  if (!isApp(request.url)) return new Response(null, { status: 404 });
  if (url.pathname.startsWith('/api/')) return callApi(request, url);

  const asset = path.extname(url.pathname);
  // Paths such as /partner/fees are screens inside index.html.
  const file = fileFor(SCREENS, asset ? url.pathname : '/index.html');
  try {
    return new Response(await fs.readFile(file), {
      headers: { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'content-security-policy': CSP, 'x-content-type-options': 'nosniff' },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

/** Sign-in, theme and tasks, encrypted for this Windows user. */
const store = {
  file: () => path.join(app.getPath('userData'), 'app-data.bin'),
  data: null,
  writing: Promise.resolve(),
  async load() {
    try {
      this.data = new Map(Object.entries(JSON.parse(safeStorage.decryptString(await fs.readFile(this.file())))));
    } catch {
      // First start, or the file belongs to another Windows user: begin empty.
      this.data = new Map();
    }
  },
  set(key, value) {
    if (value === null) this.data.delete(key);
    else this.data.set(key, value);
    const save = async () => {
      const temp = `${this.file()}.tmp`;
      await fs.writeFile(temp, safeStorage.encryptString(JSON.stringify(Object.fromEntries(this.data))));
      await fs.rename(temp, this.file());
    };
    this.writing = this.writing.then(save, save);
    return this.writing;
  },
};

function show(target) {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  if (target) win.webContents.send('open', target);
}

function openOutside(url) {
  if (isExternal(url)) shell.openExternal(url);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 380,
    minHeight: 560,
    backgroundColor: '#fdfaf6',
    title: 'Kavach Fitness',
    icon: ICON,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // Alerts must keep arriving while the window is hidden.
      backgroundThrottling: false,
    },
  });
  win.setMenuBarVisibility(false);

  // Started with Windows: stay near the clock until asked for.
  if (!process.argv.includes('--hidden')) win.once('ready-to-show', () => win.show());
  win.on('close', (event) => {
    if (quitting) return;
    event.preventDefault();
    win.hide();
    if (!store.data.has('vf.trayTip')) {
      store.set('vf.trayTip', '1').catch(() => {});
      new Notification({ title: 'Kavach Fitness is still running', body: 'Find it near the clock. Right-click the icon to quit.', icon: ICON }).show();
    }
  });
  win.on('closed', () => { win = undefined; });

  win.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (isApp(url)) return;
    event.preventDefault();
    openOutside(url);
  });
  win.webContents.on('dom-ready', () => win.webContents.insertCSS(
    '::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-thumb{background:rgba(128,128,128,.4);border-radius:5px;border:2px solid transparent;background-clip:content-box}',
  ));
  win.loadURL(`${APP}/`);
}

function buildTray() {
  tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
  tray.setToolTip('Kavach Fitness');
  tray.on('click', () => show());
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open', click: () => show() },
    { label: 'Quick check-in', accelerator: QUICK_KEY, click: () => show('quick') },
    { label: 'My tasks', click: () => show('/tasks') },
    { type: 'separator' },
    {
      label: 'Start with Windows',
      type: 'checkbox',
      enabled: app.isPackaged,
      checked: app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked, args: ['--hidden'] }),
    },
    { label: 'Get the latest version', click: () => shell.openExternal(`${SITE}/download`) },
    { label: `Version ${app.getVersion()}`, enabled: false },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]));
}

// Hidden, but its shortcuts work: copy and paste, zoom, reload, full screen.
const buildMenu = () => Menu.buildFromTemplate([
  { role: 'editMenu' },
  { label: 'View', submenu: [{ role: 'reload' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }] },
]);

function handleRequests() {
  const trusted = (event) => isApp(event.senderFrame?.url ?? '');
  ipcMain.handle('store:get', (event, key) => (trusted(event) && isStoreKey(key) ? store.data.get(key) ?? null : null));
  ipcMain.handle('store:set', async (event, key, value) => {
    if (trusted(event) && isStoreKey(key) && (value === null || (typeof value === 'string' && value.length <= storeLimit(key)))) await store.set(key, value);
  });
  ipcMain.on('notify', (event, note) => {
    if (!trusted(event)) return;
    const alert = new Notification({ title: String(note?.title ?? '').slice(0, 100), body: String(note?.body ?? '').slice(0, 300), icon: ICON });
    const target = typeof note?.path === 'string' && note.path.startsWith('/') ? note.path : undefined;
    alert.on('click', () => show(target));
    alert.show();
  });
  ipcMain.handle('save-file', async (event, name, bytes) => {
    if (!trusted(event) || !isSavable(name)) return false;
    const type = path.extname(name).slice(1);
    const { filePath } = await dialog.showSaveDialog(win, {
      defaultPath: path.join(app.getPath('documents'), name),
      filters: [{ name: type.toUpperCase(), extensions: [type] }],
    });
    if (!filePath) return false;
    await fs.writeFile(filePath, Buffer.from(bytes));
    // Opens in Excel or the PDF reader, where it can be printed.
    if (path.extname(filePath).toLowerCase() === `.${type}`) shell.openPath(filePath);
    return true;
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => show());
  app.on('before-quit', () => { quitting = true; });
  app.on('will-quit', () => globalShortcut.unregisterAll());

  app.whenReady().then(async () => {
    app.setAppUserModelId('in.kavachfitness.desktop');
    await store.load();
    session.defaultSession.setPermissionRequestHandler((_page, _permission, done) => done(false));
    protocol.handle('app', serve);
    handleRequests();
    Menu.setApplicationMenu(buildMenu());
    createWindow();
    buildTray();
    globalShortcut.register(QUICK_KEY, () => show('quick'));
  });
}
