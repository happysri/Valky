import { WINDOW_MIN, computeGate, type DriveGate, type GateRow } from "../gate";
import type { Db } from "./ingest";

type Row = Record<string, unknown>;

/** A user can file at most this many gate-closed reports in 24 hours, across all drives. */
export const DAILY_REPORT_CAP = 6;

/** Every report filed since midnight India time, replayed into per-drive state. */
export async function loadGates(db: Db): Promise<Record<string, DriveGate>> {
  const { rows } = await db.query(
    `SELECT walkin_key, user_id, kind, created_at FROM gate_reports
     WHERE created_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
     ORDER BY created_at`,
    [],
  );
  const list: GateRow[] = (rows as Row[]).map((r) => ({
    drive: String(r.walkin_key),
    user: String(r.user_id),
    kind: r.kind === "open" ? "open" : "closed",
    at: new Date(r.created_at as string).getTime(),
  }));
  return computeGate(list, Date.now());
}

export type ReportResult = "saved" | "repeat" | "capped";

/**
 * Records "gate closed / slots full". One per user per drive per window, so a single
 * account can never count twice towards the consensus. `near` is true when a shared
 * location was verified against the venue, null when no location was shared; the
 * coordinates themselves are never stored.
 */
export async function reportClosed(db: Db, userId: string, drive: string, near: boolean | null): Promise<ReportResult> {
  const cap = await db.query(
    `SELECT count(*)::int AS n FROM gate_reports
     WHERE user_id = $1 AND kind = 'closed' AND created_at > now() - interval '24 hours'`,
    [userId],
  );
  if (Number((cap.rows[0] as Row).n) >= DAILY_REPORT_CAP) return "capped";
  const { rows } = await db.query(
    `INSERT INTO gate_reports (user_id, walkin_key, kind, near)
     SELECT $1, $2, 'closed', $3
     WHERE NOT EXISTS (
       SELECT 1 FROM gate_reports
       WHERE user_id = $1 AND walkin_key = $2 AND kind = 'closed'
         AND created_at > now() - make_interval(mins => $4)
     )
     RETURNING id`,
    [userId, drive, near, WINDOW_MIN],
  );
  return rows.length ? "saved" : "repeat";
}

/** Records "I'm here, still open". One per user per drive per day. */
export async function reportOpen(db: Db, userId: string, drive: string, near: boolean | null): Promise<"saved" | "repeat"> {
  const { rows } = await db.query(
    `INSERT INTO gate_reports (user_id, walkin_key, kind, near)
     SELECT $1, $2, 'open', $3
     WHERE NOT EXISTS (
       SELECT 1 FROM gate_reports
       WHERE user_id = $1 AND walkin_key = $2 AND kind = 'open'
         AND created_at > now() - interval '24 hours'
     )
     RETURNING id`,
    [userId, drive, near],
  );
  return rows.length ? "saved" : "repeat";
}
