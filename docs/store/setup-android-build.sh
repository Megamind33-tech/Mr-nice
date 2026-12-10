#!/bin/bash
# After a fresh clone: restores the Godot engine libraries into godot/android/build/libs
# (too large for git) from Godot 4.3's Android export template, keeping our edited files
# (AndroidManifest.xml, build.gradle, config.gradle, src/app/littlegenius/billing).
set -euo pipefail
cd "$(dirname "$0")/../../godot/android/build"
TPL=${TPL:-"$HOME/.local/share/godot/export_templates/4.3.stable/android_source.zip"}
[ -f "$TPL" ] || { echo "Install Godot 4.3 export templates first (Editor > Manage Export Templates)"; exit 1; }
unzip -q -o "$TPL" 'libs/*'
echo "Android build template libraries restored."
