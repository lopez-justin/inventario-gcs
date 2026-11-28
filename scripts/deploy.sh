#!/usr/bin/env bash
set -euo pipefail
[[ $# -ge 5 && $# -le 6 ]] || { echo 'Uso: deploy.sh entorno carpeta SHA run_id rama [puerto]'; exit 2; }
source scripts/common.sh
configure "$1" "${6:-}"
artifact=$(realpath "$2")
node scripts/verify-artifact.js "$artifact" "$3" "$4" "$5" >/dev/null
if [[ "$environment" == production ]]; then
  [[ "$5" == main && -s "$state_root/staging/current.json" ]] || {
    echo 'Producción requiere candidato main probado en staging'; exit 1
  }
  jq -e --slurpfile wanted "$artifact/manifest.json" \
    '.revision==$wanted[0].revision and .run_id==$wanted[0].run_id
      and .image_id==$wanted[0].image_id and .branch=="main"' \
    "$state_root/staging/current.json" >/dev/null
  [[ "$(docker inspect "$namespace-staging" --format '{{index .Config.Labels "ug.gcs.namespace"}}')" == "$namespace" ]]
  [[ "$(docker inspect "$namespace-staging" --format '{{index .Config.Labels "ug.gcs.environment"}}')" == staging ]]
  staging_image=$(docker inspect "$namespace-staging" --format '{{.Image}}')
  jq -e --arg actual "$staging_image" \
    '.image_id==$actual or .runtime_image_id==$actual' \
    "$state_root/staging/current.json" >/dev/null
  probe "$namespace-staging" "$3" "$(jq -r '.phase' "$artifact/manifest.json")"
fi
docker load --input "$artifact/inventario-image.tar.gz" >/dev/null
runtime_image=$(docker image inspect "gcs-v4-inventario:$3" --format '{{.Id}}')
node scripts/image-identity.js "$artifact/inventario-image.tar.gz" \
  "gcs-v4-inventario:$3" "$(cat "$artifact/image-id.txt")" "$runtime_image" >/dev/null
receipt=$(mktemp "$state/verified.XXXXXX.json")
jq --arg runtime "$runtime_image" '. + {runtime_image_id: $runtime}' \
  "$artifact/manifest.json" > "$receipt"
activate "$receipt"
rm -f "$receipt"
