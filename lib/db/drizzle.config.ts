import { defineConfig } from "drizzle-kit";
import path from "path";

const useMysql = process.env.YOOKPAY_DATABASE_DRIVER?.toLowerCase() === "mysql";
if (!useMysql) {
  throw new Error("This schema targets Hostinger MySQL; refusing to push it to the PostgreSQL source.");
}

const connectionString = process.env.HOSTINGER_MYSQL_DATABASE_URL;
if (!connectionString) {
  throw new Error("HOSTINGER_MYSQL_DATABASE_URL must be set for the Hostinger MySQL database.");
}

export default defineConfig({
  schema: path.join(__dirname, "./src/schema/index.ts"),
  dialect: "mysql",
  dbCredentials: {
    url: connectionString,
  },
});
