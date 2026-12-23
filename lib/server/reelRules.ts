/**
 * Rules for the daily Reel script that are enforced in code, whatever the model writes:
 * the angle list and rotation, the anti-repetition memory, legal exclusions (no genericised
 * trademarks, no film lines, no links or phone numbers), and "only numbers that are facts".
 */
import type { HistoryEntry, Overlay, OverlayKind, ReelStats, Role, SceneKey } from "./reelTypes";

/* ---------- Angles ---------- */

export type AngleDef = {
  key: string;
  label: string;
  /** The earlier five-mode rotation this angle came from. */
  mode: "A" | "B" | "C" | "D" | "E" | null;
  /** Live data the angle cannot be told without. */
  needs?: "day1" | "week" | "offday";
  brief: string;
  /** Default location of each act (the director may choose others). */
  scenes: [SceneKey, SceneKey, SceneKey, SceneKey];
  support: Role | null;
  overlay: OverlayKind;
};

export const ANGLES: AngleDef[] = [
  {
    key: "route_saver",
    label: "Route Saver",
    mode: "A",
    brief: "Tomorrow's top direct walk-ins on one route, and the Metro fare against the auto fare to the same gate.",
    scenes: ["traffic_signal", "hitech_city_traffic", "crowded_metro_platform", "rainy_it_park_gate"],
    support: "auto_driver",
    overlay: "route_fares",
  },
  {
    key: "gate_closure_pivot",
    label: "Gate Closure Pivot",
    mode: "B",
    brief: "Gate closed or slots full after a long trip: the candidate alert (3 reports in 45 minutes) and the nearby drive to pivot to.",
    scenes: ["rainy_it_park_gate", "rainy_it_park_gate", "rainy_it_park_gate", "hr_interview_cabin"],
    support: "guard",
    overlay: "gate_alert",
  },
  {
    key: "print_tiffin_hack",
    label: "Print/Tiffin Hack",
    mode: "C",
    brief: "No printed resume on the morning of the drive, and hungry: the ₹2 a page print shop and a tiffin under ₹80 near the venue.",
    scenes: ["midnight_pg_room", "rainy_it_park_gate", "street_print_shop", "budget_tiffin_center"],
    support: "shopkeeper",
    overlay: "print_food",
  },
  {
    key: "resume_ats_fix",
    label: "Resume ATS Fix",
    mode: "D",
    brief: "The resume lacks the keywords of the role: the 5-second keyword fix and the first template free.",
    scenes: ["hr_interview_cabin", "midnight_pg_room", "midnight_pg_room", "hr_interview_cabin"],
    support: "hr",
    overlay: "resume_fix",
  },
  {
    key: "day1_question_leak",
    label: "Day-1 Question Leak",
    mode: "E",
    needs: "day1",
    brief: "What Day-1 attendees say they were asked, shared for people going on Day 2 or Day 3 of the same drive.",
    scenes: ["crowded_metro_platform", "midnight_pg_room", "midnight_pg_room", "hr_interview_cabin"],
    support: "hr",
    overlay: "day1_questions",
  },
  {
    key: "cooldown_policy_trap",
    label: "Cooldown Policy Trap",
    mode: null,
    brief: "Travelling to a company you attended within the last 90 days, only to be turned back at the gate for the cooldown rule.",
    scenes: ["hitech_city_traffic", "rainy_it_park_gate", "rainy_it_park_gate", "crowded_metro_platform"],
    support: "guard",
    overlay: "cooldown",
  },
  {
    key: "gap_backlog_filter",
    label: "Career Gap/Backlog Filter",
    mode: null,
    brief: "A career gap, an active backlog or under 60%: filtering to the drives that accept you before spending on travel.",
    scenes: ["midnight_pg_room", "rainy_it_park_gate", "midnight_pg_room", "hr_interview_cabin"],
    support: "guard",
    overlay: "eligibility_filters",
  },
  {
    key: "thirty_sec_pitch",
    label: "30-Sec Pitch",
    mode: null,
    brief: "Going blank on 'tell me about yourself': a timed 30-second self-introduction practised on the way.",
    scenes: ["hr_interview_cabin", "crowded_metro_platform", "crowded_metro_platform", "hr_interview_cabin"],
    support: "hr",
    overlay: "pitch",
  },
  {
    key: "out_of_station_arrival",
    label: "Out-of-Station Arrival",
    mode: null,
    brief: "Arriving by overnight train or bus from a home town with a bag: from the station to the venue without being overcharged.",
    scenes: ["railway_station_arrival", "traffic_signal", "railway_station_arrival", "rainy_it_park_gate"],
    support: "auto_driver",
    overlay: "arrival",
  },
  {
    key: "expected_ctc_script",
    label: "Expected CTC Script",
    mode: null,
    brief: "HR asks 'what is your expected salary?' and the fresher freezes: two polite sentences that answer it.",
    scenes: ["hr_interview_cabin", "hr_interview_cabin", "budget_tiffin_center", "hr_interview_cabin"],
    support: "hr",
    overlay: "ctc_script",
  },
  {
    key: "roommate_auto_split",
    label: "Roommate Auto Split",
    mode: null,
    brief: "Three roommates heading to the same tech park: one shared cab split three ways instead of three solo rides.",
    scenes: ["midnight_pg_room", "hitech_city_traffic", "traffic_signal", "budget_tiffin_center"],
    support: "auto_driver",
    overlay: "roommate_split",
  },
  {
    key: "weekly_walkin_roundup",
    label: "Weekly Walk-in Roundup",
    mode: null,
    needs: "week",
    brief: "How many verified walk-ins are open this week and how to line them up.",
    scenes: ["midnight_pg_room", "crowded_metro_platform", "crowded_metro_platform", "rainy_it_park_gate"],
    support: null,
    overlay: "weekly_roundup",
  },
  {
    key: "offer_safety_checklist",
    label: "Offer Safety Checklist",
    mode: null,
    brief: "Selected, then asked for original certificates or a 'processing fee': the offer safety checklist.",
    scenes: ["hr_interview_cabin", "hr_interview_cabin", "budget_tiffin_center", "midnight_pg_room"],
    support: "hr",
    overlay: "offer_checklist",
  },
  {
    key: "weekend_drive_check",
    label: "Weekend Drive Check",
    mode: null,
    needs: "offday",
    brief: "A drive forwarded for a Sunday or a public holiday: check it before travelling to a closed gate.",
    scenes: ["rainy_it_park_gate", "rainy_it_park_gate", "midnight_pg_room", "crowded_metro_platform"],
    support: "guard",
    overlay: "weekend_check",
  },
];

export const angleOf = (key: string) => ANGLES.find((a) => a.key === key) ?? null;

export function angleAvailable(angle: AngleDef, stats: ReelStats) {
  if (angle.needs === "day1") return stats.day1.some((d) => d.questions.length > 0);
  if (angle.needs === "week") return stats.week.verified >= 3;
  if (angle.needs === "offday") return stats.offDay !== null;
  return true;
}

/** An angle is not reused within this many reels; the window shrinks only when it leaves too little choice. */
export const ANGLE_MEMORY = 6;
const MIN_CHOICE = 3;

/** Angles the director may pick today: tellable with today's data and not used recently. */
export function allowedAngles(stats: ReelStats, history: HistoryEntry[]): AngleDef[] {
  const tellable = ANGLES.filter((a) => angleAvailable(a, stats));
  for (let window = Math.min(ANGLE_MEMORY, history.length); window >= 0; window--) {
    const recent = new Set(history.slice(-window || history.length + 1).map((h) => h.angle));
    const fresh = tellable.filter((a) => !recent.has(a.key));
    if (fresh.length >= Math.min(MIN_CHOICE, tellable.length) || window === 0) return fresh.length ? fresh : tellable;
  }
  return tellable;
}

/** Monday to Friday follow the five-mode rotation (A to E); the weekend looks ahead. Index = day of week, Sunday first. */
const WEEKDAY_ANGLE = ["out_of_station_arrival", "route_saver", "gate_closure_pivot", "print_tiffin_hack", "resume_ats_fix", "day1_question_leak", "weekly_walkin_roundup"];

/**
 * The angle to lean towards. With no history it is the day-of-week default; afterwards it
 * is the allowed angle that has gone longest without being used.
 */
export function suggestedAngle(allowed: AngleDef[], history: HistoryEntry[], postWeekday: number): AngleDef {
  if (history.length === 0) {
    const byDay = allowed.find((a) => a.key === WEEKDAY_ANGLE[postWeekday]);
    if (byDay) return byDay;
  }
  const lastUsed = (key: string) => history.map((h) => h.angle).lastIndexOf(key);
  return [...allowed].sort((a, b) => lastUsed(a.key) - lastUsed(b.key) || ANGLES.indexOf(a) - ANGLES.indexOf(b))[0];
}

/* ---------- Anti-repetition ---------- */

const hookTokens = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\u0C00-\u0C7F₹ ]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);

/** 0 to 1: shared share of words between two hooks. */
export function hookSimilarity(a: string, b: string) {
  const x = new Set(hookTokens(a));
  const y = new Set(hookTokens(b));
  if (x.size === 0 || y.size === 0) return 0;
  let shared = 0;
  for (const t of x) if (y.has(t)) shared++;
  return shared / (x.size + y.size - shared);
}

export const HOOK_TOO_CLOSE = 0.6;

/** The recent hook this one repeats, or null when it is fresh. */
export function repeatedHook(hook: string, history: HistoryEntry[]): string | null {
  const opening = hookTokens(hook).slice(0, 3).join(" ");
  for (const h of history) {
    if (!h.hook) continue;
    if (hookSimilarity(hook, h.hook) >= HOOK_TOO_CLOSE) return h.hook;
    if (opening && opening.split(" ").length === 3 && hookTokens(h.hook).slice(0, 3).join(" ") === opening) return h.hook;
  }
  return null;
}

/* ---------- Text hygiene ---------- */

/**
 * Brand names people use as ordinary words are replaced by the ordinary word. The first
 * three rows are the hard rule from the brand voice: that word never appears, in any script.
 */
const SWAPS: [RegExp, string][] = [
  [/\b(?:xerox|zerox|jerox|xeroxx)\s+(?:shop|shops|center|centre|store|kottu)\b/gi, "print shop"],
  [/\b(?:xerox|zerox|jerox|xeroxx)(?:es|ed|ing)?\b/gi, "photocopy"],
  [/జిరాక్స్|జెరాక్స్|జీరాక్స్|జిరాక్సు|జెరాక్సు/g, "ప్రింట్"],
  [/\brapido\b/gi, "bike taxi"],
  [/\b(?:uber|ola)\b/gi, "cab"],
  [/\b(?:swiggy|zomato)\b/gi, "food app"],
];

const EMOJI = /[\p{Extended_Pictographic}\uFE0F\u200D]/gu;
const LINKS = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|in|io|app|co|net|org)\b\S*/gi;
const HANDLES = /(^|\s)@[\w.]+/g;
const PHONES = /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g;

export type CleanOptions = { emoji?: boolean; max?: number };

/** Applies the swaps, removes links, handles and phone numbers, and trims to length on a word boundary. */
export function cleanText(raw: unknown, { emoji = false, max = 400 }: CleanOptions = {}): string {
  let s = typeof raw === "string" ? raw : "";
  for (const [pattern, word] of SWAPS) s = s.replace(pattern, word);
  s = s.replace(LINKS, " ").replace(HANDLES, "$1").replace(PHONES, " ");
  if (!emoji) s = s.replace(EMOJI, "");
  s = s.replace(/[\u0000-\u001F]+/g, " ").replace(/\s+/g, " ").trim();
  if (s.length > max) {
    const cut = s.slice(0, max);
    s = cut.slice(0, Math.max(cut.lastIndexOf(" "), Math.floor(max * 0.6))).trim();
  }
  return s;
}

/**
 * Film lines, film titles and star names. A script that contains one is rejected and
 * rewritten: catchphrases are someone else's writing, and a star's name is an endorsement
 * nobody gave.
 */
const FILM = [
  /thagg?ed[eh]?\s*le+/i,
  /jhuk[e]?ga\s+nah?i/i,
  /flower\s+anuk/i,
  /fire\s+nenu|nenu\s+fire/i,
  /dimm?a\s+thirig/i,
  /okk?a\s*sari\s+commit/i,
  /naa\s+maate\s+sasanam/i,
  /cheppanu\s+brother/i,
  /evadu\s+kodithe/i,
  /\bjai\s+(?:balayya|ntr|pawan)\b/i,
  /\b(?:pushpa|baa?hubali|kattappa|salaar|kgf|rrr|magadheera|arjun\s+reddy|devara|bheemla|akhanda)\b/i,
  /\b(?:mahesh\s+babu|pawan\s+kalyan|allu\s+arjun|prabhas|jr\.?\s*ntr|ram\s+charan|chiranjeevi|balakrishna|balayya|vijay\s+deverakonda|rajinikanth|rajamouli|tollywood|bollywood)\b/i,
  /తగ్గేదే\s*లే|పుష్ప|బాహుబలి|కట్టప్ప|జై\s+బాలయ్య/,
];

const STILL_BANNED = /xerox|zerox|jerox|జిరాక్స్|జెరాక్స్/i;

/* ---------- Money: only amounts that are facts ---------- */

const MONEY = /(?:₹|\brs\.?|\binr\b)\s*([0-9][0-9,]*(?:\.[0-9]+)?)|([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:\/-|rupees?\b|rupay|rupaay|rupai|రూపాయ)/gi;

export function amountsIn(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(MONEY)) {
    const n = Number((m[1] ?? m[2]).replace(/,/g, ""));
    if (Number.isFinite(n)) out.push(n);
  }
  return out;
}

/** Product constants the brand voice allows any script to quote. */
const STANDING_AMOUNTS = [0, 1, 2, 10, 29, 80, 99];

/** Every rupee amount a script may state: numbers in the live facts and the Valky screen, plus simple sums of the fares. */
export function allowedAmounts(stats: ReelStats, overlay: Overlay): Set<number> {
  const allowed = new Set<number>(STANDING_AMOUNTS);
  for (const m of JSON.stringify([stats, overlay]).matchAll(/\d+(?:\.\d+)?/g)) allowed.add(Number(m[0]));
  for (const f of [stats.example, ...stats.tomorrow.top.map((w) => w.fare)]) {
    if (!f) continue;
    for (const n of [f.metro * 2, f.auto * 2, f.saved * 2, f.metro * 2 + 10, f.auto - f.bike, f.auto - f.split3, f.cab - f.split3]) allowed.add(n);
  }
  // Tiffin prices: anything from ₹30 to ₹80 in fives is "a budget plate".
  for (let n = 30; n <= 80; n += 5) allowed.add(n);
  return allowed;
}

export type GuardContext = { amounts: Set<number> };

/** Why a piece of script text cannot be used, or null when it is fine. */
export function whyRejected(text: string, ctx: GuardContext): string | null {
  if (STILL_BANNED.test(text)) return 'it uses the banned word "Xerox"';
  const film = FILM.find((f) => f.test(text));
  if (film) return "it quotes or names a film, a film line or a film star";
  const stray = amountsIn(text).find((n) => !ctx.amounts.has(n));
  if (stray !== undefined) return `it states ₹${stray}, which is not a figure from the facts`;
  return null;
}

/* ---------- Cast rotation ---------- */

export const NAME_POOLS = {
  maleFresher: ["Raju", "Sai", "Kiran", "Vamsi", "Naveen", "Ravi", "Chaitu", "Harsha", "Teja", "Arjun", "Varun", "Bharath"],
  femaleFresher: ["Priya", "Sravani", "Divya", "Keerthi", "Anusha", "Swathi", "Lavanya", "Mounika", "Bhavya", "Niharika", "Harika", "Pooja"],
  maleFriend: ["Karthik", "Sandeep", "Pavan", "Rohit", "Akhil", "Vishnu"],
  femaleFriend: ["Ramya", "Sneha", "Deepthi", "Meghana", "Tejaswi", "Anjali"],
} as const;

/** A small stable hash, so the same date always casts the same people. */
export function seedOf(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pickFresh<T extends string>(pool: readonly T[], seed: number, avoid: Set<string>): T {
  const start = seed % pool.length;
  for (let i = 0; i < pool.length; i++) {
    const candidate = pool[(start + i) % pool.length];
    if (!avoid.has(candidate.toLowerCase())) return candidate;
  }
  return pool[start];
}
