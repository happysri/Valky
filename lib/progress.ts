import type { Notice } from "./reminders";
import type { RoleType } from "./types";

/**
 * What happened at the drives a student attended: kept on the device only, never
 * synced. It carries the company, category and rounds itself, so the weekly summary
 * and the skill-fix card keep working after a listing has expired.
 */
export type JourneyEntry = {
  company: string;
  category: RoleType;
  rounds: string[];
  /** When the drive was marked Attended. */
  attendedAt: string;
  /** When "Reached final round" was ticked. */
  finalAt?: string;
  /** When "Not Selected" was ticked. */
  rejectedAt?: string;
};
export type Journey = Record<string, JourneyEntry>;
export const NO_JOURNEY: Journey = {};

/** Finished mock rounds, as ISO times. */
export const NO_MOCKS: string[] = [];
export const MAX_MOCKS = 300;

/* ---------- Spam-folder reminder ---------- */

export const FOLLOWUP_AFTER_MS = 3 * 3600000;
/** After two days the next-round mail has been seen or missed; the reminder is dropped. */
const FOLLOWUP_USABLE_MS = 48 * 3600000;

export function followupNotices(journey: Journey, delivered: Notice[], now: Date): Notice[] {
  const seen = new Set(delivered.map((n) => n.key));
  const out: Notice[] = [];
  for (const [id, e] of Object.entries(journey)) {
    const marked = new Date(e.attendedAt).getTime();
    const since = now.getTime() - marked;
    if (!Number.isFinite(marked) || e.rejectedAt || since < FOLLOWUP_AFTER_MS || since > FOLLOWUP_USABLE_MS) continue;
    const key = `${id}|followup|${e.attendedAt}`;
    if (seen.has(key)) continue;
    out.push({
      key,
      walkinId: id,
      kind: "followup",
      title: `Check your mail and calls: ${e.company}`,
      body: `Check Gmail Spam/Promotions folder and missed calls for ${e.company} next-round links.`,
      links: [{ label: "My Day", href: "/plan" }],
      at: now.toISOString(),
      read: false,
    });
  }
  return out;
}

/* ---------- Weekly summary ---------- */

/** Monday 00:00 of the week `now` falls in, local time. */
export function weekStart(now: Date) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export type WeekStats = { from: Date; to: Date; attended: number; mocks: number; finals: number };

export function weekStats(journey: Journey, mocks: string[], now: Date): WeekStats {
  const from = weekStart(now);
  const next = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 7);
  const inWeek = (iso?: string) => {
    if (!iso) return false;
    const t = new Date(iso).getTime();
    return t >= from.getTime() && t < next.getTime();
  };
  const entries = Object.values(journey);
  return {
    from,
    to: new Date(next.getFullYear(), next.getMonth(), next.getDate() - 1),
    attended: entries.filter((e) => inWeek(e.attendedAt)).length,
    mocks: mocks.filter(inWeek).length,
    finals: entries.filter((e) => inWeek(e.finalAt)).length,
  };
}

const shortDate = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
export const weekLabel = (s: WeekStats) => `${shortDate(s.from)} – ${shortDate(s.to)}`;

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function weekShareText(s: WeekStats) {
  return [
    `My Weekly Job-Hunt Progress (${weekLabel(s)})`,
    `• ${count(s.attended, "drive", "drives")} attended`,
    `• ${count(s.mocks, "mock round", "mock rounds")} completed`,
    `• ${count(s.finals, "final round", "final rounds")} reached`,
    "Still walking in. Tracked with Valky.",
  ].join("\n");
}

/* ---------- 3-rejection skill fix ---------- */

export const REJECTIONS_NEEDED = 3;

export type FixDay = { title: string; topics: string[] };
type FixPlan = { label: string; days: [FixDay, FixDay, FixDay] };

export const SKILL_FIX: Record<RoleType, FixPlan> = {
  it: {
    label: "IT / Software",
    days: [
      {
        title: "Aptitude and basics",
        topics: [
          "Percentages, ratios, time and work, number series: 20 timed questions",
          "OOP in your own words: class, object, inheritance, polymorphism, with one example each",
          "SQL: SELECT with WHERE, GROUP BY, and one two-table JOIN written by hand",
        ],
      },
      {
        title: "Code on paper",
        topics: [
          "Write without an editor: reverse a string, palindrome, largest of an array, Fibonacci, prime check",
          "Arrays and strings: say the time taken by each loop aloud as you write it",
          "One language only: revise its data types, loops, functions and exceptions",
        ],
      },
      {
        title: "Project and HR",
        topics: [
          "Your project in 60 seconds: the problem, what you built, one bug you fixed",
          "“Tell me about yourself” and “Why should we hire you?” spoken aloud, 45 seconds each",
          "One full mock round in Valky; fix the weakest answer and repeat it",
        ],
      },
    ],
  },
  voice: {
    label: "Voice / BPO",
    days: [
      {
        title: "Speaking clearly",
        topics: [
          "Three JAM topics, 60 seconds each, recorded on your phone and played back",
          "Cut the fillers: “umm”, “basically”, “actually”. Pause instead",
          "Slow down: aim for a pace where every word ending is heard",
        ],
      },
      {
        title: "Grammar and listening",
        topics: [
          "Tenses in self-introduction: “I completed”, “I have worked”, “I am looking for”",
          "Listen to a 2-minute English clip and repeat it sentence by sentence",
          "Typing: three 60-second tests, accuracy before speed",
        ],
      },
      {
        title: "Customer and HR answers",
        topics: [
          "“How would you handle an angry customer?”: listen, apologise, solve, confirm",
          "Night shift, rotational offs and relocation: decide your honest answer now",
          "One full mock round in Valky, spoken aloud rather than typed in your head",
        ],
      },
    ],
  },
  nonit: {
    label: "Non-IT / Operations",
    days: [
      {
        title: "Communication",
        topics: [
          "Self-introduction in 45 seconds: education, one strength with proof, why this role",
          "Two JAM topics aloud; record and replay",
          "Write a five-line email asking for a document, with no spelling mistakes",
        ],
      },
      {
        title: "Aptitude and computer basics",
        topics: [
          "Percentages, averages and simple interest: 20 timed questions",
          "Excel: SUM, IF, VLOOKUP, sorting and filtering, explained in one line each",
          "Typing: three 60-second tests, accuracy before speed",
        ],
      },
      {
        title: "Role and HR answers",
        topics: [
          "Read the job description again and name three tasks you would do daily",
          "“Why this role and not IT?” and “Where do you see yourself in two years?”",
          "One full mock round in Valky; fix the weakest answer and repeat it",
        ],
      },
    ],
  },
  finance: {
    label: "Finance / Accounts",
    days: [
      {
        title: "Accounting basics",
        topics: [
          "Golden rules of accounting and ten journal entries written by hand",
          "Trial balance, P&L and balance sheet: what goes where, in your own words",
          "Accounts payable and receivable: the steps from invoice to payment",
        ],
      },
      {
        title: "Tax and tools",
        topics: [
          "GST: CGST, SGST, IGST and input credit with one worked example",
          "TDS basics and bank reconciliation: why the two balances differ",
          "Excel: SUMIF, VLOOKUP and a pivot table on any sample sheet",
        ],
      },
      {
        title: "Interview answers",
        topics: [
          "Explain one entry end to end: purchase on credit, then payment",
          "“Why finance?” and “Are you comfortable with month-end deadlines?”",
          "One full mock round in Valky; fix the weakest answer and repeat it",
        ],
      },
    ],
  },
  core: {
    label: "Core / Pharma",
    days: [
      {
        title: "Core subject",
        topics: [
          "The ten definitions panels ask first in your branch, written from memory",
          "One instrument or machine you used: principle, parts, and one precaution",
          "Units, formulas and one numerical from each main subject",
        ],
      },
      {
        title: "Shop floor and quality",
        topics: [
          "GMP, SOP, QA versus QC, and why documentation matters, one line each",
          "Safety: PPE, what you do first in a spill or a machine fault",
          "Your project or internship in 60 seconds: aim, method, result",
        ],
      },
      {
        title: "HR and shift questions",
        topics: [
          "Shifts, standing work and relocation: decide your honest answer now",
          "“Tell me about yourself” aloud, 45 seconds, with your branch and one strength",
          "One full mock round in Valky; fix the weakest answer and repeat it",
        ],
      },
    ],
  },
};

export type SkillFix = { category: RoleType; label: string; companies: string[]; rounds: { name: string; count: number }[]; days: FixDay[] };

/** One plan for each category with three or more "Not Selected" results, most rejections first. */
export function skillFixes(journey: Journey): SkillFix[] {
  const byCategory = new Map<RoleType, JourneyEntry[]>();
  for (const e of Object.values(journey)) {
    if (!e.rejectedAt) continue;
    byCategory.set(e.category, [...(byCategory.get(e.category) ?? []), e]);
  }
  return [...byCategory.entries()]
    .filter(([, list]) => list.length >= REJECTIONS_NEEDED)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([category, list]) => {
      const tally = new Map<string, number>();
      for (const e of list) for (const r of new Set(e.rounds)) tally.set(r, (tally.get(r) ?? 0) + 1);
      return {
        category,
        label: SKILL_FIX[category].label,
        companies: list.sort((a, b) => b.rejectedAt!.localeCompare(a.rejectedAt!)).map((e) => e.company),
        rounds: [...tally.entries()].map(([name, n]) => ({ name, count: n })).sort((a, b) => b.count - a.count).slice(0, 3),
        days: SKILL_FIX[category].days,
      };
    });
}
