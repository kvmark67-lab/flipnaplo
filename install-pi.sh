#!/usr/bin/env bash
# Flipnapló telepítése Raspberry Pi-re.
# Használat: sudo bash install-pi.sh
# Más port: PORT=8080 sudo -E bash install-pi.sh
set -euo pipefail

APP_DIR="/opt/flipnaplo"
SERVICE_NAME="flipnaplo"
SERVICE_FILE="/etc/systemd/system/${SERVICE_NAME}.service"
PORT="${PORT:-4173}"

info() { printf '\n[Flipnapló] %s\n' "$*"; }
fail() { printf '\n[Flipnapló] HIBA: %s\n' "$*" >&2; exit 1; }

[ "$(uname -s)" = "Linux" ] || fail "Ez a telepítő Linuxra (Raspberry Pi OS) készült."
[ "$(id -u)" -eq 0 ] || fail "Futtasd rootként: sudo bash install-pi.sh"

case "$PORT" in
  ''|*[!0-9]*) fail "A PORT csak szám lehet." ;;
esac
if [ "$PORT" -lt 1 ] || [ "$PORT" -gt 65535 ]; then
  fail "Érvénytelen PORT: $PORT"
fi

SRC_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
[ -f "$SRC_DIR/index.html" ] || fail "Nem találom az index.html-t itt: $SRC_DIR"

PYTHON_BIN="$(command -v python3 || true)"
NODE_BIN="$(command -v node || true)"
if [ -n "$PYTHON_BIN" ]; then
  EXEC_START="$PYTHON_BIN -m http.server $PORT --bind 0.0.0.0"
  SERVER_NOTE="Python 3"
elif [ -n "$NODE_BIN" ]; then
  EXEC_START="$NODE_BIN $APP_DIR/serve.mjs"
  SERVER_NOTE="Node.js"
else
  fail "Nincs python3 és node sem. Telepítsd: sudo apt install python3"
fi

RUN_USER="${SUDO_USER:-}"
if [ -z "$RUN_USER" ] || [ "$RUN_USER" = "root" ]; then
  if id pi >/dev/null 2>&1; then
    RUN_USER="pi"
  else
    RUN_USER="nobody"
  fi
fi

info "Forrás: $SRC_DIR"
info "Cél: $APP_DIR"
info "Szerver: $SERVER_NOTE, port: $PORT, felhasználó: $RUN_USER"

systemctl stop "$SERVICE_NAME" 2>/dev/null || true

if command -v ss >/dev/null 2>&1 && ss -ltn 2>/dev/null | grep -qE "[:.]${PORT}[[:space:]]"; then
  fail "A $PORT port már foglalt. Válassz másikat: PORT=8080 sudo -E bash install-pi.sh"
fi

install -d -m 0755 "$APP_DIR"
rm -rf "$APP_DIR/assets"
cp -R "$SRC_DIR/assets" "$APP_DIR/assets"
for f in index.html serve.mjs README.md README-PI.md; do
  if [ -f "$SRC_DIR/$f" ]; then
    cp "$SRC_DIR/$f" "$APP_DIR/$f"
  fi
done
chmod -R a+rX "$APP_DIR"

cat > "$SERVICE_FILE" <<EOF
[Unit]
Description=Flipnaplo static server
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$RUN_USER
WorkingDirectory=$APP_DIR
Environment=PORT=$PORT
Environment=HOST=0.0.0.0
ExecStart=$EXEC_START
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable "$SERVICE_NAME" >/dev/null
systemctl restart "$SERVICE_NAME"

sleep 1
if ! systemctl is-active --quiet "$SERVICE_NAME"; then
  systemctl --no-pager --lines=20 status "$SERVICE_NAME" || true
  fail "A szolgáltatás nem indult el. Nézd meg a fenti naplót."
fi

IP="$(hostname -I 2>/dev/null | tr ' ' '\n' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' | head -n1 || true)"
PI_HOST="$(hostname 2>/dev/null || true)"

info "Kész! A Flipnapló fut, és a Pi következő indításakor is magától elindul."
printf '  http://%s:%s\n' "${IP:-<pi-ip>}" "$PORT"
if [ -n "$PI_HOST" ]; then
  printf '  http://%s.local:%s   (ha az avahi/mDNS megy)\n' "$PI_HOST" "$PORT"
fi
printf '\n  Állapot:     sudo systemctl status %s\n' "$SERVICE_NAME"
printf '  Napló:       sudo journalctl -u %s -f\n' "$SERVICE_NAME"
printf '  Leállítás:   sudo systemctl stop %s\n' "$SERVICE_NAME"
printf '  Eltávolítás: sudo bash "%s/uninstall-pi.sh"\n' "$SRC_DIR"
printf '\nAz USB most már kihúzható: a fájlok %s alá másolódtak.\n' "$APP_DIR"
printf 'Az adatok a böngésző localStorage-ában vannak, nem az USB-n.\n'
