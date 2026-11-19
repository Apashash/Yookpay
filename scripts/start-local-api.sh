#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export YOOKPAY_LOCAL_DB_SOCKET="$ROOT/.local/mysql/mysql.sock"
for ((i=0; i<90; i++)); do
  if [[ -f "$ROOT/.local/mysql/schema-initialized" ]] &&
    mariadb --no-defaults --socket="$YOOKPAY_LOCAL_DB_SOCKET" -u root yookpay_dev -e "SELECT 1" >/dev/null 2>&1; then
    cd "$ROOT"
    export PORT=8080
    export NODE_ENV=development
    pnpm --filter @workspace/api-server run build
    exec pnpm --filter @workspace/api-server run start
  fi
  sleep 1
done
echo "Local MariaDB unavailable. Start the Local development database workflow."
exit 1
