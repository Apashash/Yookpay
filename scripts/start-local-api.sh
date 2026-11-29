#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
export PORT="${PORT:-8080}"
export NODE_ENV="${NODE_ENV:-development}"
if [[ "${YOOKPAY_DATABASE_DRIVER:-}" == "mysql" && "${HOSTINGER_MYSQL_DATABASE_URL:-}" == *"socketPath="* ]]; then
  # The Run button starts services in parallel; wait for local schema import.
  node <<'NODE'
const mysql = require("mysql2/promise");
(async () => {
  for (let attempt = 0; attempt < 60; attempt++) {
    let connection;
    try {
      connection = await mysql.createConnection(process.env.HOSTINGER_MYSQL_DATABASE_URL);
      await connection.query("SELECT id FROM users LIMIT 0");
      console.log("Local development database is ready for the API.");
      return;
    } catch {
      if (attempt === 59) throw new Error("Local database was not ready within 60 seconds. Start the Local development database workflow.");
      await new Promise(resolve => setTimeout(resolve, 1000));
    } finally {
      if (connection) await connection.end();
    }
  }
})().catch(error => { console.error(error.message); process.exit(1); });
NODE
fi
pnpm --filter @workspace/api-server run build
exec pnpm --filter @workspace/api-server run start
