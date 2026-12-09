import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { getServerEnv } from "@/lib/env";
import { schema } from "./schema";

type GlobalDbState = {
  easycvPool?: Pool;
  easycvDb?: NodePgDatabase<typeof schema>;
};

const globalForDb = globalThis as unknown as GlobalDbState;

export function getPool(): Pool {
  if (!globalForDb.easycvPool) {
    globalForDb.easycvPool = new Pool({
      connectionString: getServerEnv().DATABASE_URL,
      connectionTimeoutMillis: 2000,
      query_timeout: 2000,
    });
  }
  return globalForDb.easycvPool;
}

export function getDb(): NodePgDatabase<typeof schema> {
  if (!globalForDb.easycvDb) {
    globalForDb.easycvDb = drizzle(getPool(), { schema });
  }
  return globalForDb.easycvDb;
}

export const db = getDb();
