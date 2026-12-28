/* Aktiváló oldal: akkor jelenik meg, ha a próbaidő lejárt és nincs érvényes kulcs. */

export function renderLicensePage(info) {
  const expired = info && info.expired;
  const reason = expired
    ? 'A ' + (info.trialDays || 14) + ' napos próbaidő lejárt.'
    : 'Ehhez a programhoz kulcs kell.';

  return `<!doctype html>
<html lang="hu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Flipnapló – aktiválás</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px;
    font-family: "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif;
    font-size: 15px; line-height: 1.55; color: #e9eff5;
    background:
      radial-gradient(900px 520px at 8% -10%, rgba(201, 242, 105, .09), transparent 62%),
      radial-gradient(820px 600px at 98% 0%, rgba(111, 195, 255, .06), transparent 58%),
      #090b0e;
  }
  .card {
    width: 100%; max-width: 460px; padding: 30px 28px;
    border: 1px solid rgba(255, 255, 255, .075); border-radius: 18px;
    background: linear-gradient(180deg, rgba(21, 27, 33, .95), rgba(17, 22, 27, .95));
    box-shadow: 0 22px 60px rgba(0, 0, 0, .42);
  }
  .brand { display: flex; align-items: center; gap: 10px; margin-bottom: 22px; }
  .mark {
    width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center;
    color: #101606; background: linear-gradient(145deg, #c9f269, #8fe6a9);
  }
  .brand strong { font-size: 16px; letter-spacing: -.01em; }
  h1 { font-size: 22px; margin: 0 0 8px; letter-spacing: -.02em; }
  p { margin: 0 0 18px; color: #c3cfda; }
  label { display: block; font-size: 13px; color: #8b98a7; margin-bottom: 6px; }
  input {
    width: 100%; padding: 12px 14px; border-radius: 11px; font-family: "Cascadia Code", Consolas, monospace;
    font-size: 15px; letter-spacing: .06em; text-transform: uppercase;
    color: #e9eff5; background: #0e1318; border: 1px solid rgba(255, 255, 255, .12);
  }
  input:focus { outline: 2px solid rgba(201, 242, 105, .55); outline-offset: 1px; border-color: transparent; }
  button {
    width: 100%; margin-top: 14px; padding: 13px 18px; border: 0; border-radius: 11px;
    font-family: inherit; font-size: 15px; font-weight: 650; color: #101606; cursor: pointer;
    background: linear-gradient(145deg, #c9f269, #a8ee7f);
  }
  button:disabled { opacity: .6; cursor: default; }
  .msg { min-height: 20px; margin-top: 12px; font-size: 13.5px; }
  .msg.err { color: #ff7b72; }
  .msg.ok { color: #5ee0a0; }
  .hint { margin: 20px 0 0; font-size: 12.5px; color: #6b7785; }
</style>
</head>
<body>
  <div class="card">
    <div class="brand">
      <span class="mark" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/>
          <path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>
        </svg>
      </span>
      <strong>flipnapló</strong>
    </div>

    <h1>Aktiválás</h1>
    <p>${reason} Az adataid megvannak, csak a kulcsot kell megadnod egyszer.</p>

    <form id="form">
      <label for="key">Licenckulcs</label>
      <input id="key" name="key" placeholder="FLIP-XXXXX-XXXXX-XXXXX" autocomplete="off" spellcheck="false" required>
      <button type="submit" id="submit">Aktiválás</button>
      <div class="msg" id="msg" role="status" aria-live="polite"></div>
    </form>

    <p class="hint">Nincs kulcsod? Írj a Hardverapró hirdetésen privátban, és küldök egyet.</p>
  </div>

  <script>
    var form = document.getElementById('form');
    var input = document.getElementById('key');
    var msg = document.getElementById('msg');
    var btn = document.getElementById('submit');

    function show(text, kind) {
      msg.textContent = text;
      msg.className = 'msg' + (kind ? ' ' + kind : '');
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      btn.disabled = true;
      show('Ellenőrzés…');
      fetch('/api/license', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: input.value })
      }).then(function (res) {
        return res.json().then(function (data) { return { ok: res.ok, data: data }; });
      }).then(function (result) {
        if (result.ok && result.data.ok) {
          show('Kész. Megnyitom a naplót…', 'ok');
          setTimeout(function () { location.reload(); }, 700);
          return;
        }
        btn.disabled = false;
        show(result.data.error || 'Ez a kulcs nem érvényes.', 'err');
      }).catch(function () {
        btn.disabled = false;
        show('Nem sikerült ellenőrizni. Próbáld újra.', 'err');
      });
    });
  </script>
</body>
</html>`;
}
