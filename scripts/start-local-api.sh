#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
export PORT="${PORT:-8080}"
export NODE_ENV="${NODE_ENV:-development}"
pnpm --filter @workspace/api-server run build
exec pnpm --filter @workspace/api-server run start
