import { roadKm, type Point } from "./geo";
import { runsOn } from "./multiday";
import { splitList } from "./review";
import type { AttendedHistory, CrowdStatus, Expense, ExpenseKind, GatePass, Resume, ShiftType, Walkin } from "./types";

export const SHIFT_LABEL: Record<ShiftType, string> = { day: "Day Shift", rotational: "Rotational", night: "Night Shift" };

const DAY_MS = 24 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, "0");
/** Local calendar date as YYYY-MM-DD. */
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/* ---------- Cooldown ---------- */

export const COOLDOWN_DAYS = 90;

/**
 * Many employers will not re-interview a candidate within about 90 days. Returns the
 * earlier attendance when this drive is by a company the user already attended, at a
 * different drive, inside that window.
 */
export function cooldownFor(w: Pick<Walkin, "id" | "company">, history: AttendedHistory, now: Date) {
  const entry = history[w.company];
  if (!entry || entry.walkinId === w.id) return null;
  const elapsed = now.getTime() - new Date(entry.at).getTime();
  if (Number.isNaN(elapsed)) return null;
  // A slightly "future" attendance (the phone clock was corrected) still counts as day 0.
  const days = Math.max(0, Math.floor(elapsed / DAY_MS));
  if (days >= COOLDOWN_DAYS) return null;
  return { attendedAt: entry.at, daysLeft: COOLDOWN_DAYS - days };
}

/* ---------- Scam shield ---------- */

export const FLAG_THRESHOLD = 2;
export const reportCount = (w: Pick<Walkin, "id" | "reports">, mine: string[]) => w.reports + (mine.includes(w.id) ? 1 : 0);

/* ---------- Gate pass ---------- */

export function makeGatePass(w: Walkin, now: Date): GatePass {
  const day = new Date(now);
  day.setDate(day.getDate() + w.dayOffset);
  return {
    id: w.id,
    ref: w.ref,
    company: w.company,
    role: w.role,
    hr: w.hr,
    floor: w.floor,
    landmark: w.landmark,
    venue: w.venue,
    date: isoDate(day),
    start: w.start,
    end: w.end,
    documents: w.documents,
    savedAt: now.toISOString(),
  };
}

/* ---------- Missed slot ---------- */

export const NEARBY_KM = 3;

/** Today's drives still accepting walk-ins, nearest first, each with its road distance from `origin`. */
export function activeDrivesNear(origin: Point, walkins: Walkin[], now: Date, crowdOf: (w: Walkin) => CrowdStatus, excludeId?: string) {
  const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return walkins
    .filter((w) => runsOn(w, 0) && w.id !== excludeId && w.end > hhmm && crowdOf(w) !== "closed")
    .map((w) => ({ walkin: w, km: roadKm(origin, w) }))
    .sort((a, b) => a.km - b.km);
}

/* ---------- Expenses ---------- */

export const EXPENSE_KINDS: { kind: ExpenseKind; label: string }[] = [
  { kind: "travel", label: "Travel" },
  { kind: "print", label: "Print" },
  { kind: "food", label: "Food" },
];

export function monthTotals(expenses: Expense[], now: Date) {
  const month = isoDate(now).slice(0, 7);
  const totals: Record<ExpenseKind, number> = { travel: 0, print: 0, food: 0 };
  for (const e of expenses) if (e.at.slice(0, 7) === month && e.kind in totals) totals[e.kind] += e.amount;
  return { ...totals, total: totals.travel + totals.print + totals.food };
}

/* ---------- 30-second pitch (instant, offline) ---------- */

const firstSentence = (s: string) => {
  const t = s.replace(/\s+/g, " ").trim();
  const cut = t.search(/[.!?](\s|$)/);
  return (cut === -1 ? t : t.slice(0, cut)).replace(/[.!?]+$/, "");
};
const joinAnd = (items: string[]) => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

/**
 * A four-sentence self-introduction built only from what the resume says, pointed at
 * this role. Returns null when the resume has too little to introduce the person.
 */
export function localPitch(resume: Resume, w: Pick<Walkin, "company" | "role" | "skills">): string | null {
  const name = resume.name.trim();
  const mySkills = splitList(resume.skills);
  if (!name || (mySkills.length === 0 && !resume.summary.trim() && resume.education.length === 0)) return null;

  const edu = resume.education.find((e) => e.degree.trim());
  const intro = edu
    ? `Good morning, I am ${name}, ${edu.degree.trim()}${edu.school.trim() ? ` from ${edu.school.trim()}` : ""}${edu.year.trim() ? `, ${edu.year.trim()} batch` : ""}.`
    : `Good morning, I am ${name}${resume.headline.trim() ? `, ${lowerFirst(resume.headline.trim())}` : ""}.`;

  const wanted = w.skills.map((s) => s.toLowerCase());
  const matching = mySkills.filter((s) => wanted.includes(s.toLowerCase()));
  const lead = (matching.length ? matching : mySkills).slice(0, 3);
  const skills = lead.length
    ? matching.length
      ? `My strongest skills are ${joinAnd(lead)}, which this role asks for.`
      : `My strongest skills are ${joinAnd(lead)}.`
    : `${firstSentence(resume.summary)}.`;

  const project = resume.projects.find((p) => p.title.trim());
  const proof = project
    ? `I built ${project.title.trim()}${project.description.trim() ? `: ${lowerFirst(firstSentence(project.description))}` : ""}.`
    : resume.experience.trim()
      ? `${firstSentence(resume.experience)}.`
      : resume.achievements.trim()
        ? `${firstSentence(resume.achievements)}.`
        : lead.length && resume.summary.trim()
          ? `${firstSentence(resume.summary)}.`
          : "I learn quickly and I am comfortable working in a team.";

  const close = `I am here for the ${w.role} role at ${w.company}, and I would like to put these skills to work with your team.`;
  return [intro, skills, proof, close].join(" ");
}

/* ---------- Queue practice ---------- */

export const JAM_TOPICS = [
  "My favourite teacher",
  "A day without my phone",
  "The city I grew up in",
  "Online classes or classroom classes",
  "A skill I taught myself",
  "My first day at college",
  "Social media: good or bad",
  "If I had one free day in Hyderabad",
  "A festival I look forward to",
  "The best advice I ever got",
  "Why customers get angry",
  "A movie I can watch again and again",
  "Working in a team",
  "My daily routine",
  "Street food",
  "Cricket or football",
  "A mistake that taught me something",
  "Why I chose my degree",
  "Travelling by metro",
  "Where I see myself in three years",
];

export const TYPING_PASSAGES = [
  "Thank you for contacting our support team. I understand how frustrating it is when an order arrives late, and I am sorry for the trouble. I have checked your account and can see the parcel left our warehouse yesterday evening. It should reach you by tomorrow afternoon. I have also added a small credit to your account for the delay. Is there anything else I can help you with today?",
  "Good afternoon and thank you for waiting. I have looked into the payment you mentioned and it was received on the fifth of this month. Your service is active and there is nothing more to pay right now. If you would like, I can send a receipt to your registered email address. Please allow ten minutes for it to arrive, and do check your spam folder as well.",
  "I am sorry to hear that the app is not opening on your phone. Let us fix this together. Please close the app fully, then check that your phone has the latest software update installed. After that, open the app again and sign in with your mobile number. If the problem continues, tell me the exact message you see on the screen and I will raise it with our technical team.",
];

/** Standard typing-test maths: five characters count as one word; only correctly typed characters score. */
export function typingStats(target: string, typed: string, seconds: number) {
  let correct = 0;
  for (let i = 0; i < typed.length && i < target.length; i++) if (typed[i] === target[i]) correct++;
  const minutes = Math.max(seconds, 1) / 60;
  return {
    wpm: Math.round(correct / 5 / minutes),
    accuracy: typed.length === 0 ? 100 : Math.round((correct / typed.length) * 100),
  };
}
