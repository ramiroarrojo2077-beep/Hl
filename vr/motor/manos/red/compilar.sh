#!/usr/bin/env bash
# Necesita clang y lld (apt-get install clang lld).
set -euo pipefail
cd "$(dirname "$0")"
clang --target=wasm32 -O3 -msimd128 -ffast-math -mbulk-memory -nostdlib -Wl,--no-entry -Wl,--strip-all -o red.wasm red.c
ls -l red.wasm
