#!/usr/bin/env bash
set -euo pipefail

deploy_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$deploy_dir/.."

export EPV_PROJECT_DIR="$PWD"
export EPV_SERVICE_USER="$(id -un)"
export EPV_NODE_PATH="$(vp env exec node -p 'process.execPath')"

service_name=easy-pdf-viewer.service
mkdir -p "$deploy_dir/out"
envsubst '${EPV_PROJECT_DIR} ${EPV_SERVICE_USER} ${EPV_NODE_PATH}' \
  < "$deploy_dir/$service_name" > "$deploy_dir/out/$service_name"

sudo cp "$deploy_dir/out/$service_name" "/etc/systemd/system/$service_name"
sudo systemctl daemon-reload
sudo systemctl enable "$service_name"
sudo systemctl restart "$service_name"
