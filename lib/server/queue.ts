import { DAILY_REWARD_CAP } from "./community";
import type { Db } from "./ingest";

type Row = Record<string, unknown>;

export const QUEUE_STATUSES = ["pending", "quarantined", "approved", "rejected"] as const;
export type QueueStatus = (typeof QUEUE_STATUSES)[number];

export type QueueDrive = {
  id: string;
  company: string;
  role: string;
  city: string;
  area: string;
  landmark: string | null;
  venue: string | null;
  date: string;
  endDate: string | null;
  start: string;
  end: string | null;
  eligibility: string | null;
  salary: string | null;
  source: string | null;
  sourceUrl: string | null;
  /** The post as it was found: from the scraper, or from the student who pasted it. */
  sourceText: string | null;
  status: QueueStatus;
  feeFlag: boolean;
  verifiedAt: string | null;
  gateCutoff: string | null;
  createdAt: string;
};

const hhmm = (v: unknown) => (v == null ? null : String(v).slice(0, 5));
const iso = (v: unknown) => (v == null ? null : new Date(v as string).toISOString());

const toDrive = (r: Row): QueueDrive => ({
  id: String(r.id),
  company: String(r.company),
  role: String(r.role),
  city: String(r.city),
  area: String(r.area),
  landmark: (r.landmark as string | null) ?? null,
  venue: (r.venue as string | null) ?? null,
  date: String(r.drive_day),
  endDate: (r.end_day as string | null) ?? null,
  start: hhmm(r.start_time)!,
  end: hhmm(r.end_time),
  eligibility: (r.eligibility as string | null) ?? null,
  salary: (r.salary as string | null) ?? null,
  source: (r.ingest_source as string | null) ?? null,
  sourceUrl: (r.source_url as string | null) ?? null,
  sourceText: (r.post as string | null) ?? null,
  status: r.status as QueueStatus,
  feeFlag: Boolean(r.fee_flag),
  verifiedAt: iso(r.verified_at),
  gateCutoff: hhmm(r.gate_cutoff),
  createdAt: iso(r.created_at)!,
});

const INDIA_TODAY = `(now() AT TIME ZONE 'Asia/Kolkata')::date`;

/**
 * Drives in one state, soonest first, with a count per state for the tab labels.
 * Drives whose last day has passed are left out: there is nothing to decide about them.
 */
export async function listQueue(db: Db, status: QueueStatus): Promise<{ drives: QueueDrive[]; counts: Record<QueueStatus, number> }> {
  const live = `COALESCE(w.end_date, w.drive_date) >= ${INDIA_TODAY}`;
  const { rows } = await db.query(
    `SELECT w.*, to_char(w.drive_date, 'YYYY-MM-DD') AS drive_day, to_char(w.end_date, 'YYYY-MM-DD') AS end_day,
            COALESCE(w.source_text, c.source_text) AS post
     FROM walkins w LEFT JOIN community_adds c ON c.walkin_id = w.id
     WHERE w.status = $1 AND ${live}
     ORDER BY w.drive_date, w.start_time, w.created_at
     LIMIT 200`,
    [status],
  );
  const tally = await db.query(`SELECT w.status, count(*)::int AS n FROM walkins w WHERE ${live} GROUP BY w.status`, []);
  const counts = { pending: 0, quarantined: 0, approved: 0, rejected: 0 } as Record<QueueStatus, number>;
  for (const r of tally.rows as Row[]) counts[r.status as QueueStatus] = Number(r.n);
  return { drives: (rows as Row[]).map(toDrive), counts };
}

export type ApproveResult = { ok: true; credited: boolean } | { ok: false; reason: "missing" | "fee" };

/**
 * Lists a drive publicly and stamps it "verified" as of now. Approving an already approved
 * drive re-verifies it for today. The gate cutoff is the admin's value, else the one already
 * stored, else the drive's end time. A fee-flagged drive is refused: it has to be cleared
 * first (clearFeeFlag), which is a separate, deliberate step.
 *
 * A community-pasted drive pays its contributor +1 credit here, once, within the daily cap.
 */
export async function approveDrive(db: Db, id: string, gateCutoff: string | null, method: string): Promise<ApproveResult> {
  const { rows } = await db.query(
    `WITH up AS (
       UPDATE walkins
       SET status = 'approved', verified = true, source_type = COALESCE(source_type, 'drive'),
           verified_at = now(), reviewed_at = now(), updated_at = now(), review_note = NULL,
           gate_cutoff = COALESCE($2::time, gate_cutoff, end_time), verify_method = $4
       WHERE id = $1 AND status IN ('pending', 'approved') AND NOT fee_flag
       RETURNING id
     ), paid AS (
       UPDATE community_adds c SET rewarded = true
       FROM up
       WHERE c.walkin_id = up.id AND NOT c.rewarded
         AND (SELECT count(*) FROM community_adds x
              WHERE x.user_id = c.user_id AND x.rewarded AND x.created_at > now() - interval '24 hours') < $3
       RETURNING c.user_id
     ), credit AS (
       UPDATE resume_credits r SET balance = balance + 1, updated_at = now()
       FROM paid WHERE r.user_id = paid.user_id
       RETURNING 1
     )
     SELECT (SELECT count(*) FROM up)::int AS n, (SELECT count(*) FROM credit)::int AS credited,
            (SELECT fee_flag FROM walkins WHERE id = $1) AS fee`,
    [id, gateCutoff, DAILY_REWARD_CAP, method],
  );
  const row = rows[0] as Row;
  if (Number(row.n) === 1) return { ok: true, credited: Number(row.credited) > 0 };
  return { ok: false, reason: row.fee === true ? "fee" : "missing" };
}

/** Takes a drive out of (or keeps it out of) the public feed. The row stays, so the same post cannot be ingested again. */
export async function rejectDrive(db: Db, id: string, scam: boolean): Promise<boolean> {
  const { rows } = await db.query(
    `UPDATE walkins SET status = 'rejected', verified = false, verified_at = NULL, reviewed_at = now(), updated_at = now(),
            review_note = $2, fee_flag = fee_flag OR $3
     WHERE id = $1 AND status <> 'rejected' RETURNING id`,
    [id, scam ? "scam" : "rejected", scam],
  );
  return rows.length === 1;
}

/** Changes the gate cutoff of a drive (null clears it). */
export async function setGateCutoff(db: Db, id: string, gateCutoff: string | null): Promise<boolean> {
  const { rows } = await db.query(`UPDATE walkins SET gate_cutoff = $2::time, updated_at = now() WHERE id = $1 RETURNING id`, [id, gateCutoff]);
  return rows.length === 1;
}

/** The admin read the post and it does not ask for money: move it from quarantine to pending. */
export async function clearFeeFlag(db: Db, id: string): Promise<boolean> {
  const { rows } = await db.query(
    `UPDATE walkins SET status = 'pending', fee_flag = false, reviewed_at = now(), updated_at = now(), review_note = 'fee flag cleared by admin'
     WHERE id = $1 AND status = 'quarantined' RETURNING id`,
    [id],
  );
  return rows.length === 1;
}
