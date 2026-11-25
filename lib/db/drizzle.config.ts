import { defineConfig } from "drizzle-kit";
import path from "path";

const useMysql = process.env.YOOKPAY_DATABASE_DRIVER?.toLowerCase() === "mysql";
const connectionString = useMysql
  ? process.env.HOSTINGER_MYSQL_DATABASE_URL
  : process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    useMysql
      ? "HOSTINGER_MYSQL_DATABASE_URL must be set for the Hostinger MySQL database."
      : "DATABASE_URL must be set to the active PostgreSQL database.",
  );
}

export default defineConfig({
  schema: path.join(__dirname, "./src/schema/index.ts"),
  dialect: useMysql ? "mysql" : "postgresql",
  dbCredentials: {
    url: connectionString,
  },
});
