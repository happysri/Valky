import type { Walkin } from "./types";

/**
 * What a listing's eligibility line says about career gaps, marks and degree.
 * Read from the text the recruiter wrote; anything the text does not mention stays
 * "not stated", and the app says so instead of guessing.
 */
export type Fit = {
  /** "ok": gaps accepted. "no": gaps not accepted. null: not stated. */
  gap: "ok" | "no" | null;
  /** Minimum percentage asked for. 0: the listing says there is none. null: not stated. */
  cutoff: number | null;
  /** "ok": backlogs accepted. "no": no active backlogs allowed. null: not stated. */
  backlogs: "ok" | "no" | null;
  /** Open to any graduate, or lists a non-engineering degree. */
  anyGraduate: boolean;
};

const GAP_NO = /\b(no|without|zero)\s+(any\s+)?(career\s+|education(al)?\s+|academic\s+|year\s+)?gaps?\b|\bgaps?\s+(is\s+|are\s+)?not\s+(accepted|allowed|considered)/i;
const GAP_OK =
  /\bgaps?\s+(is\s+|are\s+)?(accepted|allowed|ok|okay|fine|friendly|no bar|considered|welcome)|\b(career|education(al)?|academic)\s+gaps?\s+(candidates\s+)?(can|may)\s+(apply|attend)|\bany year of pass|\byear of passing:?\s+no bar|\b(up ?to|max(imum)?( of)?)\s+\d\s+years?\s+(of\s+)?gap/i;
const CUTOFF_NONE = /\bno\s+(percentage|%|marks?|cut-?off|aggregate)\s*(criteria|bar|cut-?off|required)?|\b(percentage|%|marks)\s+(is\s+)?no bar|\bno\s+cut-?off/i;
const BACKLOG_NO = /\b(no|without|zero)\s+(any\s+)?(active\s+|current\s+|standing\s+|pending\s+)?(backlogs?|arrears?)\b/i;
const BACKLOG_OK = /\b(backlogs?|arrears?)\s+(is\s+|are\s+)?(accepted|allowed|ok|okay|fine|no bar)|\bwith\s+backlogs?\s+(can|may)/i;
const NON_ENGG = /\bany\s+(graduate|graduation|degree|stream)|\b(12th|inter(mediate)?|10\+2)\b|\bb\.?\s?com\b|\bbba\b|\bbbm\b|\bb\.?\s?sc\b|\bb\.?\s?a\b(?!\w)|\bmba\b|\bb\.?\s?pharm|\bdiploma\b|\bundergraduates?\b/i;

export function fitOf(w: Pick<Walkin, "eligibility">): Fit {
  const text = w.eligibility ?? "";
  let cutoff: number | null = null;
  if (CUTOFF_NONE.test(text)) cutoff = 0;
  else {
    const pct = text.match(/(\d{2})(?:\.\d+)?\s*(%|percent)/i);
    const cgpa = text.match(/(\d(?:\.\d+)?)\s*\+?\s*cgpa|cgpa\s*(?:of\s*)?(\d(?:\.\d+)?)/i);
    if (pct) cutoff = Number(pct[1]);
    // A 10-point CGPA is read as roughly ten times the percentage.
    else if (cgpa) cutoff = Math.round(Number(cgpa[1] ?? cgpa[2]) * 10);
  }
  return {
    gap: GAP_NO.test(text) ? "no" : GAP_OK.test(text) ? "ok" : null,
    cutoff,
    backlogs: BACKLOG_NO.test(text) ? "no" : BACKLOG_OK.test(text) ? "ok" : null,
    anyGraduate: NON_ENGG.test(text) && !/\bany\s+technical\s+graduate/i.test(text),
  };
}

export type FitFilter = "gap" | "cutoff" | "anygrad";
export const STRICT_CUTOFF = 60;

export const FIT_FILTERS: { key: FitFilter; label: string }[] = [
  { key: "gap", label: "Gap Friendly" },
  { key: "cutoff", label: "No 60% Cutoff" },
  { key: "anygrad", label: "Any Graduate / Non-IT" },
];

/**
 * A filter removes the drives that are known to be strict. A drive that says nothing
 * stays in the list, with a note to confirm before travelling (see fitNotes).
 */
export function passesFit(w: Pick<Walkin, "eligibility" | "roleType">, filters: readonly string[]) {
  if (filters.length === 0) return true;
  const fit = fitOf(w);
  if (filters.includes("gap") && fit.gap === "no") return false;
  if (filters.includes("cutoff") && fit.cutoff !== null && fit.cutoff >= STRICT_CUTOFF) return false;
  if (filters.includes("anygrad") && !fit.anyGraduate) return false;
  return true;
}

export type FitNote = { text: string; tone: "good" | "warn" | "unknown" };

const gapNote = (fit: Fit): FitNote =>
  fit.gap === "ok"
    ? { text: "Gap accepted", tone: "good" }
    : fit.gap === "no"
      ? { text: "No gap allowed", tone: "warn" }
      : { text: "Gap policy not stated", tone: "unknown" };

const cutoffNote = (fit: Fit): FitNote =>
  fit.cutoff === null
    ? { text: "No % cutoff stated", tone: "unknown" }
    : fit.cutoff === 0
      ? { text: "No % criteria", tone: "good" }
      : fit.cutoff >= STRICT_CUTOFF
        ? { text: `${fit.cutoff}% cutoff`, tone: "warn" }
        : { text: `${fit.cutoff}% cutoff`, tone: "good" };

/** Card notes for the filters that are switched on. */
export function fitNotes(w: Pick<Walkin, "eligibility">, filters: readonly string[]): FitNote[] {
  const fit = fitOf(w);
  const notes: FitNote[] = [];
  if (filters.includes("gap")) notes.push(gapNote(fit));
  if (filters.includes("cutoff")) notes.push(cutoffNote(fit));
  return notes;
}

/** Everything the listing says (and does not say), for the detail view. */
export function fitSummary(w: Pick<Walkin, "eligibility">): FitNote[] {
  const fit = fitOf(w);
  const notes = [gapNote(fit), cutoffNote(fit)];
  if (fit.backlogs === "no") notes.push({ text: "No active backlogs", tone: "warn" });
  if (fit.backlogs === "ok") notes.push({ text: "Backlogs accepted", tone: "good" });
  if (fit.anyGraduate) notes.push({ text: "Any graduate / non-IT", tone: "good" });
  return notes;
}

export const hasUnstated = (notes: FitNote[]) => notes.some((n) => n.tone === "unknown");
