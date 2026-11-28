#!/usr/bin/env bash
set -euo pipefail
[[ $# -ge 3 && $# -le 4 ]] || { echo 'Uso: build-image.sh SHA rama run_id [destino]'; exit 2; }
revision=$1; branch=$2; run_id=$3; destination=${4:-dist}
[[ "$revision" =~ ^[0-9a-f]{40}$ && "$run_id" =~ ^[1-9][0-9]*$ ]] || exit 2
[[ "$branch" == main || "$branch" == develop ]] || exit 2
[[ ! -e "$destination" ]] || {
  echo 'El destino ya existe; conserve la entrega anterior.'; exit 2
}
[[ "$(git rev-parse HEAD)" == "$revision" ]] || {
  echo 'El SHA debe ser el commit extraído en esta carpeta'; exit 2
}
[[ -z "$(git status --porcelain)" ]] || {
  echo 'La construcción requiere una copia Git sin cambios'; exit 2
}
phase=$(node -p "require('./package.json').gcsPhase")
[[ "$phase" =~ ^(infraestructura|inventario|web)$ ]] || exit 2
mkdir -p "$destination"
image_ref="gcs-v4-inventario:$revision"
# Un solo manifiesto de imagen: el tar no incluye atestaciones auxiliares.
docker build --provenance=false --build-arg BUILD_SHA="$revision" \
  --build-arg APP_PHASE="$phase" -t "$image_ref" .
printf '%s\n' "$revision" > "$destination/revision.txt"
docker save "$image_ref" | gzip > "$destination/inventario-image.tar.gz"
node scripts/image-identity.js "$destination/inventario-image.tar.gz" "$image_ref" \
  | jq -er '.config_id' > "$destination/image-id.txt"
GCS_DEST="$destination" GCS_SHA="$revision" GCS_BRANCH="$branch" GCS_RUN="$run_id" \
GCS_PHASE="$phase" GCS_IMAGE="$image_ref" node <<'JS'
const fs = require('node:fs');
const e = process.env;
const manifest = { schema: 1,
  repository: e.GITHUB_REPOSITORY || 'LFXAS/gcs-devops-demostracion-2026cii',
  revision: e.GCS_SHA, branch: e.GCS_BRANCH, run_id: Number(e.GCS_RUN),
  phase: e.GCS_PHASE, image_ref: e.GCS_IMAGE,
  image_id: fs.readFileSync(`${e.GCS_DEST}/image-id.txt`, 'utf8').trim() };
fs.writeFileSync(`${e.GCS_DEST}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n');
JS
(cd "$destination" && sha256sum inventario-image.tar.gz image-id.txt \
  revision.txt manifest.json > SHA256SUMS)
node scripts/verify-artifact.js "$destination" "$revision" "$run_id" "$branch"
