const mysql = require("mysql2/promise");

const connectionString = process.env.HOSTINGER_MYSQL_DATABASE_URL;
const databaseDriver = process.env.YOOKPAY_DATABASE_DRIVER?.toLowerCase();

if (!connectionString) {
  console.log("Skipping Hostinger schema preflight: no MySQL URL is configured.");
  process.exit(0);
}

let usesLocalSocket = false;
try {
  usesLocalSocket = new URL(connectionString).searchParams.has("socketPath");
} catch {
  console.error("Hostinger schema preflight failed: MySQL URL is invalid.");
  process.exit(1);
}

if (usesLocalSocket) {
  console.log("Skipping Hostinger schema preflight for the local development database.");
  process.exit(0);
}

if (databaseDriver !== "mysql") {
  console.error("Hostinger schema preflight failed: YOOKPAY_DATABASE_DRIVER must be mysql.");
  process.exit(1);
}

(async () => {
  let connection;
  try {
    connection = await mysql.createConnection(connectionString);
    const [rows] = await connection.query(
      "SELECT COUNT(*) AS column_count FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'webhook_secret_version'",
    );

    if (Number(rows[0]?.column_count) < 1) {
      console.error(
        "Hostinger schema preflight failed: users.webhook_secret_version is missing. Apply the reviewed additive migration before deployment.",
      );
      process.exitCode = 1;
      return;
    }

    console.log("Hostinger schema preflight passed: required webhook column is present.");
  } catch (error) {
    const code = error && typeof error.code === "string" ? error.code : "unknown";
    console.error(`Hostinger schema preflight failed: production schema could not be verified (${code}).`);
    process.exitCode = 1;
  } finally {
    if (connection) await connection.end();
  }
})();
