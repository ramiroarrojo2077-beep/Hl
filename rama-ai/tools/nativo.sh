#!/usr/bin/env bash
# Compila el motor nativo (llama.cpp + JNI de RAMA) con el NDK y deja las .so sin
# símbolos en build/nativo/<ABI>, listas para tools/build.sh.
#   ABI          arm64-v8a (def.) o x86_64
#   LLAMA_DIR    fuente de llama.cpp (obligatoria; probado con b13085)
#   ANDROID_SDK  (def. /opt/android-sdk) · NDK (def. el 27.2.12479018 del SDK)
#   OBJ          carpeta de compilación (def. build/nativo-obj)
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ANDROID_SDK:-/opt/android-sdk}"
NDK="${NDK:-$SDK/ndk/27.2.12479018}"
: "${LLAMA_DIR:?definí LLAMA_DIR con la fuente de llama.cpp}"
ABI="${ABI:-arm64-v8a}"
OBJ="${OBJ:-$RAIZ/build/nativo-obj-$ABI}"
SAL="$RAIZ/build/nativo/$ABI"
cmake -S "$RAIZ/app/src/main/cpp" -B "$OBJ" -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_TOOLCHAIN_FILE="$NDK/build/cmake/android.toolchain.cmake" \
  -DANDROID_ABI="$ABI" -DANDROID_PLATFORM=android-26 -DLLAMA_DIR="$LLAMA_DIR"
cmake --build "$OBJ" -j"$(nproc)"
rm -rf "$SAL"; mkdir -p "$SAL"
STRIP="$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-strip"
for f in "$OBJ"/librama_llama.so "$OBJ"/bin/*.so; do "$STRIP" --strip-unneeded -o "$SAL/$(basename "$f")" "$f"; done
ls -la "$SAL"
