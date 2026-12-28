/* Megkeresi a mar futo Flipnaplo szervert. Kilepes: 0 = fut (kiirja a portot), 1 = nem fut. */
import { request } from 'node:http';

const base = Number(process.env.PORT) || 4173;
const count = Math.max(1, Number(process.env.PORT_TRIES) || 10);

function probe(port) {
  return new Promise(function (resolve) {
    let settled = false;
    function done(result) {
      if (settled) return;
      settled = true;
      resolve(result);
    }

    const req = request({
      host: '127.0.0.1',
      port: port,
      path: '/api/health',
      method: 'GET',
      timeout: 800
    }, function (res) {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', function (chunk) { body += chunk; });
      res.on('end', function () {
        if (res.statusCode !== 200) {
          done(false);
          return;
        }
        try {
          const data = JSON.parse(body);
          done(!!(data && data.app === 'flipnaplo'));
        } catch (err) {
          done(false);
        }
      });
    });

    req.on('timeout', function () {
      req.destroy();
      done(false);
    });
    req.on('error', function () { done(false); });
    req.end();
  });
}

let found = 0;
for (let port = base; port < base + count; port++) {
  if (await probe(port)) {
    found = port;
    break;
  }
}

if (!found) process.exit(1);

/* A kimenet lehet cso, ezert megvarjuk, hogy tenyleg kimenjen. */
await new Promise(function (resolve) {
  process.stdout.write(String(found), resolve);
});
process.exit(0);
