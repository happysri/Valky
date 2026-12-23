import type { DayTally, FeedbackInput, Insights, RealityKey, RoundKey } from "../feedback";
import { REALITY_KEYS, ROUND_KEYS } from "../feedback";
import type { Db } from "./ingest";

type Row = Record<string, unknown>;

/** At most this many feedback rewards per user in any 24 hours, so credits cannot be farmed. */
export const DAILY_REWARD_CAP = 3;

export type SubmitResult =
  | { status: "saved"; rewarded: boolean; credits: number | null }
  | { status: "duplicate" };

/**
 * Stores one user's feedback for one drive and grants the +1 credit, in a single
 * statement: the unique (user, drive) key means a second submission inserts
 * nothing and therefore credits nothing.
 */
export async function submitFeedback(db: Db, userId: string, drive: string, input: FeedbackInput, day = 1): Promise<SubmitResult> {
  const { rows } = await db.query(
    `WITH ins AS (
       INSERT INTO drive_feedback (user_id, walkin_key, reality, rounds, question, drive_day, rewarded)
       SELECT $1, $2, $3::text[], $4::text[], $5, $7,
              (SELECT count(*) FROM drive_feedback
               WHERE user_id = $1 AND rewarded AND created_at > now() - interval '24 hours') < $6
       ON CONFLICT (user_id, walkin_key) DO NOTHING
       RETURNING rewarded
     ), credit AS (
       UPDATE resume_credits SET balance = balance + 1, updated_at = now()
       WHERE user_id = $1 AND EXISTS (SELECT 1 FROM ins WHERE rewarded)
       RETURNING balance
     )
     SELECT (SELECT count(*) FROM ins)::int AS inserted,
            COALESCE((SELECT rewarded FROM ins), false) AS rewarded,
            (SELECT balance FROM credit) AS balance`,
    [userId, drive, input.reality, input.rounds, input.question, DAILY_REWARD_CAP, day],
  );
  const row = rows[0] as Row | undefined;
  if (!row || Number(row.inserted) === 0) return { status: "duplicate" };
  return { status: "saved", rewarded: Boolean(row.rewarded), credits: row.balance == null ? null : Number(row.balance) };
}

/**
 * Anonymous totals for one drive. Never returns who said what.
 * `beforeDay` limits a multi-day drive to the days before that one (the insider brief).
 */
export async function getInsights(db: Db, drive: string, beforeDay: number | null = null): Promise<Insights> {
  // 99 is past any real day number, so "no limit" needs no second query shape.
  const params = [drive, beforeDay ?? 99];
  const counts = await db.query(
    `SELECT 'n' AS kind, '' AS key, count(*)::int AS c FROM drive_feedback WHERE walkin_key = $1 AND drive_day < $2
     UNION ALL
     SELECT 'reality', k, count(*)::int FROM drive_feedback, unnest(reality) AS k WHERE walkin_key = $1 AND drive_day < $2 GROUP BY k
     UNION ALL
     SELECT 'round', k, count(*)::int FROM drive_feedback, unnest(rounds) AS k WHERE walkin_key = $1 AND drive_day < $2 GROUP BY k`,
    params,
  );
  const questions = await db.query(
    `SELECT question, created_at FROM drive_feedback
     WHERE walkin_key = $1 AND drive_day < $2 AND question IS NOT NULL
     ORDER BY created_at DESC LIMIT 5`,
    params,
  );

  const out: Insights = { attendees: 0, reality: {}, rounds: {}, questions: [] };
  for (const r of counts.rows as Row[]) {
    const key = String(r.key);
    if (r.kind === "n") out.attendees = Number(r.c);
    else if (r.kind === "reality" && (REALITY_KEYS as string[]).includes(key)) out.reality[key as RealityKey] = Number(r.c);
    else if (r.kind === "round" && (ROUND_KEYS as string[]).includes(key)) out.rounds[key as RoundKey] = Number(r.c);
  }
  out.questions = (questions.rows as Row[]).map((r) => ({ text: String(r.question), at: new Date(r.created_at as string).toISOString() }));
  return out;
}

/** Per drive and day: how many shared feedback and how many of them reported the positions filled. */
export async function loadDayTallies(db: Db, drives: string[]): Promise<Record<string, DayTally[]>> {
  if (drives.length === 0) return {};
  const { rows } = await db.query(
    `SELECT walkin_key, drive_day, count(*)::int AS attendees,
            count(*) FILTER (WHERE 'positions_filled' = ANY (reality))::int AS filled
     FROM drive_feedback WHERE walkin_key = ANY ($1::text[])
     GROUP BY walkin_key, drive_day`,
    [drives],
  );
  const out: Record<string, DayTally[]> = {};
  for (const r of rows as Row[]) {
    (out[String(r.walkin_key)] ??= []).push({ day: Number(r.drive_day), attendees: Number(r.attendees), filled: Number(r.filled) });
  }
  return out;
}
