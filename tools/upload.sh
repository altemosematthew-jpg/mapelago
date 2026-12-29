#!/bin/bash
# Signs the app and sends it to App Store Connect. It never submits it for review: that stays a decision for a person.
#   ASC_KEY_P8 (the key file's text), ASC_KEY_ID, ASC_ISSUER_ID and APPLE_TEAM_ID have to be set.
#   On GitHub they are the repository's secrets, and a tag such as app-1.0 starts this (see .github/workflows/release.yml).
set -euo pipefail; cd "$(dirname "$0")/.."; : "${ASC_KEY_P8:?}" "${ASC_KEY_ID:?}" "${ASC_ISSUER_ID:?}" "${APPLE_TEAM_ID:?}"; mkdir -p out
K="$(mktemp -d)"; trap 'rm -rf "$K"' EXIT; KEY="$K/AuthKey_$ASC_KEY_ID.p8"; (umask 077; printf '%s\n' "$ASC_KEY_P8" > "$KEY")
BUILD="${BUILD_NUMBER:-$(date -u +%y%m%d%H%M)}"
xcodebuild archive -project Mapelago.xcodeproj -scheme Mapelago -configuration Release -destination "generic/platform=iOS" -archivePath out/Mapelago.xcarchive CURRENT_PROJECT_VERSION="$BUILD" DEVELOPMENT_TEAM="$APPLE_TEAM_ID" CODE_SIGNING_ALLOWED=NO COMPILER_INDEX_STORE_ENABLE=NO | tail -3
cat > out/export.plist <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>method</key><string>app-store-connect</string><key>destination</key><string>upload</string><key>signingStyle</key><string>automatic</string><key>teamID</key><string>$APPLE_TEAM_ID</string><key>uploadSymbols</key><true/><key>manageAppVersionAndBuildNumber</key><false/></dict></plist>
P
xcodebuild -exportArchive -archivePath out/Mapelago.xcarchive -exportOptionsPlist out/export.plist -exportPath out/export -allowProvisioningUpdates -authenticationKeyPath "$KEY" -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID" | tail -5
echo "sent build $BUILD"
