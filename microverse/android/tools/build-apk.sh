#!/usr/bin/env bash
# Builds an installable, signed MICROVERSE APK without Gradle.
#
#   android/tools/build-apk.sh [--skip-web] [--out path/to/app.apk]
#
# Pipeline: web bundle (Vite) -> aapt (resources + R.java) -> javac (Java 8 bytecode) ->
#           dx/d8 (DEX) -> aapt (package) -> zipalign -> apksigner.
#
# Tools: JDK 17+, Node 20+, and either
#   - an Android SDK (ANDROID_HOME with platforms/android-35 and build-tools), or
#   - Debian/Ubuntu packages: aapt, dalvik-exchange (dx), zipalign, apksigner, android-sdk-platform-23
#     plus android/tools/setup-local-sdk.sh for the API 35 compile classpath.
# Signing: MV_KEYSTORE / MV_KEYSTORE_PASS / MV_KEY_ALIAS / MV_KEY_PASS, else the bundled development key.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANDROID="$(dirname "$HERE")"
ROOT="$(dirname "$ANDROID")"
WEB="$ROOT/web"
APP="$ANDROID/app/src/main"
BUILD="$ANDROID/build/apk"
OUT="$ANDROID/build/microverse.apk"
SKIP_WEB=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --skip-web) SKIP_WEB=1 ;;
    --out) OUT="$2"; shift ;;
    *) echo "unknown option $1" >&2; exit 2 ;;
  esac
  shift
done

say() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
need() { command -v "$1" >/dev/null 2>&1 || { echo "missing tool: $1" >&2; exit 1; }; }

# ------------------------------------------------------------------ toolchain discovery
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
BT=""
if [[ -n "$SDK" && -d "$SDK/build-tools" ]]; then
  BT="$(ls -d "$SDK"/build-tools/* 2>/dev/null | sort -V | tail -1)"
  [[ -x "$BT/aapt" ]] || BT=""
fi
AAPT="${BT:+$BT/aapt}"; AAPT="${AAPT:-aapt}"
ZIPALIGN="${BT:+$BT/zipalign}"; ZIPALIGN="${ZIPALIGN:-zipalign}"
APKSIGNER="${BT:+$BT/apksigner}"; APKSIGNER="${APKSIGNER:-apksigner}"
D8=""; DX=""
if [[ -n "$BT" && -x "$BT/d8" ]]; then D8="$BT/d8";
elif command -v d8 >/dev/null; then D8="d8";
elif command -v dalvik-exchange >/dev/null; then DX="dalvik-exchange";
elif command -v dx >/dev/null; then DX="dx";
else echo "missing dexer: install build-tools (d8) or dalvik-exchange" >&2; exit 1; fi
need "$AAPT"; need "$ZIPALIGN"; need "$APKSIGNER"; need javac; need keytool

# compile classpath (API 35) and the resource table aapt links against
if [[ -n "$SDK" && -f "$SDK/platforms/android-35/android.jar" && -n "$BT" ]]; then
  COMPILE_JAR="$SDK/platforms/android-35/android.jar"
  LINK_JAR="$COMPILE_JAR"
else
  LOCAL_SDK="${MV_LOCAL_SDK:-$HOME/.microverse-android-sdk}"
  "$HERE/setup-local-sdk.sh" "$LOCAL_SDK" >/dev/null
  COMPILE_JAR="$LOCAL_SDK/platforms/android-35/android.jar"
  # Debian's aapt (v1) cannot read the API 35 resource table; API 23 has every attribute we use.
  LINK_JAR="${MV_LINK_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}"
fi
[[ -f "$COMPILE_JAR" ]] || { echo "android.jar (API 35) not found" >&2; exit 1; }
[[ -f "$LINK_JAR" ]] || { echo "android.jar for aapt not found ($LINK_JAR)" >&2; exit 1; }

# ------------------------------------------------------------------ 1. web bundle
if [[ $SKIP_WEB -eq 0 ]]; then
  say "Building the web app"
  need npm
  ( cd "$WEB" && { [[ -d node_modules ]] || npm ci; } && npm run build )
fi
[[ -f "$WEB/dist/index.html" ]] || { echo "web/dist missing: run without --skip-web" >&2; exit 1; }

rm -rf "$BUILD"; mkdir -p "$BUILD"/{gen,classes,assets,dex}
cp -r "$WEB/dist" "$BUILD/assets/www"

# app/build.gradle is the single source of truth for ids, versions and SDK levels
GRADLE="$ANDROID/app/build.gradle"
gv() { sed -nE "s/^[[:space:]]*$1[[:space:]]+\"?([^\"]+)\"?[[:space:]]*$/\1/p" "$GRADLE" | head -1; }
APP_ID="$(gv applicationId)"; MIN_SDK="$(gv minSdk)"; TARGET_SDK="$(gv targetSdk)"
VERSION_CODE="$(gv versionCode)"; VERSION_NAME="$(gv versionName)"
for v in APP_ID MIN_SDK TARGET_SDK VERSION_CODE VERSION_NAME; do [[ -n "${!v}" ]] || { echo "cannot read $v from $GRADLE" >&2; exit 1; }; done
MANIFEST="$BUILD/AndroidManifest.xml"
sed -E "s#<manifest xmlns:android=\"http://schemas.android.com/apk/res/android\">#<manifest xmlns:android=\"http://schemas.android.com/apk/res/android\" package=\"$APP_ID\" android:versionCode=\"$VERSION_CODE\" android:versionName=\"$VERSION_NAME\">\n    <uses-sdk android:minSdkVersion=\"$MIN_SDK\" android:targetSdkVersion=\"$TARGET_SDK\" />#" \
  "$APP/AndroidManifest.xml" > "$MANIFEST"
grep -q "package=\"$APP_ID\"" "$MANIFEST" || { echo "could not stage the manifest" >&2; exit 1; }

# ------------------------------------------------------------------ 2. resources -> R.java
say "Compiling resources"
# --ignore-assets: keep aapt's default filter from dropping bundle files whose names start with "_"
IGNORE='!.svn:!.git:.*:!CVS:!thumbs.db:!picasa.ini:!*.scc:*~'
"$AAPT" package -f -m --auto-add-overlay --ignore-assets "$IGNORE" \
  -J "$BUILD/gen" -M "$MANIFEST" -S "$APP/res" -I "$LINK_JAR"

# ------------------------------------------------------------------ 3. Java -> classes -> DEX
say "Compiling Java"
find "$APP/java" "$BUILD/gen" -name '*.java' > "$BUILD/sources.txt"
javac -J-Xmx1g -encoding UTF-8 -source 8 -target 8 -Xlint:-options -nowarn \
  -bootclasspath "$COMPILE_JAR" -d "$BUILD/classes" @"$BUILD/sources.txt"

say "Dexing"
if [[ -n "$D8" ]]; then
  "$D8" --release --min-api "$MIN_SDK" --lib "$COMPILE_JAR" --output "$BUILD/dex" $(find "$BUILD/classes" -name '*.class')
else
  "$DX" --dex --min-sdk-version="$MIN_SDK" --output="$BUILD/dex/classes.dex" "$BUILD/classes"
fi

# ------------------------------------------------------------------ 4. package, align, sign
say "Packaging"
UNSIGNED="$BUILD/unaligned.apk"
"$AAPT" package -f --auto-add-overlay --ignore-assets "$IGNORE" \
  -M "$MANIFEST" -S "$APP/res" -A "$BUILD/assets" -0 jpg -0 png -0 woff -0 woff2 -I "$LINK_JAR" -F "$UNSIGNED"
( cd "$BUILD/dex" && "$AAPT" add "$UNSIGNED" classes.dex >/dev/null )
"$ZIPALIGN" -f -p 4 "$UNSIGNED" "$BUILD/aligned.apk"

KS="${MV_KEYSTORE:-$ANDROID/keystore/microverse-dev.jks}"
KS_PASS="${MV_KEYSTORE_PASS:-microverse-dev}"
KEY_ALIAS="${MV_KEY_ALIAS:-microverse}"
KEY_PASS="${MV_KEY_PASS:-$KS_PASS}"
if [[ ! -f "$KS" ]]; then
  say "Creating development signing key ($KS)"
  mkdir -p "$(dirname "$KS")"
  keytool -genkeypair -keystore "$KS" -storepass "$KS_PASS" -keypass "$KEY_PASS" -alias "$KEY_ALIAS" \
    -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=MICROVERSE development, O=MICROVERSE" >/dev/null 2>&1
fi
say "Signing"
mkdir -p "$(dirname "$OUT")"
"$APKSIGNER" sign --ks "$KS" --ks-pass "pass:$KS_PASS" --ks-key-alias "$KEY_ALIAS" --key-pass "pass:$KEY_PASS" \
  --min-sdk-version "$MIN_SDK" --out "$OUT" "$BUILD/aligned.apk"
"$APKSIGNER" verify --min-sdk-version "$MIN_SDK" "$OUT"
rm -f "$OUT.idsig"

say "Done"
"$AAPT" dump badging "$OUT" 2>/dev/null | grep -E "^(package|sdkVersion|targetSdkVersion|application-label:|uses-permission)" || true
ls -lh "$OUT"
