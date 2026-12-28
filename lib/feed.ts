import { HYD_AREAS } from "./areas";
import { OTHER_AREAS, cityInfo, cityOfName, type Point } from "./city";
import { daysUntil } from "./external";
import type { RoleType, Walkin } from "./types";

/**
 * An approved drive as the public feed sends it. Dates are absolute; each phone works out
 * "today / tomorrow" for itself.
 */
export type FeedDrive = {
  id: string;
  company: string;
  role: string;
  city: string;
  area: string;
  landmark: string | null;
  venue: string | null;
  lat: number | null;
  lng: number | null;
  /** First day, YYYY-MM-DD. */
  date: string;
  days: number;
  start: string;
  end: string | null;
  eligibility: string | null;
  salary: string | null;
  skills: string[];
  roleType: RoleType | null;
  source: "direct" | "drive";
  /** Pasted in by a student, then approved. */
  community: boolean;
  /** When the admin last confirmed the drive (ISO). */
  verifiedAt: string;
  /** Last entry time the admin confirmed, 24h HH:MM. */
  gateCutoff: string | null;
  /** How the admin checked it (a key from lib/verify.ts). Missing on older copies kept on a phone. */
  verifyMethod?: string | null;
};

export const NO_FEED: FeedDrive[] = [];
const NOT_STATED = "Not stated in the post";

/** Where to measure distances from when a drive has no coordinates: the centre of its area, else of its city. */
export function drivePoint(city: string, area: string): Point {
  const key = cityOfName(city);
  const areas = key === "hyd" ? HYD_AREAS : OTHER_AREAS[key];
  const hit = Object.keys(areas).find((n) => n.toLowerCase() === area.trim().toLowerCase());
  return hit ? areas[hit] : cityInfo(key).centres[0];
}

const addMinutes = (hhmm: string, min: number) => {
  const [h, m] = hhmm.split(":").map(Number);
  const t = Math.min(23 * 60 + 59, h * 60 + m + min);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

/** Presents an approved drive as a regular walk-in. Anything the post did not say is labelled, never invented. Null once it is over. */
export function feedToWalkin(d: FeedDrive, today: Date): Walkin | null {
  const dayOffset = daysUntil(d.date, today);
  const days = Math.min(3, Math.max(1, Math.floor(d.days || 1)));
  if (dayOffset + days - 1 < 0) return null;
  const point = d.lat != null && d.lng != null ? { lat: d.lat, lng: d.lng } : drivePoint(d.city, d.area);
  return {
    id: d.id,
    company: d.company,
    role: d.role,
    city: d.city,
    area: d.area,
    venue: d.venue || `${d.area} (exact address: see the post)`,
    lat: point.lat,
    lng: point.lng,
    dayOffset,
    ...(days > 1 ? { days } : {}),
    start: d.start,
    // A post that gives only a start time: assume a three-hour window so the planner has something to work with.
    end: d.end || addMinutes(d.start, 180),
    eligibility: d.eligibility || NOT_STATED,
    salary: d.salary || NOT_STATED,
    skills: d.skills,
    documents: ["Printed resume", "Government photo ID", "Passport-size photo"],
    landmark: d.landmark || "Landmark not stated",
    roleType: d.roleType ?? "nonit",
    source: d.source,
    verified: true,
    crowd: "active",
    rounds: [],
    hr: NOT_STATED,
    ref: `VLK-${d.id.replace(/-/g, "").slice(0, 6).toUpperCase()}`,
    floor: NOT_STATED,
    reports: 0,
    verifiedAt: d.verifiedAt,
    ...(d.gateCutoff ? { gateCutoff: d.gateCutoff } : {}),
    ...(d.verifyMethod ? { verifyMethod: d.verifyMethod } : {}),
    ...(d.community ? { communityAdded: true } : {}),
  };
}
