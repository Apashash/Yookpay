#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA="$ROOT/.local/mysql"
SOCKET="$DATA/mysql.sock"
mkdir -p "$DATA"
chmod 700 "$DATA"
if [[ ! -d "$DATA/mysql" ]]; then
  mariadb-install-db --no-defaults --datadir="$DATA" \
    --auth-root-authentication-method=normal > "$DATA/install.log" 2>&1
fi
mariadbd --no-defaults --datadir="$DATA" --socket="$SOCKET" \
  --pid-file="$DATA/mysql.pid" --skip-networking \
  --log-error="$DATA/server.log" &
PID=$!
trap 'kill "$PID" 2>/dev/null || true; wait "$PID" 2>/dev/null || true' EXIT
READY=false
for ((i=0; i<60; i++)); do
  if mariadb --no-defaults --socket="$SOCKET" -u root -e "SELECT 1" >/dev/null 2>&1; then
    READY=true
    break
  fi
  kill -0 "$PID" 2>/dev/null || { tail -n 30 "$DATA/server.log"; exit 1; }
  sleep 1
done
[[ "$READY" == true ]] || { echo "Local MariaDB did not become ready"; exit 1; }
mariadb --no-defaults --socket="$SOCKET" -u root \
  -e "CREATE DATABASE IF NOT EXISTS yookpay_dev CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
if [[ ! -f "$DATA/schema-initialized" ]]; then
  mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev < "$ROOT/yookpay_mysql.sql"
  touch "$DATA/schema-initialized"
fi
mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev \
  < "$ROOT/lib/db/migrations/20261210_admin_action_pin_lockout.sql"
mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev \
  < "$ROOT/lib/db/migrations/20261218_auth_sessions.sql"
mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev \
  < "$ROOT/lib/db/migrations/20261218_user_operator_provider_overrides.sql"
echo "Local development MariaDB ready (Unix socket only)."
wait "$PID"
