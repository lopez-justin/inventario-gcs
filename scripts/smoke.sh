#!/usr/bin/env bash
set -euo pipefail
[[ $# == 3 ]] || { echo 'Uso: smoke.sh URL SHA fase'; exit 2; }
url=$1; revision=$2; phase=$3
[[ "$url" =~ ^http://127[.]0[.]0[.]1:[0-9]+$ && "$revision" =~ ^[0-9a-f]{40}$ ]] || exit 2
curl -fsS --retry 15 --retry-all-errors --retry-delay 1 "$url/health" \
  | jq -e --arg sha "$revision" '.estado=="ok" and .revision==$sha' >/dev/null
if [[ "$phase" != infraestructura ]]; then
  curl -fsS "$url/productos" | jq -e 'type=="array"' >/dev/null
  body=$(mktemp); trap 'rm -f "$body"' EXIT
  status=$(curl -sS -o "$body" -w '%{http_code}' -H 'Content-Type: application/json' \
    --data '{"nombre":"Comprobación","stock":-1}' "$url/productos")
  [[ "$status" == 400 ]]
  jq -e '.error.codigo=="VALIDACION"' "$body" >/dev/null
fi
printf 'Salud y contrato comprobados: %s %s\n' "$revision" "$phase"
