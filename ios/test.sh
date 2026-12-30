#!/bin/bash
# Tests sur simulateur : la page, puis le parcours complet avec une mise à jour au milieu.
# À lancer sur un Mac depuis la racine, après `npm run build`.
set -euo pipefail

root=$PWD
app=com.elprofessorfridg.budgetperso
out=$root/ios/build
captures=$out/captures
mkdir -p "$captures"

(cd ios && xcodegen generate --quiet)

sim=$(xcrun simctl list devices available -j | python3 -c '
import json, sys
found = [d["udid"] for r, l in json.load(sys.stdin)["devices"].items() if "iOS" in r
         for d in l if d["name"].startswith("iPhone")]
print(found[-1])')
xcrun simctl boot "$sim" 2>/dev/null || true
xcrun simctl bootstatus "$sim" -b >/dev/null
xcrun simctl ui "$sim" appearance dark
xcrun simctl list devices | grep "$sim"

# Sans canal : une mise à jour en ligne remplacerait la page qu'on teste.
# build <projet> <scheme> <dossier> <version> <numéro>
build() {
  xcodebuild build-for-testing -quiet -project "$1/ios/BudgetPerso.xcodeproj" -scheme "$2" \
    -destination "id=$sim" -derivedDataPath "$3" MARKETING_VERSION="$4" CURRENT_PROJECT_VERSION="$5" \
    OTA_CHANNEL=
}
run() {
  xcodebuild test-without-building -project ios/BudgetPerso.xcodeproj -scheme "$1" \
    -destination "id=$sim" -derivedDataPath "$out/$1" -parallel-testing-enabled NO \
    -test-timeouts-enabled YES -default-test-execution-time-allowance 600 \
    -resultBundlePath "$out/$1-$(date +%s).xcresult" "${@:2}" 2>&1 |
    grep -vE '^\s+t = |^$' || return 1
}
journey() { TEST_RUNNER_CAPTURES=$captures run UITests "-only-testing:UITests/JourneyTests/$1"; }

version=$(node -p "require('./package.json').version")
build . BudgetPerso "$out/BudgetPerso" "$version" 2
build . UITests "$out/UITests" "$version" 2
new=$out/BudgetPerso/Build/Products/Debug-iphonesimulator/BudgetPerso.app

# En CI, les captures passent aussi par le journal : l'artefact n'est pas lisible de partout.
show() {
  for file in "$captures"/*.png; do
    sips -Z 420 -s format jpeg -s formatOptions 55 "$file" --out "$out/vue.jpg" >/dev/null 2>&1 || continue
    echo "CAPTURE $(basename "$file" .png) $(base64 -i "$out/vue.jpg" | tr -d '\n')"
  done
}
[ -z "${CI:-}" ] || trap show EXIT

# Sans ces deux-là, le test du lieu est sauté.
xcrun simctl install "$sim" "$new"
xcrun simctl privacy "$sim" grant location-always $app || true
xcrun simctl location "$sim" set 50.6366,3.0635 || true

# `ios/test.sh gestes` : seulement les glissés, photographiés en cours de route.
if [ "${1:-}" = gestes ]; then
  (for n in $(seq -w 1 60); do
    xcrun simctl io "$sim" screenshot --type=jpeg "$out/geste.jpg" >/dev/null 2>&1 &&
      sips -Z 300 -s formatOptions 50 "$out/geste.jpg" --out "$captures/geste_$n.png" -s format png >/dev/null 2>&1
    sleep 0.7
  done) &
  camera=$!
  status=0
  journey test5SwipesFromTheMiddle || status=1
  kill $camera 2>/dev/null || true
  exit $status
fi

failed=0
TEST_RUNNER_CAPTURES=$captures run BudgetPerso || failed=1

# L'ancienne version est la dernière release, ou ce même code avant la toute première.
tag=$(git describe --tags --abbrev=0 --match 'v*' --exclude '*-*' HEAD^ 2>/dev/null || true)
if [ -n "$tag" ]; then
  git worktree add --force "$out/old" "$tag"
  (cd "$out/old" && npm run build && cd ios && xcodegen generate --quiet)
  build "$out/old" BudgetPerso "$out/BudgetPerso-old" "${tag#v}" 1
else
  build . BudgetPerso "$out/BudgetPerso-old" 0.0.1 1
fi
old=$out/BudgetPerso-old/Build/Products/Debug-iphonesimulator/BudgetPerso.app

files=$(xcrun simctl get_app_container "$sim" com.apple.DocumentsApp groups |
  awk '/group.com.apple.FileProvider.LocalStorage/ {print $2}')
mkdir -p "$files/File Provider Storage"
cp tests/fixtures/*.csv "$files/File Provider Storage/"

# Son tout premier lancement dépasse le délai de XCTest.
xcrun simctl launch "$sim" com.apple.DocumentsApp >/dev/null || true

installed() { plutil -extract CFBundleVersion raw "$(xcrun simctl get_app_container "$sim" $app)/Info.plist"; }

first() {
  xcrun simctl uninstall "$sim" $app
  xcrun simctl install "$sim" "$old"
  test "$(installed)" = 1
  journey test1ImportFromFilesSurvivesRelaunch
}
# Fichiers et le sélecteur d'Apple se figent parfois : un redémarrage de l'iPhone suffit souvent.
if ! first; then
  xcrun simctl shutdown "$sim"
  xcrun simctl boot "$sim"
  xcrun simctl bootstatus "$sim" -b >/dev/null
  first || failed=1
fi
journey test2CreateCode || failed=1

xcrun simctl install "$sim" "$new"
test "$(installed)" = 2
journey test3CodeStillOpensTheData || failed=1
journey test4ShareFromFiles || failed=1

# Mode avion : le Mac entier perd le réseau, le minuteur le rend quoi qu'il arrive.
if [ -n "${CI:-}" ]; then
  echo 'pass quick on lo0 all
block drop all' | sudo pfctl -q -f - 2>/dev/null
  sudo pfctl -q -e || true
  (sleep 240; sudo pfctl -q -d) >/dev/null 2>&1 &
  offline() { if curl -sm 5 https://github.com >/dev/null; then echo 'réseau encore là' && exit 1; fi; }
  offline
  status=0
  journey test3CodeStillOpensTheData | tee "$out/avion.log" || status=$?
  # iOS refuse parfois de lancer le programme de test : un second essai, seulement si aucun test n'a démarré.
  if [ $status != 0 ] && ! grep -q '^Test Case' "$out/avion.log"; then
    echo 'LANCEMENT REFUSÉ, second essai'
    offline
    status=0
    journey test3CodeStillOpensTheData || status=$?
  fi
  sudo pfctl -q -d || true
  [ $status = 0 ] || failed=1
fi
exit $failed
