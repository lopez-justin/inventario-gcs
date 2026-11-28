#!/usr/bin/env bash
set -euo pipefail
[[ $# == 3 ]] || exit 2
[[ "$1" == pull_request ]] || exit 0
case "$2" in
  main) [[ "$3" == develop ]] || {
    echo 'Un PR a main debe proceder de develop'; exit 1
  }
  : "${GITHUB_EVENT_PATH:?Falta el evento de GitHub}"
  jq -e '.pull_request.head.repo.full_name == .repository.full_name' \
    "$GITHUB_EVENT_PATH" >/dev/null
  ;;
  develop) [[ "$3" == feature/* || "$3" == fix/* || "$3" == docs/* \
    || "$3" == chore/* || "$3" == main ]] || {
    echo 'Un PR a develop debe proceder de feature/fix/docs/chore o main'; exit 1
  } ;;
  *) echo 'Base de PR no admitida'; exit 1 ;;
esac
