#!/usr/bin/env bash
# Holt die neueste Version von GitHub und startet die App neu.
# Aufruf im Container: bash /opt/lernen/deploy/update.sh
# Oder vom Proxmox-Host: pct exec <CT> -- bash /opt/lernen/deploy/update.sh
set -euo pipefail
cd /opt/lernen
git config --global --add safe.directory /opt/lernen 2>/dev/null || true
git fetch -q origin main
# --auto: nur aktualisieren, wenn es auf GitHub etwas Neues gibt (für den Timer)
if [ "${1:-}" = "--auto" ] && [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ]; then
  exit 0
fi
git reset -q --hard origin/main   # Server hat keine eigenen Änderungen, immer Stand von GitHub
npm ci --no-audit --no-fund --include=dev
npm run build
npm prune --omit=dev
chown -R lernen:lernen /opt/lernen
systemctl restart lernen
echo ">>> Aktualisiert auf $(git log -1 --format='%h %s')"
