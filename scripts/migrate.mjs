import path from "node:path";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("[migrate] DATABASE_URL is required.");
  process.exit(1);
}

const migrationsFolder = path.resolve(process.cwd(), "drizzle");
const pool = new Pool({ connectionString: databaseUrl });

try {
  const db = drizzle(pool);
  await migrate(db, { migrationsFolder });
  console.info(`[migrate] Applied migrations from ${migrationsFolder}`);
} finally {
  await pool.end();
}
