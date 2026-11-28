#!/usr/bin/env bash
set -euo pipefail
[[ $# -ge 2 && $# -le 3 ]] || { echo 'Uso: rollback.sh entorno SHA_actual [puerto]'; exit 2; }
source scripts/common.sh
configure "$1" "${3:-}"
[[ "$2" =~ ^[0-9a-f]{40}$ && -s "$state/current.json" && -s "$state/previous.json" ]] || exit 2
[[ "$(jq -r '.revision' "$state/current.json")" == "$2" ]] || { echo 'La revisión actual no coincide'; exit 1; }
[[ "$(jq -r '.revision' "$state/previous.json")" =~ ^[0-9a-f]{40}$ ]] || exit 2
# Copia estable: activate intercambia recibos solo después de comprobar salud.
copy=$(mktemp "$state/rollback.XXXXXX.json")
cp "$state/previous.json" "$copy"
activate "$copy"
rm -f "$copy"
