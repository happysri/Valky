import { WALKINS } from "../data";
import { feedToWalkin, type FeedDrive } from "../feed";
import type { RoleType, Walkin } from "../types";
import { db } from "./db";
import type { Db } from "./ingest";

type Row = Record<string, unknown>;
const hhmm = (v: unknown) => (v == null ? null : String(v).slice(0, 5));
const ROLE_TYPES: RoleType[] = ["it", "nonit", "voice", "finance", "core"];

/**
 * The public feed: approved drives whose last day has not passed (India time).
 * 'pending', 'rejected' and 'quarantined' rows never leave the database, and a fee-flagged
 * row is excluded even if it were somehow marked approved.
 */
export async function loadFeed(db: Db): Promise<FeedDrive[]> {
  const { rows } = await db.query(
    `SELECT id, company, role, city, area, landmark, venue, lat, lng,
            to_char(drive_date, 'YYYY-MM-DD') AS day,
            COALESCE(end_date - drive_date, 0) + 1 AS days,
            start_time, end_time, eligibility, salary, skills, role_type, source_type, ingest_source, verified_at, gate_cutoff, verify_method
     FROM walkins
     WHERE status = 'approved' AND NOT fee_flag AND verified_at IS NOT NULL
       AND COALESCE(end_date, drive_date) >= (now() AT TIME ZONE 'Asia/Kolkata')::date
     ORDER BY drive_date, start_time
     LIMIT 300`,
    [],
  );
  return (rows as Row[]).map((r) => ({
    id: String(r.id),
    company: String(r.company),
    role: String(r.role),
    city: String(r.city),
    area: String(r.area),
    landmark: (r.landmark as string | null) ?? null,
    venue: (r.venue as string | null) ?? null,
    lat: r.lat == null ? null : Number(r.lat),
    lng: r.lng == null ? null : Number(r.lng),
    date: String(r.day),
    days: Number(r.days),
    start: hhmm(r.start_time)!,
    end: hhmm(r.end_time),
    eligibility: (r.eligibility as string | null) ?? null,
    salary: (r.salary as string | null) ?? null,
    skills: Array.isArray(r.skills) ? (r.skills as string[]) : [],
    roleType: ROLE_TYPES.find((t) => t === r.role_type) ?? null,
    source: r.source_type === "direct" ? "direct" : "drive",
    community: r.ingest_source === "community",
    verifiedAt: new Date(r.verified_at as string).toISOString(),
    gateCutoff: hhmm(r.gate_cutoff),
    verifyMethod: (r.verify_method as string | null) ?? null,
  }));
}

/** "Now" in India as a plain local date, so day offsets match what a phone in India works out. */
const indiaNow = () => new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));

let cache: { at: number; drives: Walkin[] } | null = null;
const CACHE_MS = 20_000;
/** Called after an admin decision so the gate and feedback routes see it at once (on this instance). */
export const forgetListedDrives = () => {
  cache = null;
};

/**
 * Every drive a student can see: the built-in listings plus the approved ones, as the gate
 * and feedback routes need them. Briefly cached; a database hiccup falls back to the built-ins.
 */
export async function listedDrives(): Promise<Walkin[]> {
  if (!process.env.DATABASE_URL) return WALKINS;
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.drives;
  try {
    const today = indiaNow();
    const live = (await loadFeed(db())).map((d) => feedToWalkin(d, today)).filter((w): w is Walkin => w !== null);
    cache = { at: Date.now(), drives: [...WALKINS, ...live] };
    return cache.drives;
  } catch (error) {
    console.error("Could not load approved drives", error);
    return WALKINS;
  }
}
