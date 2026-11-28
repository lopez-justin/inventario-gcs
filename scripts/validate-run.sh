#!/usr/bin/env bash
set -euo pipefail
[[ $# == 2 && "$1" =~ ^[1-9][0-9]*$ && "$2" =~ ^[0-9a-f]{40}$ ]] || exit 2
: "${GITHUB_REPOSITORY:?Ejecutar desde GitHub Actions}" "${GH_TOKEN:?Token automático requerido}"
workflow=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/ci.yml" --jq .id)
gh api "repos/$GITHUB_REPOSITORY/actions/runs/$1" \
  | jq -e --arg sha "$2" --arg repo "$GITHUB_REPOSITORY" --argjson workflow "$workflow" \
    '.event=="push" and .head_branch=="main" and .head_sha==$sha
      and .status=="completed" and .conclusion=="success"
      and .workflow_id==$workflow and .repository.full_name==$repo
      and .head_repository.full_name==$repo' >/dev/null
printf 'Run de main aprobado: %s %s\n' "$1" "$2"
