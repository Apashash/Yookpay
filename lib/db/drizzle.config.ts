import { defineConfig } from "drizzle-kit";
import path from "path";

const configuredDatabaseUrl =
  process.env.MYSQL_DATABASE_URL || process.env.DATABASE_URL;
const connectionString =
  configuredDatabaseUrl?.startsWith("mysql://") ? configuredDatabaseUrl : undefined;

if (!connectionString) {
  throw new Error("MYSQL_DATABASE_URL must be set.");
}

export default defineConfig({
  schema: path.join(__dirname, "./src/schema/index.ts"),
  dialect: "mysql",
  dbCredentials: {
    url: connectionString,
  },
});
