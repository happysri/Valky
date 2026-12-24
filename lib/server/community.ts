import type { Db, IngestItem } from "./ingest";
import { parseHash } from "./parsehash";

type Row = Record<string, unknown>;

/** At most this many contribution credits per user in any 24 hours, so credits cannot be farmed. */
export const DAILY_REWARD_CAP = 2;
/** At most this many community drives per user in any 24 hours, rewarded or not. */
export const DAILY_ADD_CAP = 10;

export type AddResult = { status: "added" } | { status: "duplicate" } | { status: "capped" };

/**
 * Saves a drive a user found elsewhere. It goes in as 'pending': students do not see it
 * until the admin approves it, and the +1 credit is paid at that moment (see queue.ts).
 * The insert is skipped when the same company + date + area already exists, and the
 * contribution row is written only for a real insert.
 */
export async function addCommunityDrive(db: Db, userId: string, item: IngestItem, sourceText: string | null): Promise<AddResult> {
  const recent = await db.query(`SELECT count(*)::int AS n FROM community_adds WHERE user_id = $1 AND created_at > now() - interval '24 hours'`, [userId]);
  if (Number((recent.rows[0] as Row).n) >= DAILY_ADD_CAP) return { status: "capped" };

  const { rows } = await db.query(
    `WITH ins AS (
       INSERT INTO walkins
         (company, role, city, area, landmark, venue, drive_date, start_time, end_time, skills, role_type, ingest_source, verified, source_type, end_date, status, parse_hash)
       VALUES ($2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'community', false, NULL, $14, 'pending', $15)
       ON CONFLICT (lower(btrim(company)), drive_date, lower(btrim(area))) DO NOTHING
       RETURNING id
     ), added AS (
       INSERT INTO community_adds (user_id, walkin_id, source_text, rewarded)
       SELECT $1, ins.id, $13, false FROM ins
       RETURNING id
     )
     SELECT (SELECT count(*) FROM ins)::int AS inserted, (SELECT count(*) FROM added)::int AS logged`,
    [
      userId,
      item.company,
      item.role,
      item.city,
      item.area,
      item.landmark ?? null,
      item.venue ?? null,
      item.date,
      item.startTime,
      item.endTime ?? null,
      item.skills,
      item.roleType ?? null,
      sourceText,
      item.endDate && item.endDate !== item.date ? item.endDate : null,
      sourceText ? parseHash(sourceText) : null,
    ],
  );
  const row = rows[0] as Row | undefined;
  if (!row || Number(row.inserted) === 0) return { status: "duplicate" };
  return { status: "added" };
}
