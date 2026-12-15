#!/usr/bin/env bash
# Builds Trustless Work's single-release escrow at a pinned commit into target/trustless-work/escrow.wasm.
# The Deal Terms contract imports that file for the escrow's interface, and its tests run against it.
# We build it from source instead of committing it: it is their code, and the pin is the review point.
set -euo pipefail

REPO=https://github.com/Trustless-Work/Trustless-Work-Smart-Escrow
COMMIT=ec4182547a0258d4f81694fa596ab90c11a06bd0

out="$(cd "$(dirname "$0")/.." && pwd)/target/trustless-work"
[ -f "$out/escrow.wasm" ] && [ "$(cat "$out/COMMIT" 2>/dev/null)" = "$COMMIT" ] && exit 0

rm -rf "$out" && mkdir -p "$out/src"
git -C "$out/src" init -q
git -C "$out/src" fetch -q --depth 1 "$REPO" "$COMMIT"
git -C "$out/src" checkout -q FETCH_HEAD
(cd "$out/src" && stellar contract build)
cp "$out/src/target/wasm32v1-none/release/escrow.wasm" "$out/escrow.wasm"
echo "$COMMIT" > "$out/COMMIT"
