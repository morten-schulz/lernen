#!/usr/bin/env bash
# Automatische Updates von GitHub einschalten / Intervall ändern / ausschalten.
#   bash /opt/lernen/deploy/auto-update.sh 1h     # stündlich (Standard)
#   bash /opt/lernen/deploy/auto-update.sh 15min  # alle 15 Minuten
#   bash /opt/lernen/deploy/auto-update.sh off    # ausschalten
# Vom Proxmox-Host: pct exec <CT> -- bash /opt/lernen/deploy/auto-update.sh 1h
set -euo pipefail
INTERVAL="${1:-1h}"
if [ "$INTERVAL" = "off" ]; then
  systemctl disable --now lernen-update.timer 2>/dev/null || true
  echo ">>> Automatische Updates aus"; exit 0
fi
cat > /etc/systemd/system/lernen-update.service <<UNIT
[Unit]
Description=lernen.: Updates von GitHub holen
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/bin/bash /opt/lernen/deploy/update.sh --auto
UNIT
cat > /etc/systemd/system/lernen-update.timer <<UNIT
[Unit]
Description=lernen.: regelmäßig nach Updates schauen

[Timer]
OnBootSec=5min
OnUnitActiveSec=${INTERVAL}
RandomizedDelaySec=60

[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now lernen-update.timer
systemctl restart lernen-update.timer
echo ">>> Automatische Updates an: alle ${INTERVAL}"
systemctl list-timers lernen-update.timer --no-pager | head -3
