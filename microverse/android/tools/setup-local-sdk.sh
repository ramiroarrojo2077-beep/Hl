#!/usr/bin/env bash
# Assembles a minimal Android SDK (platform 35 + build-tools 35.0.0) WITHOUT dl.google.com.
# Only needed in restricted environments (CI containers). With Android Studio / a normal SDK, skip this.
#
# Sources:
#   - Framework classes + resources.arsc: org.robolectric:android-all (Maven Central, Android 15 / API 35)
#   - java.* / javax.* classes: the local JDK (java.base module), for compile-time only
#   - aapt2 / d8 are downloaded by the Android Gradle Plugin from maven.google.com as usual.
set -euo pipefail
SDK="${1:-$HOME/.microverse-android-sdk}"
API=35
AA_VER="15-robolectric-14663667-2"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

PLAT="$SDK/platforms/android-$API"
BT="$SDK/build-tools/35.0.0"
if [[ -f "$PLAT/android.jar" && -f "$BT/package.xml" ]]; then
  echo "SDK already assembled at $SDK"; exit 0
fi
mkdir -p "$PLAT" "$BT"

echo "Downloading android-all $AA_VER from Maven Central..."
curl -fsSL -o "$WORK/aa.jar" "https://repo1.maven.org/maven2/org/robolectric/android-all/$AA_VER/android-all-$AA_VER.jar"

mkdir -p "$WORK/jar"
( cd "$WORK/jar" && unzip -q "$WORK/aa.jar" 'android/*' 'dalvik/*' 'org/json/*' 'org/xmlpull/*' 'org/xml/*' 'org/w3c/*' \
    'resources.arsc' 'AndroidManifest.xml' 'res/*' -x '*.so' || true )

JAVA_HOME_DIR="$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")"
echo "Extracting java.base classes from $JAVA_HOME_DIR..."
mkdir -p "$WORK/jdk"
jimage extract --dir "$WORK/jdk" --include 'regex:/java\.base/(java|javax)/.*' "$JAVA_HOME_DIR/lib/modules"
cp -r "$WORK/jdk/java.base/java" "$WORK/jdk/java.base/javax" "$WORK/jar/" 2>/dev/null || true

( cd "$WORK/jar" && zip -qr "$PLAT/android.jar" . )

# core-lambda-stubs.jar used by AGP for desugaring
mkdir -p "$WORK/stubs/java/lang/invoke"
( cd "$WORK/jdk/java.base" && cp java/lang/invoke/LambdaMetafactory.class java/lang/invoke/LambdaConversionException.class "$WORK/stubs/java/lang/invoke/" )
( cd "$WORK/stubs" && zip -qr "$BT/core-lambda-stubs.jar" . )

NS='xmlns:ns2="http://schemas.android.com/repository/android/common/02" xmlns:ns5="http://schemas.android.com/repository/android/generic/02" xmlns:ns11="http://schemas.android.com/sdk/android/repo/repository2/03" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"'
cat > "$PLAT/package.xml" <<XML
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<ns2:repository $NS><localPackage path="platforms;android-$API" obsolete="false"><type-details xsi:type="ns11:platformDetailsType"><api-level>$API</api-level><codename></codename><base-extension>true</base-extension><layoutlib api="15"/></type-details><revision><major>2</major></revision><display-name>Android SDK Platform $API (assembled)</display-name></localPackage></ns2:repository>
XML
printf 'Pkg.Desc=Android SDK Platform %s\nPkg.Revision=2\nAndroidVersion.ApiLevel=%s\nLayoutlib.Api=15\nLayoutlib.Revision=1\nPlatform.MinToolsRev=22\n' "$API" "$API" > "$PLAT/source.properties"
cp "$WORK/jar/build.prop" "$PLAT/build.prop" 2>/dev/null || printf 'ro.build.version.sdk=%s\nro.build.version.release=15\n' "$API" > "$PLAT/build.prop"

cat > "$BT/package.xml" <<XML
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<ns2:repository $NS><localPackage path="build-tools;35.0.0" obsolete="false"><type-details xsi:type="ns5:genericDetailsType"/><revision><major>35</major><minor>0</minor><micro>0</micro></revision><display-name>Android SDK Build-Tools 35 (assembled)</display-name></localPackage></ns2:repository>
XML
printf 'Pkg.Desc=Android SDK Build-Tools 35\nPkg.Revision=35.0.0\n' > "$BT/source.properties"
# AGP checks these exist; they are not invoked for a plain app build (aapt2/d8 come from Maven).
for t in aapt aidl dexdump zipalign split-select bcc_compat llvm-rs-cc apksigner; do
  printf '#!/bin/sh\necho "%s is not available in the assembled SDK" >&2\nexit 1\n' "$t" > "$BT/$t"; chmod +x "$BT/$t"
done
mkdir -p "$BT/lib" "$BT/renderscript/include" "$BT/renderscript/clang-include"
echo "Assembled SDK at $SDK"
