import type { Db } from "./ingest";

type Row = Record<string, unknown>;

/** A stored parse for this hash, or null. Counts the reuse. */
export async function cachedParse<T>(db: Db, hash: string): Promise<T | null> {
  const { rows } = await db.query(
    `UPDATE parse_cache SET hits = hits + 1 WHERE parse_hash = $1 AND kind = 'post' AND result IS NOT NULL RETURNING result`,
    [hash],
  );
  const row = rows[0] as Row | undefined;
  return row ? (row.result as T) : null;
}

/** Keeps a parse for next time. A 'seen' marker for the same hash is upgraded to the full result. */
export async function storeParse(db: Db, hash: string, result: unknown) {
  await db.query(
    `INSERT INTO parse_cache (parse_hash, kind, result) VALUES ($1, 'post', $2)
     ON CONFLICT (parse_hash) DO UPDATE SET kind = 'post', result = EXCLUDED.result WHERE parse_cache.result IS NULL`,
    [hash, JSON.stringify(result)],
  );
}

/** Which of these hashes Valky has already read. */
export async function knownHashes(db: Db, hashes: string[]): Promise<string[]> {
  if (!hashes.length) return [];
  const { rows } = await db.query(`SELECT parse_hash FROM parse_cache WHERE parse_hash = ANY($1::text[])`, [hashes]);
  return (rows as Row[]).map((r) => String(r.parse_hash));
}

/** Records posts the scraper has sent through the AI, including the ones that held no drive. */
export async function markSeen(db: Db, hashes: string[]) {
  if (!hashes.length) return;
  await db.query(
    `INSERT INTO parse_cache (parse_hash, kind) SELECT h, 'seen' FROM unnest($1::text[]) AS h ON CONFLICT (parse_hash) DO NOTHING`,
    [hashes],
  );
}
