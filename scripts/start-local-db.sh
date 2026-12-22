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
  < "$ROOT/lib/db/migrations/20261220_conversion_fee_rules.sql"
mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev \
  < "$ROOT/lib/db/migrations/20261218_user_operator_provider_overrides.sql"
mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev \
  < "$ROOT/lib/db/migrations/20261221_country_operator_catalog.sql"
for column in provider_fee_deposit provider_fee_withdrawal yook_margin_deposit yook_margin_withdrawal; do
  present="$(mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev -N -e \
    "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'global_operator_fees' AND column_name = '$column'")"
  if [[ "$present" != "1" ]]; then
    mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev \
      -e "ALTER TABLE global_operator_fees ADD COLUMN $column DECIMAL(6,4) NULL"
  fi
done
if ! mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev \
  -e "SHOW TABLES LIKE 'global_provider_fees'" | grep -q global_provider_fees; then
  mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev \
    < "$ROOT/lib/db/migrations/20261218_global_provider_fees.sql"
fi
provider_fee_rows="$(mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev -N -e \
  "SELECT COUNT(*) FROM global_provider_fees")"
if [[ "$provider_fee_rows" == "0" ]]; then
  mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev -e "
    INSERT IGNORE INTO global_provider_fees (country, operator, provider, transaction_type, provider_fee)
    SELECT g.country, g.operator, COALESCE(p.provider, 'PIXPAY'), 'DEPOSIT', COALESCE(g.provider_fee_deposit, g.provider_fee)
    FROM global_operator_fees g
    LEFT JOIN payment_provider_config p
      ON p.country = g.country AND p.operator = g.operator AND p.type = 'DEPOSIT'
    UNION ALL
    SELECT g.country, g.operator, COALESCE(p.provider, 'PIXPAY'), 'WITHDRAWAL', COALESCE(g.provider_fee_withdrawal, g.provider_fee)
    FROM global_operator_fees g
    LEFT JOIN payment_provider_config p
      ON p.country = g.country AND p.operator = g.operator AND p.type = 'WITHDRAWAL'
  "
fi
user_margin_nullable_columns="$(mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev -N -e \
  "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'user_operator_fees' AND column_name IN ('margin_deposit', 'margin_withdrawal') AND is_nullable = 'YES' AND column_default IS NULL")"
if [[ "$user_margin_nullable_columns" != "2" ]]; then
  mariadb --no-defaults --socket="$SOCKET" -u root yookpay_dev \
    < "$ROOT/lib/db/migrations/20261222_nullable_user_operator_margins.sql"
fi
echo "Local development MariaDB ready (Unix socket only)."
wait "$PID"
