/* Flipnapló asztali program (Windows .exe).
   Egy fájl, nem kell telepíteni. Az adat az %APPDATA%\Flipnaplo mappába kerül.
   A felület saját ablakban nyílik meg (Chrome vagy Edge app mód), nem böngészőfülként. */
import { join } from 'node:path';
import { mkdirSync, appendFileSync, readFileSync, writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { request } from 'node:http';
import { spawn } from 'node:child_process';
import { createFlipnaplo, listen } from '../lib/app-server.mjs';
import { verifyKey, formatKey, trialDaysLeft, TRIAL_DAYS } from '../lib/license.mjs';
import { renderLicensePage } from './license-page.js';

import indexHtmlSource from '../index.html' with { type: 'text' };
import stylesSource from '../assets/styles.css' with { type: 'text' };
import chartsSource from '../assets/charts.js' with { type: 'text' };
import storeSource from '../assets/store.js' with { type: 'text' };
import appSource from '../assets/app.js' with { type: 'text' };

const APP_TITLE = 'Flipnapló';
const HOST = '127.0.0.1';
const LISTEN_HOST = '0.0.0.0';
const IDLE_MS = Number(process.env.FLIPNAPLO_IDLE_MS) || 15 * 60 * 1000;
const NO_WINDOW = process.env.FLIPNAPLO_NO_WINDOW === '1';

function appDataDir() {
  if (process.env.FLIPNAPLO_DATA) return process.env.FLIPNAPLO_DATA;
  const base = process.env.APPDATA || process.env.LOCALAPPDATA || process.env.HOME || '.';
  return join(base, 'Flipnaplo');
}

const DATA_DIR = appDataDir();
const LOG_FILE = join(DATA_DIR, 'flipnaplo.log');
const PORT_FILE = join(DATA_DIR, 'port.txt');
const LICENSE_FILE = join(DATA_DIR, 'license.txt');
const TRIAL_FILE = join(DATA_DIR, 'trial.json');
let server = null;
let app = null;
let exiting = false;
let licensed = false;
let trialStartIso = '';
let gateAt = 0;

function log(message) {
  const line = '[' + new Date().toISOString() + '] ' + message + '\n';
  try {
    mkdirSync(DATA_DIR, { recursive: true });
    appendFileSync(LOG_FILE, line, 'utf8');
  } catch (err) { /* ha nem megy, nem baj */ }
  process.stdout.write(line);
}

function fail(message) {
  log('HIBA: ' + message);
  if (NO_WINDOW) {
    process.exit(1);
  }
  try {
    const text = 'A Flipnaplo nem indult el. Reszletek: ' + LOG_FILE;
    spawn('powershell', [
      '-NoProfile',
      '-WindowStyle', 'Hidden',
      '-Command',
      "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.MessageBox]::Show('" + text.replace(/'/g, "''") + "', 'Flipnaplo')"
    ], { stdio: 'ignore', windowsHide: true }).unref();
  } catch (err) { /* ennyi mar nem fer bele */ }
  process.exit(1);
}

function shutdown(code) {
  if (exiting) return;
  exiting = true;
  try {
    if (existsSync(PORT_FILE)) unlinkSync(PORT_FILE);
  } catch (err) { /* nem baj */ }
  if (server) {
    server.close(function () { process.exit(code || 0); });
    setTimeout(function () { process.exit(code || 0); }, 1500);
  } else {
    process.exit(code || 0);
  }
}

/* ---------- futo példány felismerése ---------- */

function probe(port) {
  return new Promise(function (resolve) {
    let settled = false;
    function done(result) {
      if (settled) return;
      settled = true;
      resolve(result);
    }
    const req = request({ host: HOST, port: port, path: '/api/health', method: 'GET', timeout: 800 }, function (res) {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', function (chunk) { body += chunk; });
      res.on('end', function () {
        try {
          const data = JSON.parse(body);
          done(data && data.app === 'flipnaplo' ? port : 0);
        } catch (err) {
          done(0);
        }
      });
    });
    req.on('timeout', function () { req.destroy(); done(0); });
    req.on('error', function () { done(0); });
    req.end();
  });
}

async function runningInstance() {
  try {
    const raw = readFileSync(PORT_FILE, 'utf8').trim();
    const port = Number(raw);
    if (!port) return 0;
    return await probe(port);
  } catch (err) {
    return 0;
  }
}

/* ---------- licenc ---------- */

function readLicense() {
  try {
    const raw = readFileSync(LICENSE_FILE, 'utf8').trim();
    if (raw) {
      const result = verifyKey(raw);
      if (result.ok) return result;
      log('A license.txt-ben lévő kulcs nem érvényes.');
    }
  } catch (err) { /* meg nincs kulcs */ }
  return { ok: false, serial: 0 };
}

function saveLicense(key) {
  try {
    writeFileSync(LICENSE_FILE, key + '\n', 'utf8');
    return true;
  } catch (err) {
    log('A kulcsot nem tudtam elmenteni: ' + (err && err.message ? err.message : err));
    return false;
  }
}

/* Az elso indulas napja. Ebbol szamoljuk a probaidot. */
function trialStart() {
  try {
    const data = JSON.parse(readFileSync(TRIAL_FILE, 'utf8'));
    if (data && data.firstRun) return String(data.firstRun);
  } catch (err) { /* meg nincs fajl */ }
  const now = new Date().toISOString();
  try {
    writeFileSync(TRIAL_FILE, JSON.stringify({ firstRun: now }), 'utf8');
  } catch (err) { /* nem baj */ }
  return now;
}

function send(res, status, body, type) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

function handleLicensePost(req, res) {
  let body = '';
  let broken = false;
  req.setEncoding('utf8');
  req.on('data', function (chunk) {
    body += chunk;
    if (body.length > 4096) { broken = true; req.destroy(); }
  });
  req.on('end', function () {
    if (broken) return;
    let key = '';
    try {
      const data = JSON.parse(body || '{}');
      key = data && data.key ? String(data.key) : '';
    } catch (err) { key = ''; }

    const check = verifyKey(key);
    if (!check.ok) {
      send(res, 400, JSON.stringify({ ok: false, error: 'Ez a kulcs nem érvényes. Nézd meg a betűket.' }), 'application/json; charset=utf-8');
      return;
    }
    if (!saveLicense(formatKey(key))) {
      send(res, 500, JSON.stringify({ ok: false, error: 'A kulcsot nem tudtam elmenteni. Indítsd újra a programot.' }), 'application/json; charset=utf-8');
      return;
    }
    licensed = true;
    log('Licenc aktiválva. Sorszám: ' + check.serial);
    send(res, 200, JSON.stringify({ ok: true, serial: check.serial }), 'application/json; charset=utf-8');
  });
}

/* Minden keres ide fut be. Ha nincs ervenyes kulcs es lejart a probaido, csak az aktivalo oldal jon. */
function gate(req, res) {
  const url = String(req.url || '/');
  if (licensed) {
    app.handler(req, res);
    return;
  }
  gateAt = Date.now();

  if (url === '/api/health' || url.indexOf('/api/ping') === 0) {
    app.handler(req, res);
    return;
  }
  if (url.indexOf('/api/license') === 0) {
    if (req.method === 'POST') {
      handleLicensePost(req, res);
    } else {
      send(res, 405, JSON.stringify({ ok: false, error: 'Nem támogatott kérés.' }), 'application/json; charset=utf-8');
    }
    return;
  }

  const daysLeft = trialDaysLeft(trialStartIso);
  if (daysLeft > 0) {
    app.handler(req, res);
    return;
  }
  send(res, 200, renderLicensePage({ daysLeft: 0, expired: true, trialDays: TRIAL_DAYS }), 'text/html; charset=utf-8');
}

/* ---------- ablak ---------- */

function findBrowser() {
  const pf = process.env['ProgramFiles'] || 'C:\\Program Files';
  const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const local = process.env['LOCALAPPDATA'] || '';
  const candidates = [
    join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    local ? join(local, 'Google', 'Chrome', 'Application', 'chrome.exe') : '',
    join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe')
  ];
  for (const path of candidates) {
    if (path && existsSync(path)) return path;
  }
  return '';
}

function openWindow(url) {
  if (NO_WINDOW) {
    log('Ablak kihagyva (FLIPNAPLO_NO_WINDOW=1). Cim: ' + url);
    return;
  }
  const browser = findBrowser();
  try {
    if (browser) {
      const child = spawn(browser, [
        '--app=' + url,
        '--window-size=1280,880',
        '--no-first-run',
        '--no-default-browser-check'
      ], { detached: true, stdio: 'ignore' });
      child.on('error', function (err) { log('Az ablak nem nyilt meg: ' + err.message); });
      child.unref();
      log('Ablak megnyitva ezzel: ' + browser);
      return;
    }
    /* Nincs Chrome vagy Edge: az alap bongeszoben nyitjuk meg. */
    const child = spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true });
    child.unref();
    log('Ablak megnyitva az alap bongeszoben.');
  } catch (err) {
    log('Az ablak nem nyilt meg: ' + (err && err.message ? err.message : err));
  }
}

/* ---------- inditas ---------- */

function buildAssets() {
  const html = indexHtmlSource
    .replace(/<title>[^<]*<\/title>/, '<title>' + APP_TITLE + '</title>')
    .replace('</body>', '<script>setInterval(function(){fetch("/api/ping",{cache:"no-store"}).catch(function(){})},30000);</script>\n</body>');

  return new Map([
    ['/index.html', { body: html, type: 'text/html; charset=utf-8' }],
    ['/', { body: html, type: 'text/html; charset=utf-8' }],
    ['/assets/styles.css', { body: stylesSource, type: 'text/css; charset=utf-8' }],
    ['/assets/charts.js', { body: chartsSource, type: 'text/javascript; charset=utf-8' }],
    ['/assets/store.js', { body: storeSource, type: 'text/javascript; charset=utf-8' }],
    ['/assets/app.js', { body: appSource, type: 'text/javascript; charset=utf-8' }]
  ]);
}

async function main() {
  mkdirSync(DATA_DIR, { recursive: true });

  const already = await runningInstance();
  if (already) {
    log('A Flipnaplo mar fut a ' + already + '. porton, csak az ablakot nyitom meg.');
    openWindow('http://' + HOST + ':' + already + '/');
    process.exit(0);
  }

  app = createFlipnaplo({
    dataDir: DATA_DIR,
    embedded: buildAssets(),
    host: LISTEN_HOST,
    lanDefault: false,
    log: log
  });

  await app.load();

  const lic = readLicense();
  licensed = lic.ok;
  trialStartIso = trialStart();
  if (licensed) {
    log('Licenc rendben. Sorszám: ' + lic.serial);
  } else {
    const left = trialDaysLeft(trialStartIso);
    log(left > 0 ? 'Próbaidő: ' + left + ' nap van hátra.' : 'A próbaidő lejárt, aktiválás kell.');
  }

  let started;
  try {
    started = await listen(gate, { host: LISTEN_HOST, port: 0, tries: 0 });
  } catch (err) {
    fail('a szerver nem indult el: ' + (err && err.message ? err.message : err));
    return;
  }

  server = started.server;
  app.setPort(started.port);

  const url = 'http://' + HOST + ':' + started.port + '/';
  try {
    writeFileSync(PORT_FILE, String(started.port), 'utf8');
  } catch (err) { /* nem baj */ }

  log('Flipnaplo indult. Cim: ' + url + '  Halozati eleres: ' + (app.lan ? 'be' : 'ki') + '  Adat: ' + app.dataFile);
  openWindow(url);

  /* Ha 15 percig nem jön kérés, a program bezárja magát (bezart ablak). */
  const idleTimer = setInterval(function () {
    if (Date.now() - Math.max(app.lastRequestAt, gateAt) > IDLE_MS) {
      log('Nincs hasznalat 15 percig, a program leall.');
      clearInterval(idleTimer);
      shutdown(0);
    }
  }, 60000);

  ['SIGINT', 'SIGTERM'].forEach(function (signal) {
    process.on(signal, function () { shutdown(0); });
  });
}

process.on('uncaughtException', function (err) {
  log('Nem kezelt hiba: ' + (err && err.stack ? err.stack : err));
  fail('varatlan hiba');
});

process.on('unhandledRejection', function (err) {
  log('Nem kezelt hiba: ' + (err && err.stack ? err.stack : err));
});

main().catch(function (err) {
  fail(err && err.message ? err.message : String(err));
});
