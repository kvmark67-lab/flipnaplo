#!/usr/bin/env bash
# Flipnapló eltávolítása Raspberry Pi-ről.
# Használat: sudo bash uninstall-pi.sh
# A telepített fájlok megtartása: sudo bash uninstall-pi.sh --keep-files
set -euo pipefail

[ "$(id -u)" -eq 0 ] || { echo "Futtasd rootként: sudo bash uninstall-pi.sh" >&2; exit 1; }

systemctl disable --now flipnaplo 2>/dev/null || true
rm -f /etc/systemd/system/flipnaplo.service
systemctl daemon-reload

if [ "${1:-}" = "--keep-files" ]; then
  echo "A szolgáltatás eltávolítva, a /opt/flipnaplo fájlok megmaradtak."
else
  rm -rf /opt/flipnaplo
  echo "A szolgáltatás és a /opt/flipnaplo eltávolítva."
fi

echo "A böngészőkben lévő naplóadatokhoz nem nyúltam."
