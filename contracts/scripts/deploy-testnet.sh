#!/usr/bin/env bash
# Deploys deal-terms and dispute-gate to Stellar testnet and prints their addresses.
# Usage: scripts/deploy-testnet.sh <stellar-cli-key-name>
# The key only pays for the deployment. Neither contract has an admin, so it has no say afterwards.
set -euo pipefail

SOURCE=${1:?Give the name of a funded testnet key, from: stellar keys generate NAME --fund --network testnet}
# Circle's USDC on testnet. Set USDC and FEE_TO to deploy a practice copy with a token of your own.
USDC=${USDC:-USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5}
# Trustless Work's testnet fee account: the one its own releases pay (contracts/README.md says how we know).
FEE_TO=${FEE_TO:-GASTGRVMFUXWUDXSWG6NHCZY4BPT43YAA34RUN2C35ISXM4IV4JSWWVP}

cd "$(dirname "$0")/.."
on=(--network testnet --source-account "$SOURCE")
wasm="${CARGO_TARGET_DIR:-target}/wasm32v1-none/release"

scripts/fetch-escrow.sh
stellar contract build
usdc=$(stellar contract id asset --asset "$USDC" --network testnet)
escrow_code=$(stellar contract upload "${on[@]}" --wasm target/trustless-work/escrow.wasm)

# Each contract needs the other's address, so both addresses are worked out before either exists.
salt() { printf 'evra %s %s' "$1" "$(date +%s)" | sha256sum | cut -d' ' -f1; }
terms_salt=$(salt deal-terms) gate_salt=$(salt dispute-gate)
terms=$(stellar contract id wasm "${on[@]}" --salt "$terms_salt")
gate=$(stellar contract id wasm "${on[@]}" --salt "$gate_salt")

stellar contract deploy "${on[@]}" --wasm "$wasm/dispute_gate.wasm" --salt "$gate_salt" -- --deal_terms "$terms"
stellar contract deploy "${on[@]}" --wasm "$wasm/deal_terms.wasm" --salt "$terms_salt" -- \
  --gate "$gate" --fee_to "$FEE_TO" --usdc "$usdc" --escrow_code "$escrow_code"

printf '\ndeal-terms   %s\ndispute-gate %s\nusdc         %s\nescrow code  %s\n' "$terms" "$gate" "$usdc" "$escrow_code"
