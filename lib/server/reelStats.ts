import { HYD_AREAS } from "../areas";
import { CITIES, FARE_SLABS, OTHER_AREAS, cityOfName, offDayOf, type CityKey, type Point } from "../city";
import { WALKINS, sampleBrief } from "../data";
import { asksForFee } from "../extract";
import { ROUNDS } from "../feedback";
import { time12 } from "../format";
import { AUTO_RATE, BIKE_RATE, roadKm } from "../geo";
import { dayCount, dayNumberAt, runsOn } from "../multiday";
import { getInsights } from "./feedback";
import type { Db } from "./ingest";
import type { Day1Brief, FareFact, ReelStats, ReelWalkin } from "./reelTypes";

type Row = Record<string, unknown>;

/* ---------- Dates (India time) ---------- */

const IST = "Asia/Kolkata";
/** YYYY-MM-DD in India for an instant. */
export const istDay = (at: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(at);
/** Adds whole days to a YYYY-MM-DD string. */
export function addDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** A local-noon Date for a YYYY-MM-DD string, so weekday and holiday checks cannot slip a day. */
const noon = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/* ---------- Fares (the same estimates the app shows) ---------- */

/** Where a typical fresher starts from in each hub, and the trip used when a story has no listed drive. */
const ORIGIN: Record<CityKey, { name: string; point: Point; exampleTo: string; arrivalHub: string }> = {
  hyd: { name: "Ameerpet", point: HYD_AREAS.Ameerpet, exampleTo: "Hitech City", arrivalHub: "Secunderabad Station" },
  blr: { name: "Majestic", point: OTHER_AREAS.blr.Majestic, exampleTo: "Whitefield", arrivalHub: "KSR Bengaluru Station" },
  chn: { name: "Egmore", point: OTHER_AREAS.chn.Egmore, exampleTo: "Sholinganallur", arrivalHub: "Chennai Central" },
  apc: { name: "Governorpet", point: OTHER_AREAS.apc.Governorpet, exampleTo: "Benz Circle", arrivalHub: "Vijayawada Junction" },
};

const areaPoint = (city: CityKey, area: string): Point | null => {
  const table: Record<string, Point> = city === "hyd" ? HYD_AREAS : OTHER_AREAS[city];
  const hit = Object.keys(table).find((name) => name.toLowerCase() === area.trim().toLowerCase());
  return hit ? table[hit] : null;
};

const CAB_BASE = 50;
const CAB_RATE = 18;

export function fareBetween(city: CityKey, from: string, a: Point, to: string, b: Point): FareFact {
  const km = roadKm(a, b);
  const metro = FARE_SLABS[city].find(([max]) => km <= max)![1];
  const auto = Math.round(km * AUTO_RATE);
  const cab = Math.round(CAB_BASE + km * CAB_RATE);
  return {
    from,
    to,
    km: Math.round(km * 10) / 10,
    transit: CITIES.find((c) => c.key === city)!.transit,
    metro,
    bike: Math.round(km * BIKE_RATE),
    auto,
    cab,
    split3: Math.ceil(cab / 3),
    saved: Math.max(0, auto - metro),
  };
}

function fareTo(city: CityKey, area: string, venue: Point | null): FareFact | null {
  const origin = ORIGIN[city];
  const target = venue ?? areaPoint(city, area);
  if (!target) return null;
  // Vijayawada and Vizag share one hub: a trip between the two cities is not a city fare.
  if (roadKm(origin.point, target) > 60) return null;
  return fareBetween(city, origin.name, origin.point, area, target);
}

/* ---------- Listings ---------- */

type Listing = {
  id: string;
  company: string;
  role: string;
  city: string;
  area: string;
  landmark: string | null;
  venue: string | null;
  point: Point | null;
  start: string;
  end: string | null;
  eligibility: string | null;
  salary: string | null;
  skills: string[];
  direct: boolean;
  days: number;
  dayNumber: number;
};

/** A listing that asks candidates for money never reaches a script, whatever its verified flag says. */
const feeFree = (l: Listing) => !asksForFee([l.company, l.role, l.eligibility, l.salary, l.landmark, l.venue].filter(Boolean).join(" . "));

const toReelWalkin = (city: CityKey, l: Listing): ReelWalkin => ({
  company: l.company,
  role: l.role,
  area: l.area,
  city: l.city,
  landmark: l.landmark,
  time: l.end ? `${time12(l.start)} – ${time12(l.end)}` : `From ${time12(l.start)}`,
  direct: l.direct,
  salary: l.salary,
  eligibility: l.eligibility,
  skills: l.skills.slice(0, 6),
  days: l.days,
  dayNumber: l.dayNumber,
  fare: fareTo(city, l.area, l.point),
});

/** Employer-hosted drives first, then the ones that state a salary, then the earliest start. */
const rank = (a: Listing, b: Listing) =>
  Number(b.direct) - Number(a.direct) || Number(Boolean(b.salary)) - Number(Boolean(a.salary)) || a.start.localeCompare(b.start);

const roundLabel = (key: string) => ROUNDS.find((r) => r.key === key)?.label ?? key;

const daySpan = (first: string, last: string | null) => (last ? Math.round((Date.parse(`${last}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / 86400000) + 1 : 1);

async function fromDatabase(db: Db, date: string, names: string[]) {
  const onDay = `drive_date <= $1::date AND COALESCE(end_date, drive_date) >= $1::date AND lower(city) = ANY ($2::text[])`;
  const listed = await db.query(
    `SELECT id, company, role, city, area, landmark, venue, lat, lng,
            to_char(drive_date, 'YYYY-MM-DD') AS first_day, to_char(end_date, 'YYYY-MM-DD') AS last_day,
            to_char(start_time, 'HH24:MI') AS start_time, to_char(end_time, 'HH24:MI') AS end_time,
            eligibility, salary, skills, source_type
     FROM walkins
     WHERE verified AND ${onDay}
     ORDER BY (source_type = 'direct') DESC, start_time, created_at
     LIMIT 40`,
    [date, names],
  );
  const counts = await db.query(
    `SELECT count(*) FILTER (WHERE verified)::int AS verified, count(*)::int AS total FROM walkins WHERE ${onDay}`,
    [date, names],
  );
  const week = await db.query(
    `SELECT count(*)::int AS n FROM walkins
     WHERE verified AND drive_date <= $1::date + 6 AND COALESCE(end_date, drive_date) >= $1::date AND lower(city) = ANY ($2::text[])`,
    [date, names],
  );
  const gate = await db.query(`SELECT count(*)::int AS n FROM gate_reports WHERE kind = 'closed' AND created_at > now() - interval '24 hours'`, []);

  const listings: Listing[] = (listed.rows as Row[]).map((r) => {
    const first = String(r.first_day);
    const days = Math.min(3, Math.max(1, daySpan(first, r.last_day ? String(r.last_day) : null)));
    return {
      id: String(r.id),
      company: String(r.company),
      role: String(r.role),
      city: String(r.city),
      area: String(r.area),
      landmark: r.landmark ? String(r.landmark) : null,
      venue: r.venue ? String(r.venue) : null,
      point: r.lat != null && r.lng != null ? { lat: Number(r.lat), lng: Number(r.lng) } : null,
      start: String(r.start_time),
      end: r.end_time ? String(r.end_time) : null,
      eligibility: r.eligibility ? String(r.eligibility) : null,
      salary: r.salary ? String(r.salary) : null,
      skills: Array.isArray(r.skills) ? (r.skills as unknown[]).map(String) : [],
      direct: r.source_type === "direct",
      days,
      dayNumber: Math.min(days, daySpan(first, date)),
    };
  });

  // What attendees of the earlier days reported, for drives that are on their second or third day.
  const day1: Day1Brief[] = [];
  for (const l of listings.filter((x) => x.dayNumber > 1).slice(0, 3)) {
    const insights = await getInsights(db, l.id, l.dayNumber);
    if (insights.attendees === 0) continue;
    day1.push({
      company: l.company,
      day: l.dayNumber,
      attendees: insights.attendees,
      rounds: Object.entries(insights.rounds).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key]) => roundLabel(key)),
      questions: insights.questions.slice(0, 3).map((q) => q.text),
    });
  }

  const c = counts.rows[0] as Row;
  return {
    listings,
    verified: Number(c.verified),
    total: Number(c.total),
    week: Number((week.rows[0] as Row).n),
    day1,
    closedReports: Number((gate.rows[0] as Row).n),
  };
}

/** The app's demonstration listings, laid on the same calendar ("tomorrow" is day offset 1). */
function fromSamples(names: string[]) {
  const inCity = WALKINS.filter((w) => names.includes(w.city.toLowerCase()));
  const tomorrow = inCity.filter((w) => runsOn(w, 1));
  const listings: Listing[] = tomorrow
    .filter((w) => w.verified)
    .map((w) => ({
      id: w.id,
      company: w.company,
      role: w.role,
      city: w.city,
      area: w.area,
      landmark: w.landmark || null,
      venue: w.venue || null,
      point: { lat: w.lat, lng: w.lng },
      start: w.start,
      end: w.end || null,
      eligibility: w.eligibility || null,
      salary: w.salary || null,
      skills: w.skills,
      direct: w.source === "direct",
      days: dayCount(w),
      dayNumber: dayNumberAt(w, 1),
    }));
  const day1: Day1Brief[] = [];
  for (const l of listings.filter((x) => x.dayNumber > 1)) {
    const brief = sampleBrief(l.id);
    if (!brief) continue;
    day1.push({
      company: l.company,
      day: l.dayNumber,
      attendees: brief.attendees,
      rounds: Object.entries(brief.rounds).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key]) => roundLabel(key)),
      questions: brief.questions.slice(0, 3).map((q) => q.text),
    });
  }
  const week = inCity.filter((w) => w.verified && Array.from({ length: 7 }, (_, i) => i + 1).some((offset) => runsOn(w, offset))).length;
  return { listings, verified: listings.length, total: tomorrow.length, week, day1, closedReports: 0 };
}

export type StatsOptions = {
  /** null when no database is connected. */
  db: Db | null;
  now: Date;
  /** City hub name, e.g. "Hyderabad". */
  city?: string;
  /**
   * With no database the only listings are the app's fictional samples. They are left out
   * unless this is set, which is meant for local test renders and marks the result "sample".
   */
  allowSample?: boolean;
};

/** Everything a script may state as fact: tomorrow's verified drives, attendee reports, counts and fare estimates. */
export async function gatherStats({ db, now, city, allowSample = false }: StatsOptions): Promise<{ stats: ReelStats; warnings: string[] }> {
  const warnings: string[] = [];
  const cityKey = cityOfName(city ?? "Hyderabad");
  const info = CITIES.find((c) => c.key === cityKey)!;
  const names = info.names.map((n) => n.toLowerCase());
  const date = addDays(istDay(now), 1);
  const origin = ORIGIN[cityKey];

  const source: ReelStats["source"] = db ? "database" : allowSample ? "sample" : "none";
  let data = { listings: [] as Listing[], verified: 0, total: 0, week: 0, day1: [] as Day1Brief[], closedReports: 0 };
  if (db) {
    try {
      data = await fromDatabase(db, date, names);
    } catch (error) {
      console.error("Reel stats: database query failed", error);
      warnings.push("The database could not be read, so the script uses no listings.");
    }
  } else if (allowSample) {
    data = fromSamples(names);
  } else {
    // No database and samples not asked for: the script is written without any listing.
    warnings.push("No database is connected, so the script names no drives.");
  }

  const clean = data.listings.filter(feeFree).sort(rank);
  const dropped = data.listings.length - clean.length;
  if (dropped) warnings.push(`${dropped} verified listing(s) mention a fee or deposit and were left out.`);
  const keep = new Set(clean.map((l) => l.company));

  const exampleTo = areaPoint(cityKey, origin.exampleTo)!;
  return {
    warnings,
    stats: {
      date,
      weekday: WEEKDAYS[noon(date).getDay()],
      offDay: offDayOf(noon(date)),
      city: info.label,
      source,
      tomorrow: { verified: data.verified - dropped, total: data.total, top: clean.slice(0, 3).map((l) => toReelWalkin(cityKey, l)) },
      week: { verified: Math.max(0, data.week - dropped) },
      day1: data.day1.filter((d) => keep.has(d.company)),
      gate: { closedReports24h: data.closedReports },
      example: fareBetween(cityKey, origin.name, origin.point, origin.exampleTo, exampleTo),
      arrivalHub: origin.arrivalHub,
    },
  };
}
