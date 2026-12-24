#!/bin/bash
# Met à jour altstore.json sur la branche principale.
# Usage : ios/source.sh <branche> <message> <arguments de altstore.mjs>
set -euo pipefail

branch=$1
message=$2
shift 2
tree=$(mktemp -d)
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'

# Deux PR peuvent publier en même temps : on repart à chaque fois du fichier en ligne.
for attempt in 1 2 3 4 5; do
  git fetch --quiet --depth 1 origin "$branch"
  git worktree add --quiet --force --detach "$tree/$attempt" FETCH_HEAD
  node ios/altstore.mjs "$tree/$attempt/altstore.json" "$@"
  git -C "$tree/$attempt" add altstore.json
  if git -C "$tree/$attempt" diff --cached --quiet; then exit 0; fi
  git -C "$tree/$attempt" commit --quiet -m "$message"
  # Un push fait avec GITHUB_TOKEN ne relance aucun workflow.
  if git -C "$tree/$attempt" push origin "HEAD:refs/heads/$branch"; then exit 0; fi
  sleep $((attempt * 2))
done
exit 1
