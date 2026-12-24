#!/bin/bash
# Supprime les pré-releases d'une PR, sauf celle à garder. Usage : ios/drop-previews.sh <PR> [tag]
set -euo pipefail

pr=$1
keep=${2:-}
gh release list --limit 200 --json tagName --jq '.[].tagName' |
  { grep -E "^pr-$pr-[0-9]+$" || true; } |
  while read -r tag; do
    [ "$tag" = "$keep" ] || gh release delete "$tag" --yes --cleanup-tag </dev/null
  done
