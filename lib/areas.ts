import { OTHER_ALIASES, OTHER_AREAS, activeCityKey } from "./city";
import { metroFare, roadKm, type Point } from "./geo";

/**
 * Approximate centre points of Hyderabad localities. Used for two things: the
 * user's PG / hostel area, and placing a pasted walk-in that names only an area.
 * They are area centres, not venue addresses, so distances from them are rough.
 */
export const HYD_AREAS: Record<string, Point> = {
  "Hitech City": { lat: 17.4435, lng: 78.3772 },
  Madhapur: { lat: 17.4483, lng: 78.3915 },
  Gachibowli: { lat: 17.4401, lng: 78.3489 },
  Kondapur: { lat: 17.4622, lng: 78.3568 },
  Raidurg: { lat: 17.426, lng: 78.38 },
  "Financial District": { lat: 17.4146, lng: 78.342 },
  Nanakramguda: { lat: 17.417, lng: 78.344 },
  Manikonda: { lat: 17.401, lng: 78.39 },
  "Jubilee Hills": { lat: 17.4325, lng: 78.407 },
  "Banjara Hills": { lat: 17.4126, lng: 78.4482 },
  Ameerpet: { lat: 17.4375, lng: 78.4483 },
  "SR Nagar": { lat: 17.441, lng: 78.442 },
  Panjagutta: { lat: 17.4254, lng: 78.4505 },
  Somajiguda: { lat: 17.4239, lng: 78.4611 },
  Begumpet: { lat: 17.4447, lng: 78.4664 },
  Secunderabad: { lat: 17.4399, lng: 78.4983 },
  Kukatpally: { lat: 17.4849, lng: 78.4138 },
  KPHB: { lat: 17.4933, lng: 78.3996 },
  Miyapur: { lat: 17.4969, lng: 78.3548 },
  Himayatnagar: { lat: 17.402, lng: 78.485 },
  Abids: { lat: 17.393, lng: 78.4745 },
  Koti: { lat: 17.385, lng: 78.486 },
  Nampally: { lat: 17.3924, lng: 78.467 },
  Mehdipatnam: { lat: 17.3959, lng: 78.4312 },
  Dilsukhnagar: { lat: 17.3688, lng: 78.5247 },
  "LB Nagar": { lat: 17.3457, lng: 78.5522 },
  Uppal: { lat: 17.4018, lng: 78.5602 },
  Habsiguda: { lat: 17.4081, lng: 78.5412 },
  Tarnaka: { lat: 17.4284, lng: 78.5386 },
  ECIL: { lat: 17.472, lng: 78.572 },
};

/** Area centres of the active city. */
export function cityAreas(): Record<string, Point> {
  const key = activeCityKey();
  return key === "hyd" ? HYD_AREAS : OTHER_AREAS[key];
}
/** Centre of a named area in the active city; null when the name belongs to another city or is empty. */
export const areaPoint = (name: string): Point | null => cityAreas()[name] ?? null;
export const areaNames = () => Object.keys(cityAreas()).sort((a, b) => a.localeCompare(b));

/** Spellings people actually type in forwards. */
const ALIASES: Record<string, string> = {
  "hi-tech city": "Hitech City",
  "hi tech city": "Hitech City",
  hitec: "Hitech City",
  "hitec city": "Hitech City",
  mindspace: "Hitech City",
  "cyber towers": "Hitech City",
  "kukatpally housing board": "KPHB",
  punjagutta: "Panjagutta",
  "s r nagar": "SR Nagar",
  "s.r. nagar": "SR Nagar",
  "l b nagar": "LB Nagar",
  "l.b. nagar": "LB Nagar",
  "dsnr": "Dilsukhnagar",
  "wipro circle": "Financial District",
  "gachibowly": "Gachibowli",
};

/** The known area a piece of text names. A real area name beats a landmark nickname ("Mindspace, Madhapur" is Madhapur); then the longest match wins. Null when none. */
export function findArea(text: string): string | null {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const t = ` ${norm(text)} `;
  const pick = (names: [string, string][]) => {
    let best: { name: string; len: number; at: number } | null = null;
    for (const [needle, name] of names) {
      const at = t.indexOf(` ${norm(needle)} `);
      if (at !== -1 && (!best || needle.length > best.len || (needle.length === best.len && at < best.at))) best = { name, len: needle.length, at };
    }
    return best?.name ?? null;
  };
  return (
    pick(areaNames().map((n) => [n.toLowerCase(), n] as [string, string])) ??
    pick(Object.entries(activeCityKey() === "hyd" ? ALIASES : OTHER_ALIASES[activeCityKey() as "blr" | "chn" | "apc"]))
  );
}

/* ---------- Pocket budget ---------- */

/** Two resume copies and an ID copy at about ₹2 a page. */
export const PRINT_COST = 10;

export const BUDGETS = [100, 150] as const;
export type Budget = (typeof BUDGETS)[number] | null;

/**
 * What a day at this drive costs from the user's area: Metro there and back plus printing.
 * Metro is used as the upper bound because a city bus on the same route is usually cheaper.
 */
export function dayCost(home: Point, venue: Point) {
  const km = roadKm(home, venue);
  const oneWay = metroFare(km);
  return { km, travel: oneWay * 2, print: PRINT_COST, total: oneWay * 2 + PRINT_COST };
}

/* ---------- Shared auto / cab ---------- */

const CAB_BASE = 50;
const CAB_RATE = 18;
/** Rough city cab estimate: base fare plus a per-km rate. Surge is not included. */
export const cabFare = (km: number) => Math.round(CAB_BASE + km * CAB_RATE);
export const splitEach = (total: number, people: number) => Math.ceil(total / people);
