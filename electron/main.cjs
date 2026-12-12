const { app, BrowserWindow, Menu, protocol, session, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const APP_SCHEME = 'app';
const APP_HOST = 'menyesha';
const APP_URL = `${APP_SCHEME}://${APP_HOST}/`;
const DIST_DIR = path.join(__dirname, '..', 'dist');
const INDEX_FILE = path.join(DIST_DIR, 'index.html');

// A standard, secure scheme gives the desktop app a stable origin, which keeps
// localStorage (AsyncStorage) and Supabase sessions across restarts.
protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
};

async function serveFile(filePath) {
  const data = await fs.readFile(filePath);
  const mimeType =
    MIME_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
  return new Response(data, {
    headers: {
      'Content-Type': mimeType,
      'Cache-Control': 'no-cache',
    },
  });
}

async function handleAppRequest(request) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url).pathname);
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  if (pathname === '/' || pathname === '') {
    pathname = '/index.html';
  }

  const candidate = path.normalize(path.join(DIST_DIR, pathname));
  const withinDist =
    candidate === DIST_DIR || candidate.startsWith(DIST_DIR + path.sep);
  if (withinDist) {
    try {
      const info = await fs.stat(candidate);
      if (info.isFile()) {
        return serveFile(candidate);
      }
    } catch {
      // Unknown paths are client-side routes; fall through to index.html.
    }
  }
  return serveFile(INDEX_FILE);
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: '#20396D',
    title: 'MENYESHA SYSTEM',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  window.once('ready-to-show', () => window.show());
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  void window.loadURL(APP_URL);
  return window;
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const existing = BrowserWindow.getAllWindows()[0];
    if (!existing) {
      createWindow();
      return;
    }
    if (existing.isMinimized()) {
      existing.restore();
    }
    existing.focus();
  });

  app.whenReady().then(() => {
    protocol.handle(APP_SCHEME, handleAppRequest);

    // The app uses the camera, the image picker and the browser geolocation API.
    session.defaultSession.setPermissionRequestHandler(
      (_webContents, permission, callback) => {
        callback(
          [
            'notifications',
            'media',
            'geolocation',
            'clipboard-sanitized-write',
            'fullscreen',
          ].includes(permission),
        );
      },
    );
    session.defaultSession.setPermissionCheckHandler((_webContents, permission) =>
      ['notifications', 'media', 'geolocation', 'clipboard-sanitized-write', 'fullscreen'].includes(
        permission,
      ),
    );

    Menu.setApplicationMenu(null);
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
