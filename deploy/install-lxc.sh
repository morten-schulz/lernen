#!/usr/bin/env bash
# Installiert lernen. in einem Debian-LXC-Container auf Proxmox (ohne Docker).
# Aufruf im Container als root:  bash install-lxc.sh /pfad/zu/lernen
set -euo pipefail
SRC="${1:-$(pwd)}"
APP=/opt/lernen
DATA=/var/lib/lernen

apt-get update
apt-get install -y curl ca-certificates gnupg build-essential python3 git
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

id lernen >/dev/null 2>&1 || useradd --system --home "$APP" --shell /usr/sbin/nologin lernen
mkdir -p "$APP" "$DATA"
if [ "$(realpath "$SRC")" != "$(realpath "$APP")" ]; then
  (cd "$SRC" && tar --exclude=node_modules --exclude=./data -cf - .) | (cd "$APP" && tar -xf -)
fi
cd "$APP"
npm ci --no-audit --no-fund
npm run build
npm prune --omit=dev
chown -R lernen:lernen "$APP" "$DATA"

if [ ! -f /etc/lernen.env ]; then
  PW=$(head -c 12 /dev/urandom | base64 | tr -d '/+=')
  printf 'PORT=3000\nDATA_DIR=%s\nAPP_PASSWORD=%s\n' "$DATA" "$PW" > /etc/lernen.env
  chmod 600 /etc/lernen.env
  echo ">>> Erstes Passwort: $PW  (steht in /etc/lernen.env)"
fi

cat > /etc/systemd/system/lernen.service <<UNIT
[Unit]
Description=lernen.
After=network.target

[Service]
EnvironmentFile=/etc/lernen.env
WorkingDirectory=$APP
ExecStart=/usr/bin/node server.js
User=lernen
Restart=always

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now lernen
systemctl restart lernen
echo ">>> Läuft auf http://$(hostname -I | awk '{print $1}'):3000"
