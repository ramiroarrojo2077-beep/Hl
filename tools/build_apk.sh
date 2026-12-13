#!/bin/bash
# Compila THE DEEP para Android: regenera datos, exporta el APK sin firmar con Godot
# y lo firma (esquemas v1 + v2) con tools/apksign.py.
#
# Variables:
#   GODOT      ruta al binario de Godot 4.4.1 (con plantillas de exportación instaladas)
#   KEYSTORE   almacén PKCS#12 con la clave de firma
#   KS_PASS    contraseña del almacén      KS_ALIAS  alias de la clave (por defecto: thedeep)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GODOT="${GODOT:-godot}"
KS_ALIAS="${KS_ALIAS:-thedeep}"
: "${KEYSTORE:?Define KEYSTORE con la ruta del almacén de claves}"
: "${KS_PASS:?Define KS_PASS con la contraseña del almacén}"

cd "$ROOT/tools/data"
python3 make_maps.py
python3 make_story.py

# validación de datos: si hay errores no se exporta
python3 "$ROOT/tools/validate.py"

mkdir -p "$ROOT/build"
cd "$ROOT/the_deep"
"$GODOT" --headless --import >/dev/null 2>&1 || true
"$GODOT" --headless --export-release "Android" "$ROOT/build/the_deep-unsigned.apk"
python3 "$ROOT/tools/apksign.py" "$ROOT/build/the_deep-unsigned.apk" "$ROOT/build/THE_DEEP.apk" "$KEYSTORE" "$KS_PASS" "$KS_ALIAS"
rm -f "$ROOT/build/the_deep-unsigned.apk"
echo "APK listo: $ROOT/build/THE_DEEP.apk"
