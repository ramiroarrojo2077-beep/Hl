#!/usr/bin/env bash
# Arma build/mirador-vr.apk. Necesita Node 22+, un JDK 17+ y, en Debian/Ubuntu:
#   apt-get install aapt apksigner zipalign
# Si tenés el SDK de Android, podés usar su android.jar: ANDROID_JAR=/ruta/android.jar ./construir.sh
set -euo pipefail
cd "$(dirname "$0")"

VERSION=13-robolectric-9030017
SHA1=6f1de3639fb19379abaa68b9f29d10cd6653047f
JAR="${ANDROID_JAR:-build/android-all-$VERSION.jar}"
mkdir -p build
if [ ! -f "$JAR" ]; then
  echo "Bajando las clases de Android 13 (180 MB, una sola vez)…"
  curl -fsSL -o "$JAR.parcial" "https://maven-central.storage-download.googleapis.com/maven2/org/robolectric/android-all/$VERSION/android-all-$VERSION.jar"
  echo "$SHA1  $JAR.parcial" | sha1sum -c --quiet
  mv "$JAR.parcial" "$JAR"
fi

# D8 es el conversor oficial a código de Android. El viejo "dx" de Ubuntu no sirve: deja las lambdas
# de Java sin traducir y la app se cae al abrirse.
D8=build/r8-8.7.18.jar
if [ ! -f "$D8" ]; then
  curl -fsSL -o "$D8.parcial" https://storage.googleapis.com/r8-releases/raw/8.7.18/r8lib.jar
  echo "58366f77067207c39a17d469de7b05701d2877212a9c55201bcb0af43e59e903  $D8.parcial" | sha256sum -c --quiet
  mv "$D8.parcial" "$D8"
fi

[ -d node_modules ] || npm ci
npx tsc
rm -rf build/apk
mkdir -p build/apk/{clases,assets}
node construir.mjs build/apk/assets/web

aapt2 compile --dir android/res -o build/apk/res.zip
aapt2 link -I "$JAR" --manifest android/AndroidManifest.xml -A build/apk/assets \
  --min-sdk-version 26 --target-sdk-version 34 -o build/apk/base.apk build/apk/res.zip
javac --release 8 -Xlint:-options -encoding UTF-8 -cp "$JAR" -d build/apk/clases android/java/ar/mirador/vr/*.java
java -cp "$D8" com.android.tools.r8.D8 --release --min-api 26 --lib "$JAR" --output build/apk \
  $(find build/apk/clases -name '*.class')
if grep -qaE 'LambdaMetafactory|StringConcatFactory' build/apk/classes.dex; then
  echo "classes.dex usa clases que Android no tiene: la app se caería al abrirse." >&2
  exit 1
fi
(cd build/apk && zip -q -X base.apk classes.dex)

zipalign -f -p 4 build/apk/base.apk build/apk/alineada.apk
# Firma de desarrollo (no es secreta): sirve para que cada versión nueva se instale encima de la anterior.
apksigner sign --ks android/desarrollo.keystore --ks-pass pass:android --key-pass pass:android \
  --out build/mirador-vr.apk build/apk/alineada.apk
apksigner verify --min-sdk-version 26 build/mirador-vr.apk
ls -lh build/mirador-vr.apk
