#!/usr/bin/env bash
# Build the offline web game and copy it into the iOS shell (ios/App/Web, not in git).
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ -d game/node_modules ]] || (cd game && npm ci --no-audit --no-fund)
./scripts/check.sh
rm -rf ios/App/Web && mkdir -p ios/App/Web
cp game/pages/index.html ios/App/Web/index.html
