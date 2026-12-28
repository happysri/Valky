/**
 * Reporting a listing. Shared by the apps and the server so both use the same reasons.
 * Reasons are fixed choices on purpose: a tap cannot carry an accusation in free text.
 */
export const REPORT_REASONS = [
  { key: "asked_fee", label: "Asked for a fee or deposit" },
  { key: "wrong_venue", label: "Venue is wrong or not found" },
  { key: "not_happening", label: "No drive at this date or time" },
  { key: "not_company", label: "Not the company it says" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["key"];
export const REPORT_KEYS = REPORT_REASONS.map((r) => r.key) as [ReportReason, ...ReportReason[]];

/** Distinct users whose reports hold a listing back until the admin has looked. */
export const REPORTS_TO_HOLD = 3;

/** Shown on a held listing the student already saved. It states what happened, not a verdict. */
export const HELD_NOTE = "Other students reported a problem with this listing and Valky is checking it. Confirm with the company before you travel.";
