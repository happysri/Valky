import { REPORTS_TO_HOLD, type ReportReason } from "../reports";
import type { Db } from "./ingest";

type Row = Record<string, unknown>;

/** Stores (or updates) one user's report on one drive. */
export async function submitReport(db: Db, userId: string, key: string, reason: ReportReason): Promise<void> {
  await db.query(
    `INSERT INTO drive_reports (user_id, walkin_key, reason) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, walkin_key) DO UPDATE SET reason = EXCLUDED.reason, created_at = now()`,
    [userId, key, reason],
  );
}

/**
 * Listings kept out of the feed: removed by the admin, or reported by enough distinct
 * users since the admin last dismissed the reports.
 */
export async function heldKeys(db: Db): Promise<string[]> {
  const { rows } = await db.query(
    `SELECT walkin_key FROM drive_report_reviews WHERE decision = 'removed'
     UNION
     SELECT r.walkin_key FROM drive_reports r
       LEFT JOIN drive_report_reviews v ON v.walkin_key = r.walkin_key
      WHERE v.walkin_key IS NULL OR (v.decision = 'dismissed' AND r.created_at > v.decided_at)
      GROUP BY r.walkin_key HAVING count(DISTINCT r.user_id) >= $1`,
    [REPORTS_TO_HOLD],
  );
  return (rows as Row[]).map((r) => String(r.walkin_key));
}

export type ReportedDrive = { key: string; total: number; reasons: Partial<Record<ReportReason, number>>; latest: string; held: boolean; decision: "dismissed" | "removed" | null };

/** Admin view: every listing with reports not yet dismissed, most reported first. Never says who reported. */
export async function listReported(db: Db): Promise<ReportedDrive[]> {
  const { rows } = await db.query(
    `SELECT r.walkin_key, r.reason, count(DISTINCT r.user_id)::int AS c, max(r.created_at) AS latest, v.decision
       FROM drive_reports r
       LEFT JOIN drive_report_reviews v ON v.walkin_key = r.walkin_key
      WHERE v.walkin_key IS NULL OR v.decision = 'removed' OR r.created_at > v.decided_at
      GROUP BY r.walkin_key, r.reason, v.decision`,
    [],
  );
  const out = new Map<string, ReportedDrive>();
  for (const r of rows as Row[]) {
    const key = String(r.walkin_key);
    const d = out.get(key) ?? { key, total: 0, reasons: {}, latest: "", held: false, decision: (r.decision as ReportedDrive["decision"]) ?? null };
    d.reasons[r.reason as ReportReason] = Number(r.c);
    d.total += Number(r.c);
    const at = new Date(r.latest as string).toISOString();
    if (at > d.latest) d.latest = at;
    out.set(key, d);
  }
  for (const d of out.values()) d.held = d.decision === "removed" || d.total >= REPORTS_TO_HOLD;
  return [...out.values()].sort((a, b) => b.total - a.total || b.latest.localeCompare(a.latest));
}

/** The admin's decision. 'dismissed' puts the listing back; 'removed' keeps it out. */
export async function reviewReports(db: Db, key: string, decision: "dismissed" | "removed"): Promise<void> {
  await db.query(
    `INSERT INTO drive_report_reviews (walkin_key, decision) VALUES ($1, $2)
     ON CONFLICT (walkin_key) DO UPDATE SET decision = EXCLUDED.decision, decided_at = now()`,
    [key, decision],
  );
}
