#!/bin/bash
# Compile l'app et range l'IPA non signé dans ios/build. Usage : ios/package.sh <version> <numéro> [PR]
# Avec un numéro de PR, c'est une autre app : ses données ne touchent pas celles de la vraie.
set -euo pipefail

version=$1
number=$2
pr=${3:-}
id=com.elprofessorfridg.budgetperso${pr:+.pr$pr}
other=()
[ -z "$pr" ] || other=("APP_NAME=Budget PR $pr" "APP_ID=$id" "OTA_CHANNEL=pr$pr")
out=$PWD/ios/build
ipa=$out/BudgetPerso-$version.ipa

(cd ios && xcodegen generate --quiet)
xcodebuild build -quiet -project ios/BudgetPerso.xcodeproj -scheme BudgetPerso \
  -configuration Release -sdk iphoneos -destination generic/platform=iOS \
  -derivedDataPath "$out/release" CODE_SIGNING_ALLOWED=NO \
  MARKETING_VERSION="$version" CURRENT_PROJECT_VERSION="$number" ${other[@]+"${other[@]}"}

rm -rf "$out/Payload" "$ipa"
mkdir -p "$out/Payload"
cp -R "$out/release/Build/Products/Release-iphoneos/BudgetPerso.app" "$out/Payload/"
# Sans certificat : cette signature-là ne prouve rien, elle dit à AltStore et KSign que l'app et
# ses widgets partagent un groupe.
app=$out/Payload/BudgetPerso.app
rights=$out/groupe.plist
plutil -create xml1 "$rights"
/usr/libexec/PlistBuddy -c 'Add :com.apple.security.application-groups array' \
  -c "Add :com.apple.security.application-groups:0 string group.$id" "$rights"
for bundle in "$app/PlugIns/Widgets.appex" "$app"; do
  codesign --force --sign - --entitlements "$rights" "$bundle"
done
(cd "$out" && zip -qry "$ipa" Payload)

lipo "$out/Payload/BudgetPerso.app/BudgetPerso" -verify_arch arm64
unzip -l "$ipa"
