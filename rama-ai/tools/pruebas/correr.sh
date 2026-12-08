#!/usr/bin/env bash
# Corre tools/pruebas/PruebasPuras.kt en la JVM contra las clases ya compiladas
# por tools/build.sh (build/kcls y build/cls). android.jar sólo como stub: las
# pruebas no tocan APIs de Android.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
: "${KOTLIN_HOME:?definí KOTLIN_HOME}"
AJ="${ANDROID_SDK:-/opt/android-sdk}/platforms/android-35/android.jar"
B="$RAIZ/build"; O="$B/pruebas"; rm -rf "$O"; mkdir -p "$O"
CP="$B/kcls:$B/cls:$KOTLIN_HOME/lib/kotlin-stdlib.jar"
"$KOTLIN_HOME/bin/kotlinc" -nowarn -jvm-target 17 -cp "$CP:$AJ" -d "$O" "$RAIZ/tools/pruebas/PruebasPuras.kt"
# org.json real no hace falta; android.jar al final para que sus stubs no tapen nada
java -cp "$O:$CP:$AJ" PruebasPurasKt
