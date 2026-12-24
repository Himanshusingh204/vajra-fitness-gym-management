const { app, BrowserWindow, Menu, dialog, session, shell } = require('electron');
const path = require('node:path');
const { SITE, isExternal, isInApp } = require('./links');

const OFFLINE = path.join(__dirname, 'offline.html');
let win;

function openOutside(url) {
  if (isExternal(url)) shell.openExternal(url);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 380,
    minHeight: 560,
    backgroundColor: '#fdfaf6',
    title: 'Kavach Fitness',
    icon: path.join(__dirname, 'icon.png'),
    show: false,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      // Chromium's PDF viewer, which the website's Print buttons need.
      plugins: true,
    },
  });

  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = undefined; });

  const page = win.webContents;
  page.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('blob:') || isInApp(url)) return { action: 'allow' };
    openOutside(url);
    return { action: 'deny' };
  });
  page.on('will-navigate', (event, url) => {
    if (isInApp(url)) return;
    event.preventDefault();
    openOutside(url);
  });
  page.on('did-fail-load', (_event, code, _text, _url, isMainFrame) => {
    // -3 is a navigation that was replaced by another one, not a failure.
    if (isMainFrame && code !== -3) win.loadFile(OFFLINE, { query: { site: SITE } });
  });

  win.loadURL(`${SITE}/login`);
}

function buildMenu() {
  const go = (label, accelerator, action) => ({ label, accelerator, click: () => win && action(win.webContents) });
  return Menu.buildFromTemplate([
    {
      label: 'File',
      submenu: [
        go('Home', 'Alt+Home', () => win.loadURL(SITE)),
        go('Print page…', 'CmdOrCtrl+P', (page) => page.print({}, () => {})),
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        go('Back', 'Alt+Left', (page) => page.navigationHistory.goBack()),
        go('Forward', 'Alt+Right', (page) => page.navigationHistory.goForward()),
        { role: 'reload' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        go('Help centre', undefined, () => win.loadURL(`${SITE}/help`)),
        go('Get the latest version', undefined, () => win.loadURL(`${SITE}/download`)),
        {
          label: 'About',
          click: () => dialog.showMessageBox(win, { title: 'Kavach Fitness', message: 'Kavach Fitness', detail: `Version ${app.getVersion()}` }),
        },
      ],
    },
  ]);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return createWindow();
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.whenReady().then(() => {
    app.setAppUserModelId('in.kavachfitness.desktop');
    const allowed = new Set(['geolocation', 'clipboard-sanitized-write', 'fullscreen']);
    session.defaultSession.setPermissionRequestHandler((page, permission, done) => done(allowed.has(permission) && isInApp(page.getURL())));
    Menu.setApplicationMenu(buildMenu());
    createWindow();
    app.on('activate', () => { if (!win) createWindow(); });
  });

  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
