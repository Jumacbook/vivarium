#!/bin/sh
# Compiles the wallpaper's engine for the page, and takes its shaders: ./build.sh [FOLDER OF THE OMARCHY VERSION]
set -eu
cd "$(dirname "$0")"
from=${1:-../vivarium-omarchy}
[ -f "$from/shaders/gel.frag" ] || { echo "no Omarchy version in $from: clone https://github.com/Jumacbook/vivarium-omarchy there" >&2; exit 1; }
export PATH="$PATH:$HOME/.blood/bin"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp "$from"/*.blood "$work/"
rm -f "$work"/*_tests.blood
cp engine/*.blood "$work/"
[ -x /opt/homebrew/opt/llvm/bin/clang ] && export BLOOD_CC="${BLOOD_CC:-/opt/homebrew/opt/llvm/bin/clang}"
[ -x /opt/homebrew/opt/lld/bin/wasm-ld ] && export BLOOD_WASM_LD="${BLOOD_WASM_LD:-/opt/homebrew/opt/lld/bin/wasm-ld}"
(cd "$work" && blood build vivarium.web_root --release --opt 3 --emit cdylib --target wasm32-unknown-unknown -o engine.wasm)
mv "$work/engine.wasm" engine.wasm
chmod 644 engine.wasm
mkdir -p shaders
cp "$from"/shaders/* shaders/
echo "engine.wasm: $(wc -c < engine.wasm) bytes"
