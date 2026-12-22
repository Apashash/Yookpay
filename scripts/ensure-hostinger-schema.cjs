const mysql = require("mysql2/promise");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");

const connectionString = process.env.HOSTINGER_MYSQL_DATABASE_URL;
const databaseDriver = process.env.YOOKPAY_DATABASE_DRIVER?.toLowerCase();

if (!connectionString) {
  if (databaseDriver === "mysql") {
    console.error("Hostinger schema check failed: HOSTINGER_MYSQL_DATABASE_URL is missing.");
    process.exit(1);
  }
  console.log("Skipping Hostinger schema check: no MySQL URL is configured.");
  process.exit(0);
}

let usesLocalSocket = false;
try {
  usesLocalSocket = new URL(connectionString).searchParams.has("socketPath");
} catch {
  console.error("Hostinger schema check failed: MySQL URL is invalid.");
  process.exit(1);
}

if (usesLocalSocket) {
  console.log("Skipping Hostinger schema check for the local development database.");
  process.exit(0);
}

if (databaseDriver !== "mysql") {
  console.error("Hostinger schema check failed: YOOKPAY_DATABASE_DRIVER must be mysql.");
  process.exit(1);
}

(async () => {
  const lockName = "yookpay_application_schema";
  let connection;
  let lockAcquired = false;

  try {
    connection = await mysql.createConnection(connectionString);
    const [lockRows] = await connection.query("SELECT GET_LOCK(?, 30) AS acquired", [lockName]);
    lockAcquired = Number(lockRows[0]?.acquired) === 1;
    if (!lockAcquired) {
      throw new Error("SCHEMA_LOCK_UNAVAILABLE");
    }

    const [columns] = await connection.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name IN ('webhook_url', 'webhook_secret_version')",
    );
    const presentColumns = new Set(columns.map((column) => column.column_name));

    if (!presentColumns.has("webhook_url")) {
      throw new Error("REQUIRED_WEBHOOK_URL_COLUMN_MISSING");
    }

    if (!presentColumns.has("webhook_secret_version")) {
      await connection.query(
        "ALTER TABLE users ADD COLUMN webhook_secret_version INT NOT NULL DEFAULT 0 AFTER webhook_url",
      );
      console.log("Applied the additive webhook secret version migration.");
    }

    const [usersTables] = await connection.query(
      "SELECT ENGINE FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'users'",
    );
    if (!usersTables[0]) {
      throw new Error("REQUIRED_USERS_TABLE_MISSING");
    }
    if (String(usersTables[0].ENGINE).toLowerCase() !== "innodb") {
      throw new Error("USERS_TABLE_NOT_TRANSACTIONAL");
    }

    const [userIdColumns] = await connection.query(
      "SELECT column_type FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'id'",
    );
    const userIdType = String(userIdColumns[0]?.column_type ?? "").toLowerCase();
    if (!/^int(?:\(\d+\))?$/.test(userIdType)) {
      throw new Error("USERS_ID_TYPE_UNSUPPORTED");
    }

    const [existingSessionTables] = await connection.query(
      "SELECT ENGINE FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'auth_sessions'",
    );
    if (existingSessionTables.length === 0) {
      const migrationPath = resolve(
        __dirname,
        "../lib/db/migrations/20261218_auth_sessions.sql",
      );
      await connection.query(readFileSync(migrationPath, "utf8"));
      console.log("Applied the additive auth sessions migration.");
    }

    const [existingConversionFeeRuleTables] = await connection.query(
      "SELECT ENGINE FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'conversion_fee_rules'",
    );
    const conversionFeeRulesMigrationPath = resolve(
      __dirname,
      "../lib/db/migrations/20261220_conversion_fee_rules.sql",
    );
    const conversionFeeRuleStatements = readFileSync(
      conversionFeeRulesMigrationPath,
      "utf8",
    ).split(/;\s*(?=INSERT IGNORE INTO conversion_fee_rules\b)/i);
    if (conversionFeeRuleStatements.length !== 2) {
      throw new Error("CONVERSION_FEE_RULES_MIGRATION_FORMAT_INVALID");
    }
    for (const statement of conversionFeeRuleStatements) {
      await connection.query(statement);
    }
    if (existingConversionFeeRuleTables.length === 0) {
      console.log("Applied the conversion fee rules migration.");
    } else {
      console.log("Verified and seeded the conversion fee rules table.");
    }
    const countryOperatorCatalogMigrationPath = resolve(
      __dirname,
      "../lib/db/migrations/20261221_country_operator_catalog.sql",
    );
    const countryOperatorCatalogStatements = readFileSync(
      countryOperatorCatalogMigrationPath,
      "utf8",
    ).split(/;\s*(?=INSERT IGNORE INTO country_operator_catalog\b)/i);
    if (countryOperatorCatalogStatements.length !== 2) {
      throw new Error("COUNTRY_OPERATOR_CATALOG_MIGRATION_FORMAT_INVALID");
    }
    for (const statement of countryOperatorCatalogStatements) {
      await connection.query(statement);
    }
    const [countryOperatorCatalogTable] = await connection.query(
      "SELECT ENGINE FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'country_operator_catalog'",
    );
    if (
      !countryOperatorCatalogTable[0] ||
      String(countryOperatorCatalogTable[0].ENGINE).toLowerCase() !== "innodb"
    ) {
      throw new Error("COUNTRY_OPERATOR_CATALOG_TABLE_NOT_TRANSACTIONAL");
    }
    const [countryOperatorCatalogCount] = await connection.query(
      "SELECT COUNT(*) AS country_count FROM country_operator_catalog WHERE is_active = TRUE",
    );
    if (Number(countryOperatorCatalogCount[0]?.country_count) < 24) {
      throw new Error("COUNTRY_OPERATOR_CATALOG_SEED_INCOMPLETE");
    }
    console.log("Verified and seeded the country/operator catalogue.");
    const [conversionFeeRuleTable] = await connection.query(
      "SELECT ENGINE FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'conversion_fee_rules'",
    );
    if (!conversionFeeRuleTable[0] || String(conversionFeeRuleTable[0].ENGINE).toLowerCase() !== "innodb") {
      throw new Error("CONVERSION_FEE_RULES_TABLE_NOT_TRANSACTIONAL");
    }
    const [conversionFeeRuleColumns] = await connection.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'conversion_fee_rules'",
    );
    const expectedConversionFeeRuleColumns = [
      "id", "pair", "provider_fee_rate", "yookpay_margin_rate", "created_at", "updated_at",
    ];
    if (
      conversionFeeRuleColumns.length !== expectedConversionFeeRuleColumns.length ||
      expectedConversionFeeRuleColumns.some((name) =>
        !conversionFeeRuleColumns.some((column) => column.column_name === name),
      )
    ) {
      throw new Error("CONVERSION_FEE_RULES_COLUMNS_MISMATCH");
    }

    const [existingProviderOverrideTables] = await connection.query(
      "SELECT ENGINE FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'user_operator_provider_overrides'",
    );
    if (existingProviderOverrideTables.length === 0) {
      const migrationPath = resolve(
        __dirname,
        "../lib/db/migrations/20261218_user_operator_provider_overrides.sql",
      );
      await connection.query(readFileSync(migrationPath, "utf8"));
      console.log("Applied the additive per-user provider settings migration.");
    }
    const [globalOperatorFeeColumns] = await connection.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'global_operator_fees'",
    );
    if (globalOperatorFeeColumns.length === 0) {
      throw new Error("REQUIRED_GLOBAL_OPERATOR_FEES_TABLE_MISSING");
    }
    const requiredOperatorFeeColumns = [
      "provider_fee_deposit",
      "provider_fee_withdrawal",
      "yook_margin_deposit",
      "yook_margin_withdrawal",
    ];
    for (const columnName of requiredOperatorFeeColumns) {
      if (!globalOperatorFeeColumns.some((column) => column.column_name === columnName)) {
        await connection.query(
          `ALTER TABLE global_operator_fees ADD COLUMN ${columnName} DECIMAL(6,4) NULL`,
        );
      }
    }

    const [existingGlobalProviderFeeTables] = await connection.query(
      "SELECT ENGINE FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'global_provider_fees'",
    );
    if (existingGlobalProviderFeeTables.length === 0) {
      const migrationPath = resolve(
        __dirname,
        "../lib/db/migrations/20261218_global_provider_fees.sql",
      );
      await connection.query(readFileSync(migrationPath, "utf8"));
      console.log("Applied the provider-specific fee table migration.");
    }
    const [providerFeeRowCounts] = await connection.query(
      "SELECT COUNT(*) AS row_count FROM global_provider_fees",
    );
    if (Number(providerFeeRowCounts[0]?.row_count) === 0) {
      await connection.query(`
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
      `);
      console.log("Seeded provider fees from the existing global rates.");
    }
    const [globalProviderFeeTables] = await connection.query(
      "SELECT ENGINE FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'global_provider_fees'",
    );
    if (!globalProviderFeeTables[0] || String(globalProviderFeeTables[0].ENGINE).toLowerCase() !== "innodb") {
      throw new Error("GLOBAL_PROVIDER_FEES_TABLE_NOT_TRANSACTIONAL");
    }
    const [globalProviderFeeColumns] = await connection.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'global_provider_fees'",
    );
    const expectedGlobalProviderFeeColumns = [
      "id", "country", "operator", "provider", "transaction_type", "provider_fee", "created_at", "updated_at",
    ];
    if (
      globalProviderFeeColumns.length !== expectedGlobalProviderFeeColumns.length ||
      expectedGlobalProviderFeeColumns.some((name) =>
        !globalProviderFeeColumns.some((column) => column.column_name === name),
      )
    ) {
      throw new Error("GLOBAL_PROVIDER_FEES_COLUMNS_MISMATCH");
    }
    const [globalProviderFeeUniqueRows] = await connection.query(
      "SELECT column_name, non_unique FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'global_provider_fees' AND index_name = 'global_provider_fees_route_uq' ORDER BY seq_in_index",
    );
    if (
      globalProviderFeeUniqueRows.length !== 4 ||
      globalProviderFeeUniqueRows.some((index) => Number(index.non_unique) !== 0) ||
      globalProviderFeeUniqueRows.map((index) => index.column_name).join(",") !== "country,operator,provider,transaction_type"
    ) {
      throw new Error("GLOBAL_PROVIDER_FEES_UNIQUE_INDEX_MISMATCH");
    }
    const [providerOverrideTables] = await connection.query(
      "SELECT ENGINE FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'user_operator_provider_overrides'",
    );
    if (!providerOverrideTables[0] || String(providerOverrideTables[0].ENGINE).toLowerCase() !== "innodb") {
      throw new Error("USER_OPERATOR_PROVIDER_OVERRIDES_TABLE_NOT_TRANSACTIONAL");
    }
    const [providerOverrideColumns] = await connection.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'user_operator_provider_overrides'",
    );
    const expectedProviderOverrideColumns = [
      "id", "user_id", "country", "operator", "type", "provider", "created_at", "updated_at",
    ];
    if (
      providerOverrideColumns.length !== expectedProviderOverrideColumns.length ||
      expectedProviderOverrideColumns.some((name) =>
        !providerOverrideColumns.some((column) => column.column_name === name),
      )
    ) {
      throw new Error("USER_OPERATOR_PROVIDER_OVERRIDES_COLUMNS_MISMATCH");
    }
    const [providerOverrideUniqueRows] = await connection.query(
      "SELECT column_name, non_unique FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'user_operator_provider_overrides' AND index_name = 'user_operator_provider_override_uq' ORDER BY seq_in_index",
    );
    if (
      providerOverrideUniqueRows.length !== 4 ||
      providerOverrideUniqueRows.some((index) => Number(index.non_unique) !== 0) ||
      providerOverrideUniqueRows.map((index) => index.column_name).join(",") !== "user_id,country,operator,type"
    ) {
      throw new Error("USER_OPERATOR_PROVIDER_OVERRIDES_UNIQUE_INDEX_MISMATCH");
    }

    const [userOperatorFeeTable] = await connection.query(
      "SELECT ENGINE FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'user_operator_fees'",
    );
    if (!userOperatorFeeTable[0] || String(userOperatorFeeTable[0].ENGINE).toLowerCase() !== "innodb") {
      throw new Error("USER_OPERATOR_FEES_TABLE_NOT_TRANSACTIONAL");
    }
    const [userOperatorFeeMargins] = await connection.query(
      "SELECT column_name, column_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'user_operator_fees' AND column_name IN ('margin_deposit', 'margin_withdrawal')",
    );
    const expectedUserMarginColumns = ["margin_deposit", "margin_withdrawal"];
    if (
      userOperatorFeeMargins.length !== expectedUserMarginColumns.length ||
      expectedUserMarginColumns.some((name) =>
        !userOperatorFeeMargins.some((column) =>
          column.column_name === name &&
          String(column.column_type).toLowerCase() === "decimal(6,4)",
        ),
      )
    ) {
      throw new Error("USER_OPERATOR_FEES_MARGIN_COLUMNS_MISMATCH");
    }
    if (userOperatorFeeMargins.some((column) =>
      column.is_nullable !== "YES" || column.column_default !== null,
    )) {
      const migrationPath = resolve(
        __dirname,
        "../lib/db/migrations/20261222_nullable_user_operator_margins.sql",
      );
      await connection.query(readFileSync(migrationPath, "utf8"));
      console.log("Applied the nullable per-operation user margin migration.");
    }

    const [sessionTables] = await connection.query(
      "SELECT ENGINE FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'auth_sessions'",
    );
    if (!sessionTables[0] || String(sessionTables[0].ENGINE).toLowerCase() !== "innodb") {
      throw new Error("AUTH_SESSIONS_TABLE_NOT_TRANSACTIONAL");
    }

    const [sessionColumns] = await connection.query(
      "SELECT column_name, column_type, is_nullable, column_default, extra FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'auth_sessions'",
    );
    const expectedSessionColumns = [
      { name: "id", type: /^int(?:\(\d+\))?$/, extra: "auto_increment" },
      { name: "user_id", type: /^int(?:\(\d+\))?$/, extra: "" },
      { name: "session_hash", type: /^varchar\(64\)$/, extra: "" },
      { name: "expires_at", type: /^datetime\(6\)$/, extra: "" },
      {
        name: "created_at",
        type: /^datetime\(6\)$/,
        extra: "",
        defaultValue: /^current_timestamp(?:\(6\))?$/,
      },
    ];
    const sessionColumnMap = new Map(
      sessionColumns.map((column) => [column.column_name, column]),
    );
    if (sessionColumns.length !== expectedSessionColumns.length) {
      throw new Error("AUTH_SESSIONS_COLUMNS_MISMATCH");
    }
    for (const expected of expectedSessionColumns) {
      const column = sessionColumnMap.get(expected.name);
      if (
        !column ||
        !expected.type.test(String(column.column_type).toLowerCase()) ||
        column.is_nullable !== "NO" ||
        String(column.extra ?? "").toLowerCase() !== expected.extra ||
        (expected.defaultValue &&
          !expected.defaultValue.test(String(column.column_default ?? "").toLowerCase()))
      ) {
        throw new Error("AUTH_SESSIONS_COLUMNS_MISMATCH");
      }
    }

    const [sessionIndexes] = await connection.query(
      "SELECT index_name, column_name, non_unique FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'auth_sessions'",
    );
    const expectedSessionIndexes = [
      { name: "PRIMARY", column: "id", nonUnique: 0 },
      { name: "auth_sessions_session_hash_uq", column: "session_hash", nonUnique: 0 },
      { name: "auth_sessions_user_id_idx", column: "user_id", nonUnique: 1 },
      { name: "auth_sessions_expiry_idx", column: "expires_at", nonUnique: 1 },
    ];
    for (const expected of expectedSessionIndexes) {
      const matching = sessionIndexes.filter((index) => index.index_name === expected.name);
      if (
        matching.length !== 1 ||
        matching[0].column_name !== expected.column ||
        Number(matching[0].non_unique) !== expected.nonUnique
      ) {
        throw new Error("AUTH_SESSIONS_INDEXES_MISMATCH");
      }
    }

    const [sessionForeignKeys] = await connection.query(
      "SELECT kcu.column_name, kcu.referenced_table_name, kcu.referenced_column_name, rc.delete_rule FROM information_schema.key_column_usage AS kcu INNER JOIN information_schema.referential_constraints AS rc ON rc.constraint_schema = kcu.constraint_schema AND rc.constraint_name = kcu.constraint_name AND rc.table_name = kcu.table_name WHERE kcu.table_schema = DATABASE() AND kcu.table_name = 'auth_sessions' AND kcu.constraint_name = 'auth_sessions_user_id_users_id_fk'",
    );
    const sessionForeignKey = sessionForeignKeys[0];
    if (
      !sessionForeignKey ||
      sessionForeignKey.column_name !== "user_id" ||
      sessionForeignKey.referenced_table_name !== "users" ||
      sessionForeignKey.referenced_column_name !== "id" ||
      String(sessionForeignKey.delete_rule).toUpperCase() !== "CASCADE"
    ) {
      throw new Error("AUTH_SESSIONS_FOREIGN_KEY_MISMATCH");
    }

    const [verified] = await connection.query(
      "SELECT COUNT(*) AS column_count FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'webhook_secret_version'",
    );
    if (Number(verified[0]?.column_count) < 1) {
      throw new Error("WEBHOOK_SECRET_VERSION_COLUMN_NOT_CONFIRMED");
    }

    console.log("Hostinger schema checks passed.");
  } catch (error) {
    const code = error && typeof error.code === "string" ? error.code : error?.message ?? "unknown";
    console.error(`Hostinger schema check or migration failed: ${code}. Verify the schema before retrying.`);
    process.exitCode = 1;
  } finally {
    if (connection && lockAcquired) {
      try {
        await connection.query("SELECT RELEASE_LOCK(?)", [lockName]);
      } catch {
        console.error("Could not release the schema migration lock.");
        process.exitCode = 1;
      }
    }
    if (connection) await connection.end();
  }
})();
