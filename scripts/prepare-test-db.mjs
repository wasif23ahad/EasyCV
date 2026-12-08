import "dotenv/config";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
const base = new URL(process.env.DATABASE_URL || "postgresql://easycv:easycv@localhost:5432/easycv");
const target = new URL(process.env.EASYCV_TEST_DATABASE_URL || base.href);
if (!process.env.EASYCV_TEST_DATABASE_URL) target.pathname = "/easycv_test";
const name = target.pathname.slice(1);
if (!/^[a-zA-Z0-9_]+_test$/.test(name)) throw new Error("E2E database name must end in _test");
const admin = new pg.Pool({ connectionString: base.href });
try {
  const existing = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
  if (!existing.rowCount) await admin.query(`CREATE DATABASE "${name}"`);
} finally { await admin.end(); }
const pool = new pg.Pool({ connectionString: target.href });
try {
  await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  console.log("Isolated E2E database ready");
} finally { await pool.end(); }
