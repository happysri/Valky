/**
 * A local Postgres-compatible database for development, so sign-up, sign-in, credits,
 * referrals, feedback and gate reports work on this machine without a hosted database.
 *
 *   npm run db:local        (leave it running, then start the app in another terminal)
 *
 * Data is kept in .local-db/ (ignored by git). Delete that folder to start again.
 * It serves one connection at a time, so .env.local sets DATABASE_POOL_MAX=1.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dir = path.join(root, ".local-db");
const port = Number(process.env.LOCAL_DB_PORT) || 5433;
const fresh = !existsSync(dir);

const db = await PGlite.create(dir);
// The schema only uses IF NOT EXISTS statements, so applying it again picks up new tables and columns.
await db.exec(readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1" });
await server.start();
console.log(`${fresh ? "Created" : "Opened"} local database in .local-db/ on postgres://postgres:postgres@127.0.0.1:${port}/postgres`);

const stop = async () => {
  await server.stop();
  await db.close();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
