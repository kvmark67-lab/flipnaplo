/* Flipnapló licenckulcs – offline ellenőrzés.
   A kulcs formátuma: FLIP-XXXXX-XXXXX-XXXXX
   Az első 5 karakter a sorszám, a maradék 10 a HMAC aláírás.
   Nincs szerver: a program a beépített titokkal ellenőrzi a kulcsot. */
import { createHmac } from 'node:crypto';

export const TRIAL_DAYS = 14;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/* A titok nincs a forrásban. Fordításkor a FLIPNAPLO_LICENSE_SECRET környezeti
   változóból kerül a programba (bun build --define), a kulcsgenerátor pedig
   ugyanezt a változót olvassa. Ha üres, minden kulcs érvénytelen. */
const SECRET = process.env.FLIPNAPLO_LICENSE_SECRET || '';
const PAYLOAD_LEN = 5;
const SIG_LEN = 10;

function encodePayload(serial) {
  let n = Math.max(1, Math.floor(Number(serial) || 1));
  let out = '';
  for (let i = 0; i < PAYLOAD_LEN; i += 1) {
    out = ALPHABET[n % ALPHABET.length] + out;
    n = Math.floor(n / ALPHABET.length);
  }
  return out;
}

function signPayload(payload) {
  const digest = createHmac('sha256', SECRET).update('flipnaplo:' + payload).digest();
  let out = '';
  for (let i = 0; i < SIG_LEN; i += 1) out += ALPHABET[digest[i] % ALPHABET.length];
  return out;
}

/** Nyers szövegből 15 karakteres, nagybetűs kulcs. Üres, ha nem stimmel a hossz. */
export function normalizeKey(raw) {
  const clean = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^FLIP/, '');
  if (clean.length !== PAYLOAD_LEN + SIG_LEN) return '';
  return clean;
}

export function formatKey(clean) {
  const s = normalizeKey(clean);
  if (!s) return '';
  return 'FLIP-' + s.slice(0, 5) + '-' + s.slice(5, 10) + '-' + s.slice(10, 15);
}

/** Sorszámból kész kulcs. */
export function makeKey(serial) {
  const payload = encodePayload(serial);
  return formatKey(payload + signPayload(payload));
}

/** Kulcs ellenőrzése. Visszaad: { ok, serial }. */
export function verifyKey(raw) {
  const clean = normalizeKey(raw);
  if (!clean || !SECRET) return { ok: false, serial: 0 };
  const payload = clean.slice(0, PAYLOAD_LEN);
  const sig = clean.slice(PAYLOAD_LEN);
  if (sig !== signPayload(payload)) return { ok: false, serial: 0 };
  let n = 0;
  for (const ch of payload) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) return { ok: false, serial: 0 };
    n = n * ALPHABET.length + idx;
  }
  return { ok: true, serial: n };
}

/** Hátralévő próbanapok a kezdő dátumból. */
export function trialDaysLeft(firstRunISO, now) {
  const start = Date.parse(firstRunISO || '');
  if (!Number.isFinite(start)) return TRIAL_DAYS;
  const ms = (now || Date.now()) - start;
  const used = Math.floor(ms / 86400000);
  return Math.max(0, TRIAL_DAYS - used);
}
