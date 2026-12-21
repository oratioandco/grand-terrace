#!/bin/sh
set -eu
cd "$(dirname "$0")/../game"
npm test
npm run offline
