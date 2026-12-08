import assert from "node:assert/strict";
import test from "node:test";
import { rewritePostgresSqlForMysql } from "@workspace/db";

test("rewrites JSONB metadata merges without MariaDB-incompatible JSON casts", () => {
  const { sql } = rewritePostgresSqlForMysql(
    `UPDATE transactions
     SET provider_reference=$1,
         metadata=COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
         updated_at=NOW()
     WHERE id=$3 AND status='PENDING'`,
  );

  assert.match(
    sql,
    /JSON_MERGE_PATCH\(COALESCE\(metadata, JSON_OBJECT\(\)\), \$2\)/,
  );
  assert.doesNotMatch(sql, /CAST\([^)]*AS JSON\)/i);
});
