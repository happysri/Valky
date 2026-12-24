import { time12 } from "./format";
import { runsOn } from "./multiday";
import type { Walkin } from "./types";

/** Distinct users who must report within WINDOW_MIN before anything is shown publicly. */
export const REPORTS_NEEDED = 3;
export const WINDOW_MIN = 45;
/** A standing alert, and a crowd check-in, stop counting this long after the last report behind them. */
export const EXPIRY_MIN = 60;
/** A shared location must be within this straight-line distance of the venue. */
export const NEAR_KM = 1.5;
/** A fix vaguer than this cannot prove or disprove proximity, so it is treated as "not shared". */
export const MAX_ACCURACY_M = 1500;
/** Reports open this many minutes before the drive starts (people queue early). */
const LEAD_MIN = 60;

/** `until`: when the alert lapses unless someone reports again. */
export type GateAlert = { at: string; count: number; until?: string };
/** Public, anonymous state: which drives carry an alert, and which had one cleared. */
export type GateStatus = {
  alerts: Record<string, GateAlert>;
  cleared: Record<string, { at: string }>;
  /** Multi-day drives where an earlier day's attendees reported the positions filled. */
  filled?: Record<string, { day: number; count: number }>;
};
export const NO_GATE_STATUS: GateStatus = { alerts: {}, cleared: {} };

export type GateRow = { drive: string; user: string; kind: "closed" | "open"; at: number };
export type DriveGate = { alertAt: number | null; clearedAt: number | null; count: number; recent: number; lastAt?: number };

const WINDOW_MS = WINDOW_MIN * 60 * 1000;
const EXPIRY_MS = EXPIRY_MIN * 60 * 1000;

/**
 * Replays today's reports in time order.
 * - An alert starts when REPORTS_NEEDED different users have reported within WINDOW_MIN of each other.
 * - A "still open" report wipes the slate: it takes REPORTS_NEEDED fresh reports to raise the alert again.
 * - With `now` given, an alert lapses EXPIRY_MIN after the latest "closed" report: a gate that
 *   was full at 10:00 says nothing about 11:30, so old reports stop warning people off.
 */
export function computeGate(rows: GateRow[], now?: number): Record<string, DriveGate> {
  const out: Record<string, DriveGate & { closed: { user: string; at: number }[] }> = {};
  for (const r of [...rows].sort((a, b) => a.at - b.at)) {
    const d = (out[r.drive] ??= { alertAt: null, clearedAt: null, count: 0, recent: 0, closed: [] });
    if (r.kind === "open") {
      // Only meaningful against a standing alert; stray ones are ignored.
      if (d.alertAt === null) continue;
      d.closed = [];
      d.alertAt = null;
      d.clearedAt = r.at;
      d.count = 0;
      d.recent = 0;
      continue;
    }
    // An alert that lapsed before this report came in starts again from nothing.
    if (now !== undefined && d.alertAt !== null && d.lastAt !== undefined && r.at - d.lastAt >= EXPIRY_MS) {
      d.closed = [];
      d.alertAt = null;
    }
    d.closed.push({ user: r.user, at: r.at });
    d.lastAt = r.at;
    d.count = new Set(d.closed.map((c) => c.user)).size;
    d.recent = new Set(d.closed.filter((c) => c.at > r.at - WINDOW_MS).map((c) => c.user)).size;
    if (d.alertAt === null && d.recent >= REPORTS_NEEDED) {
      d.alertAt = r.at;
      d.clearedAt = null;
    }
  }
  if (now !== undefined) {
    for (const d of Object.values(out)) {
      if (d.alertAt !== null && d.lastAt !== undefined && now - d.lastAt >= EXPIRY_MS) {
        d.alertAt = null;
        d.count = 0;
        d.recent = 0;
        d.closed = [];
      }
    }
  }
  return out;
}

/** Drops alerts whose time is up. Used on the phone too, where the last fetched state can be old (offline). */
export function pruneStatus(status: GateStatus, now: number): GateStatus {
  const stale = Object.entries(status.alerts).filter(([, a]) => a.until && Date.parse(a.until) <= now);
  if (!stale.length) return status;
  const alerts = { ...status.alerts };
  for (const [id] of stale) delete alerts[id];
  return { ...status, alerts };
}

/** A crowd check-in counts for EXPIRY_MIN from when it was made; older ones (and ones with no time) do not. */
export function freshCheckIn<T extends { day: string; at?: number }>(c: T | undefined, today: string, now: number): T | null {
  return c && c.day === today && c.at !== undefined && now - c.at < EXPIRY_MS ? c : null;
}

export function toStatus(gates: Record<string, DriveGate>): GateStatus {
  const status: GateStatus = { alerts: {}, cleared: {} };
  for (const [drive, g] of Object.entries(gates)) {
    if (g.alertAt !== null) {
      status.alerts[drive] = { at: new Date(g.alertAt).toISOString(), count: g.count, until: new Date((g.lastAt ?? g.alertAt) + EXPIRY_MS).toISOString() };
    }
    else if (g.clearedAt !== null) status.cleared[drive] = { at: new Date(g.clearedAt).toISOString() };
  }
  return status;
}

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Gate reports are only taken for a drive happening today, from an hour before it opens until it ends. */
export function gateReportable(w: Pick<Walkin, "dayOffset" | "start" | "end" | "days" | "startOffset">, hhmm: string) {
  const now = toMinutes(hhmm);
  return runsOn(w, 0) && now >= toMinutes(w.start) - LEAD_MIN && now < toMinutes(w.end);
}

export const hhmmOf = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** Clock time of an ISO timestamp on this device, e.g. "11:05 AM". */
export const clockTime = (iso: string) => time12(hhmmOf(new Date(iso)));

/**
 * The public wording. It reports what candidates said and asks the reader to verify;
 * it never states that the company cancelled or closed anything.
 */
export function alertText(alert: GateAlert) {
  return `Candidate Alert (${clockTime(alert.at)}): ${alert.count} attendees reported gate closed / slots full. Verify before traveling.`;
}
