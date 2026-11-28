#!/usr/bin/env bash
set -euo pipefail
configure() {
  environment=$1; port=${2:-}; namespace=${GCS_NAMESPACE:-gcs-v4}
  [[ "$namespace" =~ ^[a-z][a-z0-9-]{0,39}$ ]] || exit 2
  case "$environment" in
    staging) name="$namespace-staging"; port=${port:-3001} ;;
    production) name="$namespace-prod"; port=${port:-3002} ;;
    *) echo 'Entorno inválido'; exit 2 ;;
  esac
  [[ "$port" =~ ^[0-9]+$ ]] && ((port >= 1024 && port <= 65535)) || exit 2
  state_root=${GCS_STATE_DIR:-"$HOME/.local/state/gcs-v4/$namespace"}
  mkdir -p "$state_root/$environment"
  state="$state_root/$environment"
  exec 9>"$state_root/deployment.lock"
  flock -w 60 9 || { echo 'Existe otra operación de entrega'; exit 1; }
}
owned() {
  [[ "$(docker inspect "$1" --format '{{index .Config.Labels "ug.gcs.namespace"}}')" == "$namespace" \
    && "$(docker inspect "$1" --format '{{index .Config.Labels "ug.gcs.environment"}}')" == "$environment" ]]
}
run_image() {
  local container=$1 image=$2 sha=$3 phase=$4 mapped=$5
  docker run -d --name "$container" \
    --label "ug.gcs.namespace=$namespace" --label "ug.gcs.environment=$environment" \
    --read-only --tmpfs /tmp:rw,noexec,nosuid,size=16m --cap-drop ALL \
    --security-opt no-new-privileges --memory 192m --cpus 1 \
    -p "127.0.0.1:$mapped:3000" "$image" >/dev/null
}
probe() {
  local container=$1 sha=$2 phase=$3 published
  published=$(docker port "$container" 3000/tcp | sed -n 's/^127.0.0.1://p')
  [[ "$published" =~ ^[0-9]+$ ]]
  bash scripts/smoke.sh "http://127.0.0.1:$published" "$sha" "$phase"
}
activate() {
  local manifest=$1 image sha phase old='' oldsha='' oldphase=''
  image=$(jq -er '.runtime_image_id // .image_id' "$manifest"); sha=$(jq -er '.revision' "$manifest")
  phase=$(jq -er '.phase' "$manifest")
  actual_revision=$(docker image inspect "$image" \
    --format '{{index .Config.Labels "org.opencontainers.image.revision"}}')
  [[ "$actual_revision" == "$sha" ]]
  if docker inspect "$name" >/dev/null 2>&1; then
    owned "$name" || { echo 'El nombre pertenece a otro recurso; no se modifica'; exit 1; }
    [[ -s "$state/current.json" ]] || { echo 'Falta el recibo actual; detenerse y revisar'; exit 1; }
    [[ "$(docker port "$name" 3000/tcp)" == "127.0.0.1:$port" ]] || {
      echo 'El puerto actual difiere del solicitado; no se modifica'; exit 1
    }
    old=$(docker inspect "$name" --format '{{.Image}}')
    jq -e --arg actual "$old" \
      '.image_id==$actual or .runtime_image_id==$actual' \
      "$state/current.json" >/dev/null || { echo 'La imagen actual difiere del recibo'; exit 1; }
    oldsha=$(jq -r '.revision' "$state/current.json"); oldphase=$(jq -r '.phase' "$state/current.json")
  fi
  candidate="$name-candidate-$$"
  if docker inspect "$candidate" >/dev/null 2>&1; then
    echo 'Existe un candidato con ese nombre; no se modifica'; return 1
  fi
  cleanup() {
    if docker inspect "$candidate" >/dev/null 2>&1 && owned "$candidate"; then
      docker rm -f "$candidate" >/dev/null 2>&1 || true
    fi
  }
  trap cleanup EXIT
  run_image "$candidate" "$image" "$sha" "$phase" ''
  probe "$candidate" "$sha" "$phase"
  docker rm -f "$candidate" >/dev/null
  if [[ -n "$old" ]]; then docker rm -f "$name" >/dev/null; fi
  if run_image "$name" "$image" "$sha" "$phase" "$port" && probe "$name" "$sha" "$phase"; then
    [[ ! -f "$state/current.json" ]] || cp "$state/current.json" "$state/previous.json"
    cp "$manifest" "$state/current.json.tmp"; mv "$state/current.json.tmp" "$state/current.json"
    printf 'Entrega correcta: %s %s http://127.0.0.1:%s\n' "$environment" "$sha" "$port"
  else
    docker rm -f "$name" >/dev/null 2>&1 || true
    if [[ -n "$old" ]] && run_image "$name" "$old" "$oldsha" "$oldphase" "$port" \
      && probe "$name" "$oldsha" "$oldphase"; then
      echo 'La entrega falló; revisión anterior restaurada y comprobada.' >&2
    else
      echo 'La entrega falló; recuperación NO comprobada. Revisar estado y logs.' >&2
    fi
    return 1
  fi
}
