import { time12 } from "./format";
import { metroFare, orderStops, roadKm, travelMinutes, type Point } from "./geo";
import { inStream, type Stream } from "./streams";
import { COOLDOWN_DAYS, FLAG_THRESHOLD, cooldownFor } from "./survival";
import type { AttendedHistory, Walkin } from "./types";

/**
 * The day scheduler. Given the drives for one day and where the student starts from, it
 * works out when to get ready, when to leave, when to report at each gate, where lunch
 * fits and what the day costs. With nothing saved it also picks the drives worth
 * attending. Everything is computed on the device from the listing times and distances.
 */

/** Be at the gate this long before the reporting time. */
export const EARLY_MIN = 30;
/** Time to get dressed, pack and print-check before leaving. */
export const READY_MIN = 40;
/** A typical walk-in takes about this long from token to the last round of the day. */
export const STAY_MIN = 120;
/** Arriving later than this before the window closes is not worth the trip. */
export const LAST_ENTRY_MIN = 45;
export const RAIN_EXTRA_MIN = 25;
export const MAX_DRIVES = 3;
/** Two resume copies at a shop near the venue. */
const PRINT_COST = 10;

export type PlanKind = "ready" | "leave" | "report" | "travel" | "meal" | "home";
export type PlanItem = {
  /** Minutes after midnight. */
  min: number;
  kind: PlanKind;
  title: string;
  detail: string;
  href: string;
  walkinId?: string;
  /** Set when the timing is tight enough that the student should know. */
  warn?: string;
};

export type DayPlan = {
  day: number;
  drives: Walkin[];
  items: PlanItem[];
  /** When to leave the start point; null when no start point is set. */
  leaveMin: number | null;
  /** Metro along the route and back, plus prints. Null without a start point. */
  spend: number | null;
  /** Fares only, out and back, without the print money. */
  travel: number | null;
  km: number;
};

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
export const toHHMM = (min: number) => {
  const t = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};
export const clock = (min: number) => time12(toHHMM(min));

/** When the student reaches each gate, given the order and the time each stop takes. */
function arrivals(stops: Walkin[], extra: number) {
  const out: number[] = [];
  stops.forEach((s, i) => {
    if (i === 0) return void out.push(toMin(s.start) - EARLY_MIN);
    const trip = travelMinutes(roadKm(stops[i - 1], s)) + extra;
    out.push(Math.max(toMin(s.start) - EARLY_MIN, out[i - 1] + EARLY_MIN + STAY_MIN + trip));
  });
  return out;
}

/** Whether these drives can all be attended in one day, in route order. */
export function fits(stops: Walkin[], extra = 0) {
  const at = arrivals(stops, extra);
  return stops.every((s, i) => at[i] <= toMin(s.end) - LAST_ENTRY_MIN);
}

function permutations<T>(list: T[]): T[][] {
  if (list.length <= 1) return [list];
  return list.flatMap((x, i) => permutations([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest]));
}

/**
 * The order to visit the day's drives in: every drive reached while its gate is still
 * taking candidates, and among those orders the shortest trip. With more drives than
 * can be tried exhaustively it falls back to nearest-next ordering.
 */
export function planOrder(drives: Walkin[], origin: Point | null, extra = 0): Walkin[] {
  const base = orderStops(drives, origin);
  if (drives.length < 2 || drives.length > 5) return base;
  const cost = (stops: Walkin[]) => {
    const at = arrivals(stops, extra);
    const late = stops.filter((s, i) => at[i] > toMin(s.end) - LAST_ENTRY_MIN).length;
    let km = origin ? roadKm(origin, stops[0]) : 0;
    for (let i = 1; i < stops.length; i++) km += roadKm(stops[i - 1], stops[i]);
    return late * 1000 + km;
  };
  // The nearest-next order goes first so it wins a tie.
  return [base, ...permutations(drives)].reduce((best, next) => (cost(next) < cost(best) - 0.01 ? next : best));
}

export function buildDayPlan(drives: Walkin[], origin: Point | null, opts: { originLabel: string; transit: string; rain?: boolean }): DayPlan | null {
  if (drives.length === 0) return null;
  const extra = opts.rain ? RAIN_EXTRA_MIN : 0;
  const stops = planOrder(drives, origin, extra);
  const at = arrivals(stops, extra);
  const items: PlanItem[] = [];
  const from = opts.originLabel || "your start";
  let km = 0;
  let fare = 0;
  let leaveMin: number | null = null;

  if (origin) {
    const d = roadKm(origin, stops[0]);
    const trip = travelMinutes(d) + extra;
    km += d;
    fare += metroFare(d);
    leaveMin = at[0] - trip;
    items.push({
      min: leaveMin - READY_MIN,
      kind: "ready",
      title: "Get Ready & Check Print Pack",
      detail: `Formals on. Pack: ${stops[0].documents.slice(0, 3).join(", ")}.`,
      href: "/gatepass",
    });
    items.push({
      min: leaveMin,
      kind: "leave",
      title: `Leave ${from} • ${opts.transit} ₹${metroFare(d)}`,
      detail: `${trip} min to ${stops[0].area}${opts.rain ? " (rain buffer added)" : ""}`,
      href: "/route",
    });
  } else {
    items.push({
      min: at[0] - READY_MIN - 30,
      kind: "ready",
      title: "Get ready",
      detail: "Set your PG or hostel area to get an exact leave-by time and fare.",
      href: "/route",
    });
  }

  let lunchDone = false;
  stops.forEach((s, i) => {
    if (i > 0) {
      const d = roadKm(stops[i - 1], s);
      const trip = travelMinutes(d) + extra;
      km += d;
      fare += metroFare(d);
      const depart = at[i] - trip;
      const slack = toMin(s.end) - LAST_ENTRY_MIN - at[i];
      // Lunch goes in the gap between two drives when there is one around midday.
      if (!lunchDone && depart >= 12 * 60 && depart <= 15 * 60 + 30) {
        lunchDone = true;
        items.push({ min: Math.max(depart - 30, at[i - 1] + EARLY_MIN + 60), kind: "meal", title: `Lunch near ${stops[i - 1].area} • Under ₹80`, detail: "Meals within walking distance.", href: "/nearby" });
      }
      items.push({
        min: depart,
        kind: "travel",
        title: `Go to ${s.area}`,
        detail: `${opts.transit} ≈ ₹${metroFare(d)} · ${trip} min`,
        href: "/route",
        warn: slack >= 0 && slack < 30 ? `Tight: entry at ${s.company} closes around ${time12(s.end)}. Leave as soon as your round ends.` : undefined,
      });
    }
    const late = at[i] > toMin(s.end) - LAST_ENTRY_MIN;
    const afterStart = at[i] > toMin(s.start);
    items.push({
      min: at[i] + (afterStart ? 0 : EARLY_MIN),
      kind: "report",
      title: `Report at ${s.company}`,
      detail: `${s.role} · ${s.landmark || s.area}${afterStart ? ` · gate open till ${time12(s.end)}` : ""}`,
      href: `/?drive=${s.id}`,
      walkinId: s.id,
      warn: late ? `You may reach after entry closes (${time12(s.end)}). Consider dropping this one.` : undefined,
    });
  });

  const last = stops[stops.length - 1];
  const done = Math.max(at[at.length - 1], toMin(last.start) - EARLY_MIN) + EARLY_MIN + STAY_MIN;
  if (!lunchDone && done >= 12 * 60 + 30 && done <= 16 * 60) {
    items.push({ min: done, kind: "meal", title: `Lunch near ${last.area} • Under ₹80`, detail: "Meals within walking distance.", href: "/nearby" });
  }
  if (origin) {
    const d = roadKm(last, origin);
    km += d;
    fare += metroFare(d);
    // Rounds often run to the end of the drive window, so the return is never shown earlier than that.
    const back = Math.max(done + (items[items.length - 1].kind === "meal" ? 30 : 0), toMin(last.end));
    items.push({ min: back, kind: "home", title: `Head back to ${from}`, detail: `Time depends on your rounds · ${opts.transit} ≈ ₹${metroFare(d)} · mark each drive Attended in My Day`, href: "/plan" });
  }

  items.sort((a, b) => a.min - b.min);
  return { day: stops[0].dayOffset, drives: stops, items, leaveMin, spend: origin ? fare + PRINT_COST : null, travel: origin ? fare : null, km };
}

/* ---------- Picking the drives ---------- */

export type Suggestion = { walkin: Walkin; reasons: string[]; score: number };

type PickInput = {
  walkins: Walkin[];
  saved: string[];
  origin: Point | null;
  stream: Stream | null;
  history: AttendedHistory;
  now: Date;
  /** Fee or scam reports this user filed, by walk-in id. */
  myReports?: string[];
};

function rate(w: Walkin, input: PickInput): Suggestion {
  const reasons: string[] = [];
  let score = 0;
  if (input.stream && inStream(w, input.stream)) {
    score += 3;
    reasons.push(`Fits ${input.stream.label}`);
  }
  if (w.verified) {
    score += 2;
    reasons.push(w.source === "direct" ? "Verified · direct employer" : "Verified drive");
    if (w.source === "direct") score += 0.5;
  }
  if (input.origin) {
    const km = roadKm(input.origin, w);
    score -= km / 6;
    reasons.push(`${km < 10 ? km.toFixed(1) : Math.round(km)} km away`);
  }
  if (w.noBond) {
    score += 0.5;
    reasons.push("No bond");
  }
  if (w.cab) score += 0.25;
  return { walkin: w, reasons, score };
}

/** Whether a drive can still be reached today. Future days always can. */
function reachable(w: Walkin, input: PickInput) {
  if (w.dayOffset > 0) return true;
  const nowMin = input.now.getHours() * 60 + input.now.getMinutes();
  const trip = input.origin ? travelMinutes(roadKm(input.origin, w)) : 45;
  return nowMin + trip <= toMin(w.end) - LAST_ENTRY_MIN;
}

/**
 * The drives worth attending on the nearest day that has any: ranked by fit with the
 * student's stream, verification, and distance, then filled in while the timings still
 * work. Leaves out drives with fee reports, drives inside a company's cooling-off period
 * (about 90 days), and drives that can no longer be reached today.
 */
export function suggestDrives(input: PickInput): Suggestion[] {
  const mine = input.myReports ?? [];
  const pool = input.walkins.filter(
    (w) =>
      w.dayOffset >= 0 &&
      !input.saved.includes(w.id) &&
      w.reports + (mine.includes(w.id) ? 1 : 0) < FLAG_THRESHOLD &&
      !cooldownFor(w, input.history, input.now) &&
      reachable(w, input),
  );
  if (pool.length === 0) return [];
  const day = Math.min(...pool.map((w) => w.dayOffset));
  const ranked = pool.filter((w) => w.dayOffset === day).map((w) => rate(w, input)).sort((a, b) => b.score - a.score);
  const picked: Suggestion[] = [];
  for (const s of ranked) {
    if (picked.length >= MAX_DRIVES) break;
    // With a stream chosen, drives outside it only fill a day that would otherwise be empty.
    if (picked.length > 0 && input.stream && !inStream(s.walkin, input.stream)) continue;
    if (fits(planOrder([...picked.map((p) => p.walkin), s.walkin], input.origin))) picked.push(s);
  }
  return picked;
}

/** One more drive that fits around the ones already saved for that day, if there is one. */
export function suggestExtra(input: PickInput, planned: Walkin[]): Suggestion | null {
  if (planned.length === 0 || planned.length >= MAX_DRIVES) return null;
  const day = planned[0].dayOffset;
  const mine = input.myReports ?? [];
  const ranked = input.walkins
    .filter(
      (w) =>
        w.dayOffset === day &&
        !input.saved.includes(w.id) &&
        w.reports + (mine.includes(w.id) ? 1 : 0) < FLAG_THRESHOLD &&
        !cooldownFor(w, input.history, input.now) &&
        reachable(w, input) &&
        (!input.stream || inStream(w, input.stream)),
    )
    .map((w) => rate(w, input))
    .sort((a, b) => b.score - a.score);
  return ranked.find((s) => fits(planOrder([...planned, s.walkin], input.origin))) ?? null;
}

export { COOLDOWN_DAYS };
