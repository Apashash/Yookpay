const mysql = require("mysql2/promise");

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
  const lockName = "yookpay_webhook_secret_version_schema";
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

    const [verified] = await connection.query(
      "SELECT COUNT(*) AS column_count FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'webhook_secret_version'",
    );
    if (Number(verified[0]?.column_count) < 1) {
      throw new Error("WEBHOOK_SECRET_VERSION_COLUMN_NOT_CONFIRMED");
    }

    console.log("Hostinger schema check passed.");
  } catch (error) {
    const code = error && typeof error.code === "string" ? error.code : error?.message ?? "unknown";
    console.error(`Hostinger schema check or migration failed: ${code}. Verify the column before retrying.`);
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
