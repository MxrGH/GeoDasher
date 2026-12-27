#!/bin/sh
# Compiles engine/engine.c and embeds the WebAssembly in js/wasm.js (so the game also runs from file://).
set -e
cd "$(dirname "$0")/.."
out=$(mktemp)
clang --target=wasm32 -O2 -nostdlib -ffreestanding -Wall -Wl,--no-entry -o "$out" engine/engine.c
{ echo "// Built from engine/engine.c by tools/build-engine.sh. Do not edit."
  printf "(typeof globalThis !== 'undefined' ? globalThis : this).GD_WASM = '%s';\n" "$(base64 -w0 "$out")"; } > js/wasm.js
rm "$out"
