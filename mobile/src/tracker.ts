import type { Walkin } from "@core/types";

/** What happened with a drive, as the student records it. Kept on the phone only. */
export const OUTCOMES = [
  { key: "attended", label: "Attended", tone: "blue" },
  { key: "shortlisted", label: "Shortlisted", tone: "amber" },
  { key: "offer", label: "Got an offer", tone: "green" },
  { key: "not_selected", label: "Not selected", tone: "grey" },
  { key: "skipped", label: "Did not go", tone: "grey" },
] as const;

export type Outcome = (typeof OUTCOMES)[number]["key"];

/** One line of the tracker. The drive's details are copied in, because listings leave the feed once they end. */
export type Application = {
  id: string;
  company: string;
  role: string;
  area: string;
  /** The day of the drive, YYYY-MM-DD. */
  date: string;
  status: Outcome;
  /** When the status was last set (ISO timestamp). */
  at: string;
};

export const outcome = (key: string) => OUTCOMES.find((o) => o.key === key) ?? OUTCOMES[0];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The tracker with this drive set to a status; newest first, at most 60 kept. */
export function record(list: Application[], w: Walkin, status: Outcome, now = new Date()): Application[] {
  const earlier = list.find((a) => a.id === w.id);
  const day = new Date(now);
  day.setDate(day.getDate() + w.dayOffset);
  const entry: Application = { id: w.id, company: w.company, role: w.role, area: w.area, date: earlier?.date ?? iso(day), status, at: now.toISOString() };
  return [entry, ...list.filter((a) => a.id !== w.id)].slice(0, 60);
}
