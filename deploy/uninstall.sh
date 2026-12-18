#!/usr/bin/env bash
set -euo pipefail

service_name=easy-pdf-viewer.service
service_path="/etc/systemd/system/$service_name"

if [[ -f "$service_path" ]]; then
  sudo systemctl disable --now "$service_name"
  sudo rm "$service_path"
  sudo systemctl daemon-reload
fi
