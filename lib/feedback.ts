/**
 * Post-interview ground feedback. Shared by the browser and the server so both
 * apply the same options and the same text rules.
 *
 * Feedback is structured on purpose: fixed chips cannot carry a defamatory
 * sentence, a phone number or an advert. The only free text is one interview
 * question, which is short and filtered.
 */

export const REALITY = [
  { key: "package_matched", label: "Package Matched" },
  { key: "lower_salary", label: "Lower Salary Offered" },
  { key: "same_day_offer", label: "Same-Day Offer" },
  { key: "long_wait", label: "Long Wait (2+ hrs)" },
  { key: "originals_mandatory", label: "Originals Mandatory" },
  { key: "positions_filled", label: "Positions Filled Early" },
] as const;

export const ROUNDS = [
  { key: "jam", label: "JAM" },
  { key: "aptitude", label: "Aptitude" },
  { key: "coding", label: "Coding" },
  { key: "typing", label: "Typing Test" },
  { key: "gd", label: "Group Discussion" },
  { key: "hr", label: "HR" },
] as const;

export type RealityKey = (typeof REALITY)[number]["key"];
export type RoundKey = (typeof ROUNDS)[number]["key"];
export const REALITY_KEYS = REALITY.map((r) => r.key) as [RealityKey, ...RealityKey[]];
export const ROUND_KEYS = ROUNDS.map((r) => r.key) as [RoundKey, ...RoundKey[]];

/** These two cannot both be true of one drive. */
export const EXCLUSIVE: [RealityKey, RealityKey] = ["package_matched", "lower_salary"];

export const QUESTION_MAX = 150;

export type FeedbackInput = { reality: RealityKey[]; rounds: RoundKey[]; question: string | null };
/** A user's own feedback as kept on their device. */
export type LocalFeedback = FeedbackInput & { at: string; shared: boolean };

export type Insights = {
  attendees: number;
  reality: Partial<Record<RealityKey, number>>;
  rounds: Partial<Record<RoundKey, number>>;
  /** Newest first. */
  questions: { text: string; at: string }[];
};

/* ---------- Question filter ---------- */

const URL_RE = /(https?:|www\.|\b[a-z0-9-]+\.(com|in|net|org|io|co|me|ly|app|xyz|info|biz|link|gg|to)\b|\bt\.me\b|\bwa\.me\b|\bbit\.ly\b)/i;
const CONTACT_RE = /(\S+@\S+\.\S+|(^|\s)@\w{3,}|whats\s*app|telegram|\bdm\b|call me|contact me)/i;
/** Seven or more digits, allowing the spaces, dots and dashes people use to dodge filters. */
const PHONE_RE = /(\d[\s.\-()]*){7,}/;
const PROFANITY = [
  "fuck", "shit", "bitch", "bastard", "asshole", "dick", "cunt", "slut", "whore", "bloody", "crap", "idiot", "stupid", "fraud", "scam", "cheat", "cheater", "thief", "looter", "pathetic",
  "chutiya", "chutiye", "madarchod", "bhenchod", "behenchod", "bhosdike", "gandu", "harami", "kamina", "kutta", "saala", "sala", "randi", "lodu", "lavde",
];
const PROFANITY_RE = new RegExp(`\\b(${PROFANITY.join("|")})s?\\b`, "i");

export type QuestionCheck = { ok: true; value: string | null } | { ok: false; reason: string };

/**
 * Validates the optional "1 Question Asked Today". Accepts an interview question
 * and nothing else: no links, contact details, abuse or accusations.
 */
export function checkQuestion(raw: string | null | undefined): QuestionCheck {
  // Strip control and zero-width characters, then collapse whitespace.
  const value = (raw ?? "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202f\ufeff]/g, " ").replace(/\s+/g, " ").trim();
  if (!value) return { ok: true, value: null };
  if (value.length > QUESTION_MAX) return { ok: false, reason: `Keep it under ${QUESTION_MAX} characters.` };
  if (value.length < 8) return { ok: false, reason: "Write the question in full." };
  if (URL_RE.test(value)) return { ok: false, reason: "Links are not allowed. Write only the question." };
  if (PHONE_RE.test(value)) return { ok: false, reason: "Phone numbers are not allowed. Write only the question." };
  if (CONTACT_RE.test(value)) return { ok: false, reason: "Contact details are not allowed. Write only the question." };
  if (PROFANITY_RE.test(value)) return { ok: false, reason: "Please keep it to the interview question, without abuse or accusations." };
  if (!/[a-z]{3}/i.test(value)) return { ok: false, reason: "Write the question in words." };
  return { ok: true, value };
}

/** Normalises chip selections: known keys only, no duplicates, no contradiction. */
export function checkChips(reality: RealityKey[], rounds: RoundKey[]): { ok: true } | { ok: false; reason: string } {
  if (reality.length === 0 && rounds.length === 0) return { ok: false, reason: "Pick at least one option." };
  if (EXCLUSIVE.every((k) => reality.includes(k))) return { ok: false, reason: "Package Matched and Lower Salary Offered cannot both apply." };
  return { ok: true };
}

/* ---------- Summary ---------- */

/** Below this many attendees a percentage would overstate what is known, so counts are shown instead. */
const PERCENT_FROM = 5;

export function shareLabel(count: number, attendees: number, label: string) {
  if (attendees >= PERCENT_FROM) return `${Math.round((count / attendees) * 100)}% said ${label}`;
  return `${count} of ${attendees} said ${label}`;
}

/** Top reality badges (most reported first) and the rounds at least half the attendees faced. */
export function summarise(insights: Insights) {
  const n = insights.attendees;
  const reality = REALITY.map((r) => ({ ...r, count: insights.reality[r.key] ?? 0 }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map((r) => ({ key: r.key, text: shareLabel(r.count, n, r.label) }));
  const rounds = ROUNDS.filter((r) => (insights.rounds[r.key] ?? 0) * 2 >= n && (insights.rounds[r.key] ?? 0) > 0).map((r) => r.label);
  return { reality, rounds: rounds.length ? `Rounds: ${rounds.join(" + ")}` : null };
}

/** Insights built from only the user's own feedback, for when nothing is shared. */
export function localInsights(mine: LocalFeedback | undefined): Insights {
  if (!mine) return { attendees: 0, reality: {}, rounds: {}, questions: [] };
  return {
    attendees: 1,
    reality: Object.fromEntries(mine.reality.map((k) => [k, 1])),
    rounds: Object.fromEntries(mine.rounds.map((k) => [k, 1])),
    questions: mine.question ? [{ text: mine.question, at: mine.at }] : [],
  };
}

/* ---------- Multi-day drives: "Positions Filled Early" ---------- */

/** Attendees of one day who must say "positions filled" before later days are warned. */
export const FILLED_NEEDED = 3;
export type DayTally = { day: number; attendees: number; filled: number };
export type FilledAlert = { day: number; count: number };

/**
 * Walks the days in order. A day where FILLED_NEEDED attendees reported the positions
 * filled raises the alert for the days after it. It stands down again if, on a later
 * day, that many attendees shared feedback without reporting it: they got in.
 * A report on the final day warns nobody, so it raises nothing.
 */
export function filledAlert(tallies: DayTally[], totalDays: number): FilledAlert | null {
  let alert: FilledAlert | null = null;
  for (const t of [...tallies].sort((a, b) => a.day - b.day)) {
    if (t.day < 1 || t.day >= totalDays) continue;
    if (t.filled >= FILLED_NEEDED) alert = { day: t.day, count: t.filled };
    else if (alert && t.attendees - t.filled >= FILLED_NEEDED) alert = null;
  }
  return alert;
}

export function filledText(alert: FilledAlert, forDay: number) {
  return `Positions Filled Early: ${alert.count} Day ${alert.day} attendees reported all positions filled. Verify before traveling on Day ${forDay}.`;
}

/** Walk-in identifiers accepted by the feedback API. */
export const DRIVE_KEY_RE = /^[A-Za-z0-9_-]{1,64}$/;
