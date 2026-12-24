#!/bin/bash
# Compile l'app et range l'IPA non signé dans ios/build. Usage : ios/package.sh <version> <numéro> [PR]
# Avec un numéro de PR, c'est une autre app : ses données ne touchent pas celles de la vraie.
set -euo pipefail

version=$1
number=$2
pr=${3:-}
other=()
[ -z "$pr" ] || other=("APP_NAME=Budget PR $pr" "PRODUCT_BUNDLE_IDENTIFIER=com.elprofessorfridg.budgetperso.pr$pr" "OTA_CHANNEL=pr$pr")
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
(cd "$out" && zip -qry "$ipa" Payload)

lipo "$out/Payload/BudgetPerso.app/BudgetPerso" -verify_arch arm64
unzip -l "$ipa"
