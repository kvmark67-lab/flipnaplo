#!/usr/bin/env bash
# Flipnapló indítása USB-ről, telepítés nélkül.
# Használat: bash start-pi.sh
# Csak helyi gépnek: HOST=127.0.0.1 bash start-pi.sh
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

PORT="${PORT:-4173}"
HOST="${HOST:-0.0.0.0}"

IP="$(hostname -I 2>/dev/null | tr ' ' '\n' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' | head -n1 || true)"
printf 'Flipnapló: http://%s:%s\n' "${IP:-127.0.0.1}" "$PORT"
printf 'Leállítás: Ctrl+C\n\n'

if command -v node >/dev/null 2>&1; then
  HOST="$HOST" PORT="$PORT" exec node serve.mjs
fi

if command -v python3 >/dev/null 2>&1; then
  exec python3 -m http.server "$PORT" --bind "$HOST"
fi

printf 'Hiba: sem Node.js, sem Python 3 nincs telepítve.\n' >&2
printf 'Raspberry Pi OS-en: sudo apt install python3\n' >&2
exit 1
