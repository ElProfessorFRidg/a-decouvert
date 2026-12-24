#!/bin/bash
# Compile l'app et range l'IPA non signé dans ios/build. Usage : ios/package.sh <version> <numéro>
set -euo pipefail

version=$1
number=$2
out=$PWD/ios/build
ipa=$out/BudgetPerso-$version.ipa

(cd ios && xcodegen generate --quiet)
xcodebuild build -quiet -project ios/BudgetPerso.xcodeproj -scheme BudgetPerso \
  -configuration Release -sdk iphoneos -destination generic/platform=iOS \
  -derivedDataPath "$out/release" CODE_SIGNING_ALLOWED=NO \
  MARKETING_VERSION="$version" CURRENT_PROJECT_VERSION="$number"

rm -rf "$out/Payload" "$ipa"
mkdir -p "$out/Payload"
cp -R "$out/release/Build/Products/Release-iphoneos/BudgetPerso.app" "$out/Payload/"
(cd "$out" && zip -qry "$ipa" Payload)

lipo "$out/Payload/BudgetPerso.app/BudgetPerso" -verify_arch arm64
unzip -l "$ipa"
