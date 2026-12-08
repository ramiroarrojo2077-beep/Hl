#!/usr/bin/env bash
# Compila RAMA AI sin Gradle (Maven Central no es alcanzable en el entorno de
# construcción): kotlinc + javac + d8 + aapt2 + zipalign + apksigner.
#
# Variables:
#   ANDROID_SDK    (def. /opt/android-sdk)
#   KOTLIN_HOME    carpeta de kotlinc (obligatoria, p. ej. kotlinc 2.1.x)
#   RAMA_KEYSTORE  keystore para firmar (si no existe se genera uno propio)
#   RAMA_KS_PASS   contraseña del keystore (def. "rama-ai")
#   NATIVO         ruta de librama_llama.so a empaquetar (def. build/nativo/arm64-v8a/librama_llama.so
#                  si existe, si no app/src/main/jniLibs/arm64-v8a/librama_llama.so)
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ANDROID_SDK:-/opt/android-sdk}"
BT="$SDK/build-tools/35.0.0"
AJ="$SDK/platforms/android-35/android.jar"
: "${KOTLIN_HOME:?definí KOTLIN_HOME con la carpeta de kotlinc}"
KS_STDLIB="$KOTLIN_HOME/lib/kotlin-stdlib.jar"
M="$RAIZ/app/src/main"
B="$RAIZ/build"
KEYSTORE="${RAMA_KEYSTORE:-$B/rama-propia.jks}"
PASS="${RAMA_KS_PASS:-rama-ai}"

VC=$(grep -o 'android:versionCode="[0-9]*"' "$M/AndroidManifest.xml" | grep -o '[0-9]*')
VN=$(grep -o 'android:versionName="[^"]*"' "$M/AndroidManifest.xml" | cut -d'"' -f2)
echo "== RAMA AI $VN ($VC)"

rm -rf "$B/gen" "$B/kcls" "$B/cls" "$B/dex" "$B/stub" "$B/apk"
mkdir -p "$B/gen" "$B/kcls" "$B/cls" "$B/dex" "$B/stub" "$B/apk"

echo "== recursos"
"$BT/aapt2" compile --dir "$M/res" -o "$B/res.zip"
"$BT/aapt2" link -o "$B/apk/base.apk" -I "$AJ" --manifest "$M/AndroidManifest.xml" \
  -A "$M/assets" --java "$B/gen" --min-sdk-version 26 --target-sdk-version 34 \
  --version-code "$VC" --version-name "$VN" "$B/res.zip"

echo "== kotlin"
"$KOTLIN_HOME/bin/kotlinc" -nowarn -jvm-target 17 -no-reflect -no-stdlib -cp "$AJ:$KS_STDLIB" \
  -d "$B/kcls" $(find "$M/kotlin" -name '*.kt') "$M/java" "$B/gen"

echo "== java"
# org.json sin "throws" sólo para compilar: el código descompilado de Kotlin no
# declara excepciones comprobadas. En ejecución se usa el org.json de Android.
javac -nowarn -encoding UTF-8 --release 17 -cp "$AJ" -d "$B/stub" "$RAIZ"/tools/jsonstub/org/json/*.java
javac -nowarn -encoding UTF-8 --release 17 -cp "$B/stub:$AJ:$KS_STDLIB:$B/kcls" -d "$B/cls" \
  $(find "$M/java" "$B/gen" -name '*.java')

echo "== dex"
(cd "$B/kcls" && jar cf "$B/clases.jar" .)
(cd "$B/cls" && jar uf "$B/clases.jar" .)
"$BT/d8" --release --min-api 26 --lib "$AJ" --output "$B/dex" "$B/clases.jar" "$KS_STDLIB"

echo "== empaquetado"
SO="${NATIVO:-}"
if [ -z "$SO" ]; then
  if [ -f "$B/nativo/arm64-v8a/librama_llama.so" ]; then SO="$B/nativo/arm64-v8a/librama_llama.so"
  else SO="$M/jniLibs/arm64-v8a/librama_llama.so"; fi
fi
[ -f "$SO" ] || { echo "falta librama_llama.so ($SO)"; exit 1; }
cp "$B/apk/base.apk" "$B/apk/sin-firmar.apk"
(cd "$B/dex" && zip -q -X "$B/apk/sin-firmar.apk" classes*.dex)
mkdir -p "$B/apk/lib/arm64-v8a"; cp "$SO" "$B/apk/lib/arm64-v8a/librama_llama.so"
(cd "$B/apk" && zip -q -X -0 sin-firmar.apk lib/arm64-v8a/librama_llama.so)
"$BT/zipalign" -P 16 -f 4 "$B/apk/sin-firmar.apk" "$B/apk/alineado.apk"

if [ ! -f "$KEYSTORE" ]; then
  echo "== generando keystore propio en $KEYSTORE"
  keytool -genkeypair -keystore "$KEYSTORE" -storepass "$PASS" -keypass "$PASS" -alias rama \
    -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=RAMA AI" >/dev/null 2>&1
fi
SALIDA="$B/RamaAI-$VN.apk"
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass "pass:$PASS" --ks-key-alias rama \
  --out "$SALIDA" "$B/apk/alineado.apk"
"$BT/apksigner" verify "$SALIDA"
echo "== listo: $SALIDA ($(du -h "$SALIDA" | cut -f1))"
