import { drizzle as drizzlePostgres } from "drizzle-orm/node-postgres";
import { drizzle as drizzleMysql } from "drizzle-orm/mysql2";
import { eq, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import pg from "pg";
import type { QueryResultRow } from "pg";
import mysql from "mysql2/promise";
import * as schema from "./schema";

type DbResult<T> = {
  rows: T[];
  insertId: number;
  affectedRows: number;
  rowCount: number;
};
type DbRowsResult<T> = {
  rows: T[];
  insertId?: number;
  affectedRows?: number;
  rowCount?: number;
};

let postgresPool: pg.Pool | null = null;
let mysqlPool: any = null;
type MysqlDatabase = ReturnType<typeof drizzleMysql>;
type AppDatabase = Omit<MysqlDatabase, "execute"> & {
  execute<T = Record<string, unknown>>(query: any, ...args: any[]): Promise<DbRowsResult<T>>;
};
let dbInstance: MysqlDatabase | null = null;

function isMysqlDatabase(): boolean {
  return process.env.YOOKPAY_DATABASE_DRIVER?.toLowerCase() === "mysql";
}

function getPostgresPool(): pg.Pool {
  if (!postgresPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not configured for the Replit PostgreSQL database.");
    }
    postgresPool = new pg.Pool({
      connectionString,
      ssl: { rejectUnauthorized: false },
    });
  }
  return postgresPool;
}

function getMysqlPool(): any {
  if (!mysqlPool) {
    const connectionString = process.env.HOSTINGER_MYSQL_DATABASE_URL;
    if (!connectionString) {
      throw new Error("HOSTINGER_MYSQL_DATABASE_URL is required when YOOKPAY_DATABASE_DRIVER=mysql.");
    }
    mysqlPool = mysql.createPool(connectionString);
  }
  return mysqlPool;
}

function getDb(): MysqlDatabase {
  if (!dbInstance) {
    dbInstance = isMysqlDatabase()
      ? drizzleMysql(getMysqlPool(), { schema, mode: "default" })
      : drizzlePostgres(getPostgresPool(), { schema }) as unknown as MysqlDatabase;
  }
  return dbInstance;
}

function normalizeMysqlResult<T>(result: any): DbResult<T> {
  if (Array.isArray(result)) {
    const [payload, fields] = result;
    if (Array.isArray(payload)) {
      return {
        rows: payload as T[],
        insertId: 0,
        affectedRows: payload.length,
        rowCount: payload.length,
      };
    }
    if (
      payload &&
      typeof payload === "object" &&
      !Array.isArray(fields) &&
      ("affectedRows" in payload || "insertId" in payload || "serverStatus" in payload)
    ) {
      const affectedRows = Number(payload.affectedRows ?? 0);
      return {
        rows: [],
        insertId: Number(payload.insertId ?? 0),
        affectedRows,
        rowCount: affectedRows,
      };
    }
    return {
      rows: result as T[],
      insertId: 0,
      affectedRows: result.length,
      rowCount: result.length,
    };
  }
  if (Array.isArray(result?.rows)) {
    const rows = result.rows as T[];
    const affectedRows = Number(result.affectedRows ?? rows.length);
    return {
      rows,
      insertId: Number(result.insertId ?? 0),
      affectedRows,
      rowCount: Number(result.rowCount ?? rows.length),
    };
  }
  const affectedRows = Number(result?.affectedRows ?? 0);
  return {
    rows: [],
    insertId: Number(result?.insertId ?? 0),
    affectedRows,
    rowCount: affectedRows,
  };
}

export function rewritePostgresSqlForMysql(text: string): {
  sql: string;
  returningColumn: string | null;
} {
  let sql = text;
  let returningColumn: string | null = null;

  sql = sql.replace(
    /\s+RETURNING\s+([A-Za-z_][A-Za-z0-9_]*)\s*;?\s*$/i,
    (_match, column: string) => {
      returningColumn = column;
      return "";
    },
  );

  sql = sql.replace(
    /COALESCE\(([\w.]+),\s*'\{\}'::jsonb\)\s*\|\|\s*(\$\d+|\?)::jsonb/gi,
    "JSON_MERGE_PATCH(COALESCE($1, JSON_OBJECT()), $2)",
  );
  sql = sql.replace(
    /jsonb_set\(\s*COALESCE\(([\w.]+),\s*'\{\}'::jsonb\)\s*,\s*'\{([^}]+)\}'\s*,\s*to_jsonb\((\$\d+|\?)::bigint\)\s*,\s*true\s*\)/gi,
    "JSON_SET(COALESCE($1, JSON_OBJECT()), '$.$2', CAST($3 AS UNSIGNED))",
  );
  sql = sql.replace(
    /([\w.]+)\s*->>\s*'([^']+)'/g,
    "JSON_UNQUOTE(JSON_EXTRACT($1, '$.$2'))",
  );
  sql = sql.replace(
    /([\w.]+)\s*=\s*ANY\((\$\d+|\?)::(?:int|integer)\[\]\)/gi,
    "$1 IN ($2)",
  );
  sql = sql.replace(
    /\((JSON_UNQUOTE\(JSON_EXTRACT\([\s\S]*?\)\))\)::bigint/gi,
    "CAST($1 AS SIGNED)",
  );
  sql = sql.replace(/::(?:jsonb|json|bigint|integer|int|text|numeric)\b/gi, "");
  sql = sql.replace(/\bAS\s+INTEGER\b/gi, "AS SIGNED");
  sql = sql.replace(/INTERVAL\s+'(\d+)\s+hours?'/gi, "INTERVAL $1 HOUR");
  sql = sql.replace(/\bON\s+CONFLICT(?:\s*\([^)]*\))?\s+DO\s+NOTHING\b/gi, "");
  sql = sql.replace(
    /\bON\s+CONFLICT(?:\s*\([^)]*\))?\s+DO\s+UPDATE\s+SET\b/gi,
    "ON DUPLICATE KEY UPDATE",
  );
  sql = sql.replace(/\bEXCLUDED\.([A-Za-z_][A-Za-z0-9_]*)/gi, "VALUES($1)");
  sql = sql.replace(
    /\bINSERT\s+INTO\b/i,
    (match) => (/\bON\s+CONFLICT\b/i.test(text) && /\bDO\s+NOTHING\b/i.test(text)
      ? match.replace(/\bINSERT\b/i, "INSERT IGNORE")
      : match),
  );
  sql = sql.replace(/"([A-Za-z_][A-Za-z0-9_]*)"/g, "`$1`");

  return { sql, returningColumn };
}

function bindPostgresPlaceholders(text: string, params: unknown[]): {
  sql: string;
  params: unknown[];
} {
  let sql = "";
  const values: unknown[] = [];
  let quote: "'" | "\"" | "`" | null = null;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quote) {
      sql += character;
      if (character === quote) {
        if (text[index + 1] === quote) {
          sql += text[index + 1];
          index += 1;
        } else {
          quote = null;
        }
      } else if (character === "\\" && index + 1 < text.length) {
        sql += text[index + 1];
        index += 1;
      }
      continue;
    }

    if (character === "'" || character === "\"" || character === "`") {
      quote = character;
      sql += character;
      continue;
    }

    if (character === "$" && /\d/.test(text[index + 1] ?? "")) {
      let end = index + 1;
      while (/\d/.test(text[end] ?? "")) end += 1;
      const parameterIndex = Number(text.slice(index + 1, end)) - 1;
      if (parameterIndex < 0 || parameterIndex >= params.length) {
        throw new Error(`SQL references missing parameter $${parameterIndex + 1}.`);
      }
      sql += "?";
      values.push(params[parameterIndex]);
      index = end - 1;
      continue;
    }

    sql += character;
  }

  return { sql, params: values };
}

function makeMysqlSqlFragment(text: string, params: unknown[]): SQL {
  const parts: SQL[] = [];
  let quote: "'" | "\"" | "`" | null = null;
  let fragmentStart = 0;
  let parameterIndex = 0;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quote) {
      if (character === quote) {
        if (text[index + 1] === quote) {
          index += 1;
        } else {
          quote = null;
        }
      } else if (character === "\\" && index + 1 < text.length) {
        index += 1;
      }
      continue;
    }
    if (character === "'" || character === "\"" || character === "`") {
      quote = character;
      continue;
    }
    if (character === "?") {
      if (parameterIndex >= params.length) {
        throw new Error("MySQL SQL references more placeholders than supplied values.");
      }
      parts.push(sql.raw(text.slice(fragmentStart, index)));
      parts.push(sql`${sql.param(params[parameterIndex])}`);
      parameterIndex += 1;
      fragmentStart = index + 1;
    }
  }

  if (parameterIndex !== params.length) {
    throw new Error("MySQL SQL received unused parameter values.");
  }
  parts.push(sql.raw(text.slice(fragmentStart)));
  return sql.join(parts);
}

async function executeStatement(executor: any, query: any, args: any[] = []): Promise<any> {
  if (!isMysqlDatabase() || !query || typeof query.toQuery !== "function") {
    const result = await executor.execute(query, ...args);
    return isMysqlDatabase() ? normalizeMysqlResult(result) : result;
  }

  const dialect = (getDb() as any).dialect;
  const compiled = dialect.sqlToQuery(query);
  const rewritten = rewritePostgresSqlForMysql(compiled.sql);
  const fragment = makeMysqlSqlFragment(rewritten.sql, compiled.params);
  const rawResult = await executor.execute(fragment);
  const result = normalizeMysqlResult(rawResult);

  if (rewritten.returningColumn && result.insertId > 0) {
    result.rows = [{ [rewritten.returningColumn]: result.insertId }];
    result.rowCount = 1;
  }

  return result;
}

async function queryMysql<T>(
  connection: any,
  text: string,
  params: unknown[] = [],
): Promise<DbResult<T>> {
  const rewritten = rewritePostgresSqlForMysql(text);
  const bound = bindPostgresPlaceholders(rewritten.sql, params);
  const [rawResult] = await connection.query(bound.sql, bound.params);
  const result = normalizeMysqlResult<T>(rawResult);

  if (rewritten.returningColumn && result.insertId > 0) {
    result.rows = [{ [rewritten.returningColumn]: result.insertId } as T];
    result.rowCount = 1;
  }

  return result;
}

function wrapMysqlConnection(connection: any) {
  return {
    query: <T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) =>
      queryMysql<T>(connection, text, params),
    release: () => connection.release(),
  };
}

export const pool = new Proxy({} as pg.Pool, {
  get(_target, property) {
    if (property === "query") {
      return <T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) =>
        isMysqlDatabase()
          ? queryMysql<T>(getMysqlPool(), text, params)
          : getPostgresPool().query<T>(text, params);
    }
    if (property === "connect") {
      return async () => isMysqlDatabase()
        ? wrapMysqlConnection(await getMysqlPool().getConnection()) as unknown as pg.PoolClient
        : getPostgresPool().connect();
    }
    const activePool = isMysqlDatabase() ? getMysqlPool() : getPostgresPool();
    const value = activePool[property as keyof typeof activePool];
    return typeof value === "function" ? value.bind(activePool) : value;
  },
});

export const db = new Proxy({} as AppDatabase, {
  get(_target, property) {
    if (property === "execute") {
      return (query: any, ...args: any[]) => executeStatement(getDb(), query, args);
    }
    if (property === "transaction") {
      return (callback: (tx: any) => any, ...args: any[]) =>
        (getDb() as any).transaction(
          (tx: any) => callback(wrapExecutor(tx)),
          ...args,
        );
    }
    const value = (getDb() as any)[property];
    return typeof value === "function" ? value.bind(getDb()) : value;
  },
});

function wrapExecutor(executor: any): any {
  return new Proxy(executor, {
    get(target, property) {
      if (property === "execute") {
        return (query: any, ...args: any[]) => executeStatement(target, query, args);
      }
      const value = target[property];
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

export async function pgQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<DbResult<T>> {
  if (isMysqlDatabase()) {
    return queryMysql<T>(getMysqlPool(), text, params);
  }
  const result = await getPostgresPool().query<T>(text, params);
  const firstRow = result.rows[0] as Record<string, unknown> | undefined;
  return {
    rows: result.rows,
    insertId: Number(firstRow?.id ?? 0),
    affectedRows: result.rowCount ?? 0,
    rowCount: result.rowCount ?? 0,
  };
}

export async function insertAndSelect<T>(
  executor: any,
  table: any,
  values: Record<string, unknown>,
): Promise<T> {
  let row: T | undefined;

  if (isMysqlDatabase()) {
    const [inserted] = await executor.insert(table).values(values).$returningId();
    if (inserted?.id == null) {
      throw new Error("MySQL insert completed without returning an auto-increment ID.");
    }
    [row] = await executor
      .select()
      .from(table)
      .where(eq(table.id, inserted.id))
      .limit(1);
  } else {
    [row] = await executor.insert(table).values(values).returning();
  }

  if (!row) {
    throw new Error("Insert succeeded without returning the inserted row.");
  }
  return row;
}

export async function insertIfAbsent(
  executor: any,
  table: any,
  values: Record<string, unknown>,
  conflictTarget: any,
): Promise<boolean> {
  if (isMysqlDatabase()) {
    const result = await executor.insert(table).values(values).ignore();
    const metadata = Array.isArray(result) ? result[0] : result;
    return Number(metadata?.affectedRows ?? 0) > 0;
  }

  const rows = await executor
    .insert(table)
    .values(values)
    .onConflictDoNothing({ target: conflictTarget })
    .returning();
  return rows.length > 0;
}

const hostingerMigrationOrder = [
  "users",
  "wallets",
  "transactions",
  "api_keys",
  "conversion_fees",
  "conversion_fee_rules",
  "crypto_exchanges",
  "global_operator_fees",
  "global_provider_fees",
  "global_operator_status",
  "kyc_documents",
  "kyc_profiles",
  "maviance_services",
  "notifications",
  "pawapay_services",
  "payment_links",
  "payment_provider_config",
  "pixpay_services",
  "platform_config",
  "support_links",
  "usdt_rates",
  "user_fees",
  "user_operator_fees",
  "wallet_ledger",
] as const;

const hostingerMigrationDeleteOrder = [...hostingerMigrationOrder].reverse();

type HostingerCopyMode = "initial" | "replace";

async function copyPostgresToHostinger(mode: HostingerCopyMode): Promise<{
  totalRows: number;
  tableCounts: Record<string, number>;
}> {
  if (process.env.REPLIT_DEPLOYMENT !== "1") {
    throw Object.assign(new Error("Migration is only available in the published production app."), {
      code: "PRODUCTION_DEPLOYMENT_REQUIRED",
    });
  }
  if (isMysqlDatabase()) {
    throw Object.assign(new Error("The active source database is already MySQL."), {
      code: "SOURCE_IS_NOT_POSTGRES",
    });
  }
  const targetUrl = process.env.HOSTINGER_MYSQL_DATABASE_URL;
  if (!targetUrl) {
    throw Object.assign(new Error("Hostinger MySQL connection is not configured."), {
      code: "HOSTINGER_CONNECTION_MISSING",
    });
  }

  const expectedTables = [...hostingerMigrationOrder].sort();
  const target = await mysql.createConnection(targetUrl);
  let source: pg.PoolClient | null = null;
  let targetTransactionOpen = false;
  let sourceTransactionOpen = false;

  try {
    const [tableRows] = await target.query(
      "SELECT TABLE_NAME, ENGINE FROM information_schema.tables WHERE table_schema = DATABASE() AND TABLE_TYPE = 'BASE TABLE'",
    );
    const tableMetadata = tableRows as Array<{ TABLE_NAME: string; ENGINE: string | null }>;
    const actualTables = tableMetadata.map(({ TABLE_NAME }) => TABLE_NAME.toLowerCase()).sort();
    if (
      actualTables.length !== expectedTables.length ||
      actualTables.some((table, index) => table !== expectedTables[index])
    ) {
      throw Object.assign(new Error("Hostinger schema inventory does not match the migration schema."), {
        code: "TARGET_SCHEMA_MISMATCH",
      });
    }

    if (tableMetadata.some(({ ENGINE }) => ENGINE?.toLowerCase() !== "innodb")) {
      throw Object.assign(new Error("Hostinger tables must use a transactional storage engine."), {
        code: "TARGET_ENGINE_NOT_TRANSACTIONAL",
      });
    }

    const [kycColumnRows] = await target.query(
      "SELECT DATA_TYPE FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'kyc_documents' AND column_name = 'file_data'",
    ) as [Array<{ DATA_TYPE: string }>, unknown];
    if (String(kycColumnRows[0]?.DATA_TYPE ?? "").toLowerCase() !== "longtext") {
      throw Object.assign(new Error("Hostinger KYC document storage must use LONGTEXT."), {
        code: "TARGET_KYC_COLUMN_UNSAFE",
      });
    }

    const targetCounts: Record<string, number> = {};
    for (const table of hostingerMigrationOrder) {
      const [countRows] = await target.query(
        `SELECT COUNT(*) AS row_count FROM \`${table}\``,
      ) as [Array<{ row_count: number }>, unknown];
      targetCounts[table] = Number(countRows[0]?.row_count ?? 0);
    }
    const targetTotalRows = Object.values(targetCounts).reduce((sum, count) => sum + count, 0);
    if (mode === "initial" && targetTotalRows > 0) {
      throw Object.assign(new Error("Hostinger target is not empty; refusing to merge production data."), {
        code: "TARGET_NOT_EMPTY",
      });
    }
    if (mode === "replace" && targetTotalRows === 0) {
      throw Object.assign(new Error("Hostinger has no initial copy to replace."), {
        code: "TARGET_EMPTY",
      });
    }

    source = await getPostgresPool().connect();
    await source.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    sourceTransactionOpen = true;
    const optionalFeeTableResult = await source.query<{ table_name: string | null }>(
      "SELECT to_regclass('public.global_provider_fees')::text AS table_name",
    );
    const sourceHasGlobalProviderFees = Boolean(optionalFeeTableResult.rows[0]?.table_name);

    if (mode === "replace") {
      const maintenanceResult = await source.query<{ value: string }>(
        'SELECT value FROM public.platform_config WHERE "key" = $1 LIMIT 1',
        ["maintenance_mode"],
      );
      if (maintenanceResult.rows[0]?.value !== "true") {
        throw Object.assign(new Error("Enable maintenance mode before the final Hostinger synchronization."), {
          code: "MAINTENANCE_REQUIRED",
        });
      }

      const pendingResult = await source.query<{ pending_count: string }>(
        "SELECT COUNT(*)::bigint AS pending_count FROM public.transactions WHERE status = 'PENDING'",
      );
      if (Number(pendingResult.rows[0]?.pending_count ?? 0) > 0) {
        throw Object.assign(new Error("Pending transactions must be resolved before the final synchronization."), {
          code: "PENDING_TRANSACTIONS",
        });
      }
    }

    await target.beginTransaction();
    targetTransactionOpen = true;

    if (mode === "replace") {
      for (const table of hostingerMigrationDeleteOrder) {
        await target.query(`DELETE FROM \`${table}\``);
      }
    }

    const exactSourceTypes = {
      getTypeParser(oid: number, format?: any) {
        if ([20, 1082, 1114, 1184, 1700, 114, 3802].includes(oid)) {
          return (value: string) => value;
        }
        return pg.types.getTypeParser(oid, format);
      },
    };
    const tableCounts: Record<string, number> = {};

    for (const table of hostingerMigrationOrder) {
      let rows: Array<Record<string, unknown>> = [];
      if (table !== "global_provider_fees" || sourceHasGlobalProviderFees) {
        const sourceResult = await source.query({
          text: `SELECT * FROM public."${table}"`,
          types: exactSourceTypes,
        });
        rows = sourceResult.rows as Array<Record<string, unknown>>;
      }
      tableCounts[table] = rows.length;

      for (const row of rows) {
        const columns = Object.keys(row);
        if (!columns.length || columns.some((column) => !/^[a-z_][a-z0-9_]*$/i.test(column))) {
          throw Object.assign(new Error("Unexpected source column name."), {
            code: "SOURCE_COLUMN_INVALID",
          });
        }
        const columnSql = columns.map((column) => `\`${column}\``).join(", ");
        const valuesSql = columns.map(() => "?").join(", ");
        await target.execute(
          `INSERT INTO \`${table}\` (${columnSql}) VALUES (${valuesSql})`,
          columns.map((column) => row[column]) as any[],
        );
      }

      const [countRows] = await target.query(
        `SELECT COUNT(*) AS row_count FROM \`${table}\``,
      ) as [Array<{ row_count: number }>, unknown];
      if (Number(countRows[0]?.row_count ?? 0) !== rows.length) {
        throw Object.assign(new Error("Migrated row count does not match the source."), {
          code: "ROW_COUNT_MISMATCH",
        });
      }
    }

    await source.query("COMMIT");
    sourceTransactionOpen = false;
    await target.commit();
    targetTransactionOpen = false;

    return {
      totalRows: Object.values(tableCounts).reduce((sum, countRows) => sum + countRows, 0),
      tableCounts,
    };
  } catch (error) {
    if (targetTransactionOpen) {
      try {
        await target.rollback();
      } catch {
        // Preserve the original migration failure.
      }
    }
    if (sourceTransactionOpen && source) {
      try {
        await source.query("ROLLBACK");
      } catch {
        // Preserve the original migration failure.
      }
    }
    throw error;
  } finally {
    source?.release();
    await target.end();
  }
}

export async function migratePostgresToHostinger() {
  return copyPostgresToHostinger("initial");
}

export async function refreshPostgresToHostinger() {
  return copyPostgresToHostinger("replace");
}

export * from "./schema";
