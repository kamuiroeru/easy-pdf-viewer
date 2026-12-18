#!/usr/bin/env bash
set -euo pipefail

deploy_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$deploy_dir/.."

vp_path="$(type -P vp)"
printf -v EPV_PROJECT_DIR '%q' "$PWD"
printf -v EPV_VP_PATH '%q' "$vp_path"
export EPV_PROJECT_DIR EPV_VP_PATH

mkdir -p "$deploy_dir/out"
envsubst '${EPV_PROJECT_DIR} ${EPV_VP_PATH}' \
  < "$deploy_dir/cd.sh.template" > "$deploy_dir/out/cd.sh"
chmod 755 "$deploy_dir/out/cd.sh"
