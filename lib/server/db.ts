import { Pool } from "pg";
import type { Db } from "./ingest";

// One pool per server instance, reused across requests.
const globalForDb = globalThis as unknown as { valkyPool?: Pool };

export function db(): Db {
  if (!globalForDb.valkyPool) {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DATABASE_POOL_MAX) || 3 });
    // An idle connection dropped by the database must not crash the server; the pool reconnects on the next query.
    pool.on("error", (error) => console.error("Database connection lost", error.message));
    globalForDb.valkyPool = pool;
  }
  return globalForDb.valkyPool;
}

/** Accounts need both a database and a secret to sign session cookies with. */
export function backendConfigured() {
  return Boolean(process.env.DATABASE_URL) && (process.env.SESSION_SECRET?.length ?? 0) >= 32;
}
