#!/bin/bash
# Builds the signed Google Play App Bundle (.aab).
# Needs: Godot 4.3 (+ Android export templates, "android/build" is already in the repo),
#        JDK 17, Android SDK with platform 35 + build-tools 35.0.0, configured in Godot editor settings.
# Set these three variables (never commit the password):
#   export LG_KEYSTORE=/path/to/little-genius-upload.keystore
#   export LG_KEY_ALIAS=upload
#   export LG_KEY_PASSWORD=...        (from KEY-INFO.txt)
# Optional: GODOT=/path/to/godot (default: godot on PATH)
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${LG_KEYSTORE:?set LG_KEYSTORE}" "${LG_KEY_ALIAS:?set LG_KEY_ALIAS}" "${LG_KEY_PASSWORD:?set LG_KEY_PASSWORD}"
GODOT=${GODOT:-godot}
node content-src/build.mjs
export GODOT_ANDROID_KEYSTORE_RELEASE_PATH="$LG_KEYSTORE" GODOT_ANDROID_KEYSTORE_RELEASE_USER="$LG_KEY_ALIAS" GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD="$LG_KEY_PASSWORD"
"$GODOT" --headless --path godot --import --quit
mkdir -p dist
"$GODOT" --headless --path godot --export-release Android "$PWD/dist/little-genius-release.aab"
jarsigner -verify dist/little-genius-release.aab
echo "Built dist/little-genius-release.aab"
