/* Flipnapló – közös szervermag: adatbázis, API és statikus kiszolgálás.
   Két módban használjuk:
   - serve.mjs: a fájlok a lemezen vannak (fejlesztés, pendrive, Raspberry Pi)
   - desktop/main.js: a fájlok az exe-be csomagolva vannak (Windows asztali program) */
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, readdir, rename, copyFile, unlink } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { networkInterfaces } from 'node:os';

export const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

const DEFAULT_SETTINGS = { monthlyGoal: 150000, defaultShippingCost: 1590 };
const MAX_BACKUPS = 25;
const MAX_BODY = 32 * 1024 * 1024;
const MAX_ITEMS = 20000;

const TEXT_FIELDS = [
  'title', 'category', 'condition', 'status', 'purchaseDate', 'purchaseSource',
  'listedDate', 'listingUrl', 'saleDate', 'shippingMethod', 'tracking',
  'buyerName', 'buyerPhone', 'buyerEmail', 'zip', 'city', 'address', 'notes',
  'createdAt', 'updatedAt'
];

const NUM_FIELDS = [
  'purchasePrice', 'listedPrice', 'salePrice', 'feeHap', 'feeOther',
  'packagingCost', 'shippingCost', 'shippingCharged'
];

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function safeNumber(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-1000000000, Math.min(1000000000, Math.round(n)));
}

function cleanItem(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 80) : '';
  if (!id || !/^[A-Za-z0-9._:-]+$/.test(id)) return null;
  const item = { id: id };
  TEXT_FIELDS.forEach(function (field) {
    const limit = field === 'notes' ? 4000 : 500;
    const value = raw[field];
    if (typeof value === 'string') item[field] = value.slice(0, limit);
    else if (value === undefined || value === null) item[field] = '';
    else item[field] = String(value).slice(0, limit);
  });
  if (!item.title.trim()) item.title = 'Névtelen tétel';
  NUM_FIELDS.forEach(function (field) {
    item[field] = safeNumber(raw[field]);
  });
  if (!item.createdAt) item.createdAt = new Date().toISOString();
  if (!item.updatedAt) item.updatedAt = item.createdAt;
  return item;
}

function cleanSettings(raw, base) {
  const source = Object.assign({}, base || DEFAULT_SETTINGS, raw || {});
  return {
    monthlyGoal: safeNumber(source.monthlyGoal),
    defaultShippingCost: safeNumber(source.defaultShippingCost)
  };
}

export function lanUrls(port) {
  const urls = [];
  const nets = networkInterfaces();
  Object.keys(nets).forEach(function (name) {
    (nets[name] || []).forEach(function (net) {
      if (!net || net.family !== 'IPv4' || net.internal) return;
      const address = net.address;
      if (!address || address.indexOf('169.254.') === 0) return;
      urls.push('http://' + address + ':' + port);
    });
  });
  return urls;
}

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function sendJson(res, status, data) {
  const body = Buffer.from(JSON.stringify(data), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function readJson(req) {
  return new Promise(function (resolvePromise, rejectPromise) {
    let size = 0;
    const chunks = [];
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > MAX_BODY) {
        rejectPromise(httpError(413, 'Tul nagy keresés.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () {
      const text = Buffer.concat(chunks).toString('utf8').trim();
      if (!text) {
        resolvePromise({});
        return;
      }
      try {
        const parsed = JSON.parse(text);
        resolvePromise(parsed && typeof parsed === 'object' ? parsed : {});
      } catch (err) {
        rejectPromise(httpError(400, 'Ervenytelen JSON.'));
      }
    });
    req.on('error', rejectPromise);
  });
}

/* options:
   - dataDir:    ide kerül a flipnaplo.json és a backups mappa (kötelező)
   - root:       statikus fájlok mappája (lemezes mód)
   - embedded:   Map, ahol a kulcs az URL útvonal, az érték { body: Buffer|string, type: string }
   - host:       hallgató cím (alapból 0.0.0.0)
   - lanDefault: a hálózati elérés alapból be van-e kapcsolva (alapból igen)
   - log:        függvény a hibák kiírásához */
export function createFlipnaplo(options) {
  const dataDir = options.dataDir;
  const root = options.root || null;
  const embedded = options.embedded || null;
  const host = options.host || '0.0.0.0';
  const log = typeof options.log === 'function' ? options.log : function () {};
  const backupIntervalMs = Number.isFinite(Number(options.backupIntervalMs))
    ? Number(options.backupIntervalMs)
    : 60000;

  const DB_FILE = join(dataDir, 'flipnaplo.json');
  const BACKUP_DIR = join(dataDir, 'backups');
  const LAN_FILE = join(dataDir, 'lan.json');

  /* A hálózati elérés kapcsolója. Kikapcsolva csak a saját gépről érhető el a napló. */
  let lanOn = options.lanDefault !== false;

  let db = {
    rev: 0,
    savedAt: null,
    settings: Object.assign({}, DEFAULT_SETTINGS),
    items: []
  };
  let backupAt = 0;
  let writeChain = Promise.resolve();
  let actualPort = 0;
  let lastRequestAt = Date.now();

  function statePayload() {
    return {
      app: 'flipnaplo',
      version: 1,
      rev: db.rev,
      savedAt: db.savedAt,
      settings: db.settings,
      items: db.items
    };
  }

  async function pruneBackups() {
    let names = [];
    try {
      names = await readdir(BACKUP_DIR);
    } catch (err) {
      return;
    }
    const ours = names.filter(function (n) { return /^flipnaplo-.*\.json$/.test(n); }).sort();
    const extra = ours.length - MAX_BACKUPS;
    for (let i = 0; i < extra; i++) {
      try {
        await unlink(join(BACKUP_DIR, ours[i]));
      } catch (err) { /* nem baj, ha nem sikerult */ }
    }
  }

  function persist() {
    db.savedAt = new Date().toISOString();
    const snapshot = JSON.stringify({
      app: 'flipnaplo',
      version: 1,
      rev: db.rev,
      savedAt: db.savedAt,
      settings: db.settings,
      items: db.items
    }, null, 2);

    const run = writeChain.then(async function () {
      await mkdir(dataDir, { recursive: true });
      const tmp = join(dataDir, '.flipnaplo.tmp');
      await writeFile(tmp, snapshot, 'utf8');

      if (Date.now() - backupAt > backupIntervalMs) {
        try {
          await mkdir(BACKUP_DIR, { recursive: true });
          await copyFile(DB_FILE, join(BACKUP_DIR, 'flipnaplo-' + stamp() + '.json'));
          backupAt = Date.now();
          await pruneBackups();
        } catch (err) {
          if (err.code !== 'ENOENT') log('Biztonsagi masolat nem keszult: ' + err.message);
        }
      }

      await rename(tmp, DB_FILE);
    });

    writeChain = run.catch(function () {});
    return run;
  }

  function isLocalRequest(req) {
    const remote = (req.socket && req.socket.remoteAddress) || '';
    return !remote || remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
  }

  async function saveLan() {
    try {
      await mkdir(dataDir, { recursive: true });
      const tmp = join(dataDir, '.lan.tmp');
      await writeFile(tmp, JSON.stringify({ lan: lanOn }), 'utf8');
      await rename(tmp, LAN_FILE);
      return true;
    } catch (err) {
      log('A halozati kapcsolot nem tudtam elmenteni: ' + err.message);
      return false;
    }
  }

  async function loadLan() {
    try {
      const parsed = JSON.parse(await readFile(LAN_FILE, 'utf8'));
      if (parsed && typeof parsed.lan === 'boolean') lanOn = parsed.lan;
    } catch (err) { /* meg nincs fajl, marad az alap */ }
  }

  async function load() {
    await loadLan();
    try {
      const raw = await readFile(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') throw new Error('ures adatbazis');
      db = {
        rev: safeNumber(parsed.rev),
        savedAt: parsed.savedAt || null,
        settings: cleanSettings(parsed.settings),
        items: (Array.isArray(parsed.items) ? parsed.items : [])
          .map(cleanItem)
          .filter(Boolean)
          .slice(0, MAX_ITEMS)
      };
    } catch (err) {
      if (err.code === 'ENOENT') return;
      log('Az adatbazis nem olvashato (' + err.message + '). A serult fajl felreteve, ures naploval indulunk.');
      try {
        await mkdir(dataDir, { recursive: true });
        await rename(DB_FILE, join(dataDir, 'flipnaplo-serult-' + stamp() + '.json'));
      } catch (moveErr) { /* nem baj */ }
      db = { rev: 0, savedAt: null, settings: Object.assign({}, DEFAULT_SETTINGS), items: [] };
    }
  }

  async function handleApi(req, res, url) {
    const path = url.pathname;
    const method = (req.method || 'GET').toUpperCase();

    if (path === '/api/ping') {
      sendJson(res, 200, { ok: true, app: 'flipnaplo' });
      return;
    }

    if (path === '/api/health') {
      sendJson(res, 200, { ok: true, app: 'flipnaplo', rev: db.rev, items: db.items.length, savedAt: db.savedAt });
      return;
    }

    if (path === '/api/lan' && (method === 'POST' || method === 'PUT')) {
      const body = await readJson(req);
      if (typeof body.on !== 'boolean') throw httpError(400, 'Hianyzo on ertek (true vagy false).');
      lanOn = body.on;
      await saveLan();
      sendJson(res, 200, { ok: true, lan: lanOn, urls: lanOn ? lanUrls(actualPort) : [] });
      return;
    }

    if (path === '/api/lan') {
      sendJson(res, 200, { ok: true, lan: lanOn, urls: lanOn ? lanUrls(actualPort) : [] });
      return;
    }

    if (path === '/api/info') {
      sendJson(res, 200, {
        app: 'flipnaplo',
        port: actualPort,
        host: host,
        lan: lanOn,
        urls: lanOn ? lanUrls(actualPort) : [],
        dataFile: DB_FILE,
        dataDir: dataDir,
        backupDir: BACKUP_DIR,
        rev: db.rev,
        savedAt: db.savedAt,
        items: db.items.length
      });
      return;
    }

    if (path === '/api/state' && method === 'GET') {
      sendJson(res, 200, statePayload());
      return;
    }

    if (path === '/api/state' && (method === 'PUT' || method === 'POST')) {
      const body = await readJson(req);
      if (!Array.isArray(body.items)) throw httpError(400, 'Hianyzo items lista.');
      const items = body.items.map(cleanItem).filter(Boolean).slice(0, MAX_ITEMS);
      db.items = items;
      if (body.settings && typeof body.settings === 'object') {
        db.settings = cleanSettings(body.settings, db.settings);
      }
      db.rev += 1;
      await persist();
      sendJson(res, 200, statePayload());
      return;
    }

    if (path === '/api/items' && (method === 'POST' || method === 'PUT')) {
      const body = await readJson(req);
      const list = Array.isArray(body.items) ? body.items : (body.item ? [body.item] : []);
      const cleaned = list.map(cleanItem).filter(Boolean);
      if (!cleaned.length) throw httpError(400, 'Ervenytelen tetel.');
      cleaned.forEach(function (item) {
        const idx = db.items.findIndex(function (existing) { return existing.id === item.id; });
        if (idx >= 0) db.items[idx] = item;
        else db.items.push(item);
      });
      if (db.items.length > MAX_ITEMS) db.items = db.items.slice(-MAX_ITEMS);
      db.rev += 1;
      await persist();
      sendJson(res, 200, statePayload());
      return;
    }

    if (path === '/api/items' && method === 'DELETE') {
      const id = url.searchParams.get('id');
      const all = url.searchParams.get('all') === '1';
      if (all) db.items = [];
      else if (id) db.items = db.items.filter(function (item) { return item.id !== id; });
      else throw httpError(400, 'Hianyzo id.');
      db.rev += 1;
      await persist();
      sendJson(res, 200, statePayload());
      return;
    }

    if (path === '/api/settings' && (method === 'PUT' || method === 'POST')) {
      const body = await readJson(req);
      db.settings = cleanSettings(body.settings || body, db.settings);
      db.rev += 1;
      await persist();
      sendJson(res, 200, statePayload());
      return;
    }

    throw httpError(404, 'Ismeretlen API vegpont.');
  }

  async function serveStatic(req, res, url) {
    const method = (req.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
      res.end('Method not allowed');
      return;
    }

    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad request');
      return;
    }

    if (pathname.indexOf('\0') >= 0) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad request');
      return;
    }

    if (pathname.endsWith('/')) pathname += 'index.html';

    if (embedded) {
      const asset = embedded.get(pathname) || embedded.get(pathname.toLowerCase());
      if (!asset) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const data = Buffer.isBuffer(asset.body) ? asset.body : Buffer.from(asset.body, 'utf8');
      res.writeHead(200, {
        'Content-Type': asset.type || 'application/octet-stream',
        'Content-Length': data.length,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      });
      if (method === 'HEAD') res.end();
      else res.end(data);
      return;
    }

    const filePath = normalize(join(root, pathname));
    if (filePath !== root && !filePath.startsWith(root + sep)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    let data;
    try {
      data = await readFile(filePath);
    } catch (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    res.writeHead(200, {
      'Content-Type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    if (method === 'HEAD') {
      res.end();
      return;
    }
    res.end(data);
  }

  async function handler(req, res) {
    lastRequestAt = Date.now();
    let url;
    try {
      url = new URL(req.url || '/', 'http://127.0.0.1');
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad request');
      return;
    }

    try {
      if (!lanOn && !isLocalRequest(req)) {
        if (url.pathname.indexOf('/api/') === 0) {
          sendJson(res, 403, { error: 'A halozati eleres ki van kapcsolva.' });
          return;
        }
        res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end('<!doctype html><html lang="hu"><head><meta charset="utf-8"><title>Flipnapló – hálózati elérés kikapcsolva</title></head>' +
          '<body style="font-family:system-ui,sans-serif;background:#0b0f12;color:#e9eff5;padding:48px;max-width:560px;margin:0 auto">' +
          '<h1 style="font-size:20px">A hálózati elérés ki van kapcsolva</h1>' +
          '<p style="line-height:1.6;color:#9aa7b2">Ezen a gépen a Flipnapló Beállítások oldalán kapcsold be az „Elérés otthoni hálózatról” kapcsolót, majd próbáld újra.</p></body></html>');
        return;
      }
      if (url.pathname.indexOf('/api/') === 0) {
        await handleApi(req, res, url);
        return;
      }
      await serveStatic(req, res, url);
    } catch (err) {
      const status = err && err.status ? err.status : 500;
      if (url.pathname.indexOf('/api/') === 0) {
        if (status >= 500) log('Szerver hiba: ' + (err && err.stack ? err.stack : err));
        if (!res.headersSent) sendJson(res, status, { error: err.message || 'Szerver hiba' });
        else res.end();
        return;
      }
      if (!res.headersSent) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
      } else {
        res.end();
      }
    }
  }

  return {
    handler: handler,
    load: load,
    dataFile: DB_FILE,
    dataDir: dataDir,
    backupDir: BACKUP_DIR,
    get rev() { return db.rev; },
    get items() { return db.items; },
    get lan() { return lanOn; },
    setLan: function (on) {
      lanOn = !!on;
      return saveLan();
    },
    get lastRequestAt() { return lastRequestAt; },
    setPort: function (port) { actualPort = port; }
  };
}

/* Szerver indítása adott porttól felfelé, amíg szabad portot nem talál. */
export function listen(handler, options) {
  const host = options.host || '0.0.0.0';
  /* A 0 azt jelenti: az operacios rendszer valasszon szabad portot. */
  const basePort = options.port === undefined || options.port === null ? 4173 : Number(options.port);
  const attemptsLeft = options.tries === undefined ? 10 : Math.max(0, Number(options.tries));
  const onBusy = typeof options.onBusy === 'function' ? options.onBusy : function () {};

  return new Promise(function (resolvePromise, rejectPromise) {
    function attempt(port, left) {
      const server = createServer(handler);
      server.once('error', function (err) {
        if (err && err.code === 'EADDRINUSE' && left > 0) {
          onBusy(port);
          attempt(port + 1, left - 1);
          return;
        }
        rejectPromise(err);
      });
      server.listen(port, host, function () {
        const address = server.address();
        const actual = address && typeof address === 'object' && address.port ? address.port : port;
        resolvePromise({ server: server, port: actual });
      });
    }
    attempt(basePort, attemptsLeft);
  });
}
