#!/bin/bash
# Publie des fichiers sur une branche tenue par GitHub Actions, créée si besoin.
# Usage : ios/push.sh <branche> <message> <commande…>, où {} est le dossier de la branche.
set -euo pipefail

branch=$1
message=$2
shift 2
tree=$(mktemp -d)
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'

# Deux PR peuvent publier en même temps : on repart à chaque fois de la branche en ligne.
for attempt in 1 2 3 4 5; do
  dir=$tree/$attempt
  if [ -n "$(git ls-remote --heads origin "$branch")" ]; then
    git fetch --quiet --depth 1 origin "$branch"
    git worktree add --quiet --force --detach "$dir" FETCH_HEAD
  else
    empty=$(git commit-tree -m "Début de $branch" "$(git hash-object -t tree /dev/null)")
    git worktree add --quiet --force --detach "$dir" "$empty"
  fi
  "${@//\{\}/$dir}"
  git -C "$dir" add --all
  if git -C "$dir" diff --cached --quiet; then exit 0; fi
  git -C "$dir" commit --quiet -m "$message"
  # Un push fait avec GITHUB_TOKEN ne relance aucun workflow.
  if git -C "$dir" push origin "HEAD:refs/heads/$branch"; then exit 0; fi
  sleep $((attempt * 2))
done
exit 1
