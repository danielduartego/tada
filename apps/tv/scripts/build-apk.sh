#!/usr/bin/env bash
# Builds the Fire TV APK: web build -> cap sync -> gradle assembleRelease (JDK 21).
# Output: dist-apk/TaDa-<version>-firetv.apk. Set TADA_TV_URL to load a hosted/dev URL.
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('./package.json').version")
npm run build
npx cap sync android
(cd android && JAVA_HOME="$(/usr/libexec/java_home -v 21)" ./gradlew assembleRelease -q)
mkdir -p dist-apk
APK=android/app/build/outputs/apk/release/app-release.apk
[ -f "$APK" ] || APK=android/app/build/outputs/apk/release/app-release-unsigned.apk
cp "$APK" "dist-apk/TaDa-$VERSION-firetv.apk"
echo "Built dist-apk/TaDa-$VERSION-firetv.apk"
