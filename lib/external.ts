import type { RoleType, Walkin } from "./types";

/** A walk-in the user pasted in from elsewhere. Lives on their device. */
export type ExternalDrive = {
  id: string;
  company: string;
  role: string;
  /** First day, YYYY-MM-DD. */
  date: string;
  /** Consecutive days the drive runs (1 to 3). Missing on drives saved before multi-day support. */
  days?: number;
  start: string;
  end: string;
  /** Area as the post wrote it. */
  area: string;
  /** Known area whose centre stands in for the venue in distance estimates. */
  near: string;
  lat: number;
  lng: number;
  landmark: string;
  venue: string;
  skills: string[];
  roleType: RoleType;
  /** City the drive is in. Missing on drives saved before city hubs: Hyderabad. */
  city?: string;
  addedAt: string;
  /** "added": saved to Valky. "duplicate": Valky already had it. "local": only on this phone. */
  shared: "added" | "duplicate" | "local";
};

export const NO_EXTERNALS: ExternalDrive[] = [];
export const isExternalId = (id: string) => id.startsWith("x-");
export const driveKey = (d: { company: string; date: string; area: string }) => `${d.company.trim().toLowerCase()}|${d.date}|${d.area.trim().toLowerCase()}`;

const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Days from today to an ISO date; negative when it has passed. */
export function daysUntil(date: string, today: Date) {
  const [y, m, d] = date.split("-").map(Number);
  return Math.round((new Date(y, m - 1, d).getTime() - midnight(today)) / 86400000);
}

const NOT_STATED = "Not stated in the post";

/**
 * Presents a pasted drive as a regular walk-in so every tool works on it. Anything the
 * post did not say is labelled as such, never invented. Returns null once the date has passed.
 */
export function toWalkin(e: ExternalDrive, today: Date): Walkin | null {
  const dayOffset = daysUntil(e.date, today);
  const days = Math.min(3, Math.max(1, Math.floor(e.days ?? 1)));
  if (dayOffset + days - 1 < 0) return null;
  return {
    id: e.id,
    company: e.company,
    role: e.role,
    city: e.city ?? "Hyderabad",
    area: e.area,
    venue: e.venue || `${e.area} (exact address: see the post)`,
    lat: e.lat,
    lng: e.lng,
    dayOffset,
    ...(days > 1 ? { days } : {}),
    start: e.start,
    end: e.end,
    eligibility: NOT_STATED,
    salary: NOT_STATED,
    skills: e.skills,
    documents: ["Printed resume", "Government photo ID", "Passport-size photo"],
    landmark: e.landmark || "Landmark not stated",
    roleType: e.roleType,
    source: null,
    verified: false,
    crowd: "active",
    rounds: [],
    hr: NOT_STATED,
    ref: "—",
    floor: NOT_STATED,
    reports: 0,
    community: e.shared === "local" ? "private" : "shared",
  };
}
