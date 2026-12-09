#!/usr/bin/env bash
# Builds the APK and sideloads it to the Fire TV over adb. Set FIRETV=<ip> (required).
set -euo pipefail
cd "$(dirname "$0")/.."
FIRETV="${FIRETV:?Set FIRETV to the Fire TV's IP address, e.g. FIRETV=<ip> npm run tv:install}"
ADB="$HOME/Library/Android/sdk/platform-tools/adb"
VERSION=$(node -p "require('./package.json').version")
bash scripts/build-apk.sh
"$ADB" connect "$FIRETV:5555"
"$ADB" -s "$FIRETV:5555" install -r "dist-apk/TaDa-$VERSION-firetv.apk"
