#!/usr/bin/env bash
set -euo pipefail

project=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
sdk=${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK path}
tools="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-35/android.jar"
release=$(node -p "require('$project/public/release.json').version")
target=${1:-"$project/public/t/$release/Chaprah-$release.apk"}
temporary=$(mktemp -d)
trap 'rm -rf -- "$temporary"' EXIT
cd "$project"

mkdir -p "$temporary/classes" "$temporary/dex" "$temporary/assets/t/$release"
cp "public/t/$release/"{index.html,model.js,storage.js,app.js,style.css,catalog.json} "$temporary/assets/t/$release/"
for module in desk.js appearance.js; do
  if [[ -f "public/t/$release/$module" ]]; then cp "public/t/$release/$module" "$temporary/assets/t/$release/"; fi
done
mkdir -p "$temporary/assets/t/$release/assets"
cp "public/t/$release/assets/"{Sahel.woff2,Sahel-Bold.woff2,Sahel-LICENSE.txt} "$temporary/assets/t/$release/assets/"
if [[ -f "public/t/$release/assets/press.webp" ]]; then cp "public/t/$release/assets/press.webp" "$temporary/assets/t/$release/assets/"; fi
if [[ -f "public/t/$release/assets/Vazirmatn.woff2" ]]; then
  cp "public/t/$release/assets/"{Vazirmatn.woff2,Vazirmatn-OFL.txt} "$temporary/assets/t/$release/assets/"
fi
"$tools/aapt" package -f -M android/AndroidManifest.xml -S android/res -A "$temporary/assets" -I "$platform" -F "$temporary/unsigned.apk"
java -m jdk.compiler/com.sun.tools.javac.Main -Xlint:-options -source 8 -target 8 -classpath "$platform" -d "$temporary/classes" android/src/MainActivity.java
java -m jdk.jartool/sun.tools.jar.Main cf "$temporary/classes.jar" -C "$temporary/classes" .
"$tools/d8" --min-api 26 --lib "$platform" --output "$temporary/dex" "$temporary/classes.jar"
(cd "$temporary/dex" && "$tools/aapt" add "$temporary/unsigned.apk" classes.dex)
"$tools/zipalign" -f -p 4 "$temporary/unsigned.apk" "$temporary/aligned.apk"
if [[ -z "${CHAPRAH_ANDROID_KEYSTORE:-}" ]]; then
  cp "$temporary/aligned.apk" "$target"
  echo 'Unsigned Android package created.'
  exit 0
fi
: "${CHAPRAH_ANDROID_KEY_PASSWORD:?Set the signing store password}"
export CHAPRAH_ANDROID_KEY_PASSWORD
"$tools/apksigner" sign --ks "$CHAPRAH_ANDROID_KEYSTORE" --ks-key-alias chaprah --ks-pass env:CHAPRAH_ANDROID_KEY_PASSWORD --out "$target" "$temporary/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$target"
