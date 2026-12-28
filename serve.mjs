/* Flipnapló – helyi szerver: statikus fájlok + szerveroldali adatbázis.
   A közös logika a lib/app-server.mjs-ben van; ez a fájl csak a lemezes módot indítja. */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFlipnaplo, listen, lanUrls } from './lib/app-server.mjs';
import { spawn } from 'node:child_process';

/* A mappa mindig a serve.mjs mellett van, nem a munkakonyvtartol fugg. */
const ROOT = dirname(fileURLToPath(import.meta.url));

const BASE_PORT = Number(process.env.PORT) || 4173;
const PORT_TRIES = Math.max(0, Number(process.env.PORT_TRIES) || 10);
const HOST = process.env.HOST || '0.0.0.0';

function log(message) {
  console.log(message);
}

function openBrowser(url) {
  if (process.env.FLIPNAPLO_NO_BROWSER === '1') return;
  const shouldOpen = process.platform === 'win32' || process.env.FLIPNAPLO_OPEN_BROWSER === '1';
  if (!shouldOpen) return;
  try {
    let child;
    if (process.platform === 'win32') {
      child = spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true });
    } else if (process.platform === 'darwin') {
      child = spawn('open', [url], { detached: true, stdio: 'ignore' });
    } else {
      child = spawn('xdg-open', [url], { detached: true, stdio: 'ignore' });
    }
    child.on('error', function () { /* a bongeszot kezzel is meg lehet nyitni */ });
    child.unref();
  } catch (err) { /* a bongeszot kezzel is meg lehet nyitni */ }
}

async function main() {
  const app = createFlipnaplo({
    dataDir: join(ROOT, 'data'),
    root: ROOT,
    host: HOST,
    backupIntervalMs: process.env.BACKUP_INTERVAL_MS,
    log: function (message) { console.warn(message); }
  });

  await app.load();

  let started;
  try {
    started = await listen(app.handler, {
      host: HOST,
      port: BASE_PORT,
      tries: PORT_TRIES,
      onBusy: function (port) { log('A(z) ' + port + '. port foglalt, kovetkezo proba.'); }
    });
  } catch (err) {
    if (err && err.code === 'EADDRINUSE') {
      console.error('HIBA: a ' + BASE_PORT + '-' + (BASE_PORT + PORT_TRIES) + ' portok mind foglaltak.');
      console.error('Zarj be a portot hasznalo programot, vagy inditsd igy: set PORT=5000 && runtime\\node.exe serve.mjs');
    } else if (err && err.code === 'EACCES') {
      console.error('HIBA: nincs jogosultsag a port megnyitasahoz. Valassz masikat: set PORT=5000');
    } else {
      console.error('HIBA: a szerver nem indult el:', err && err.message ? err.message : err);
    }
    process.exitCode = 1;
    return;
  }

  app.setPort(started.port);
  const localUrl = 'http://127.0.0.1:' + started.port + '/';
  const urls = lanUrls(started.port);

  console.log('');
  console.log('Flipnaplo fut.');
  console.log('  Ezen a gepen:   ' + localUrl);
  if (urls.length) {
    urls.forEach(function (u, i) {
      console.log('  ' + (i === 0 ? 'Masik geprol:  ' : '                ') + u + '/');
    });
  } else {
    console.log('  Masik geprol:  nincs halozati cim (nincs LAN kapcsolat).');
  }
  console.log('  Adatbazis:      ' + app.dataFile);
  console.log('  Biztonsagi masolat: ' + app.backupDir);
  console.log('  Leallitas:      Ctrl+C vagy az ablak bezarasa.');
  console.log('');

  openBrowser(localUrl);

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, function () {
      started.server.close(function () { process.exit(0); });
      setTimeout(function () { process.exit(0); }, 1500).unref();
    });
  }
}

process.on('unhandledRejection', function (err) {
  console.error('Nem kezelt hiba:', err && err.message ? err.message : err);
});

main();
