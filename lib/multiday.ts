import type { Walkin } from "./types";

/**
 * Multi-day drives (2 or 3 consecutive days). Shared by the browser and the server.
 *
 * A raw listing stores the offset of its FIRST day in `dayOffset` plus `days`.
 * The browser resolves each one to the single day this user attends (their pick, or
 * the next day still open), so every screen keeps treating `dayOffset` as "the day".
 */

export const MAX_DAYS = 3;

type Span = Pick<Walkin, "dayOffset" | "days" | "startOffset">;

export const dayCount = (w: Pick<Walkin, "days">) => Math.min(MAX_DAYS, Math.max(1, Math.floor(w.days ?? 1)));
export const isMultiDay = (w: Pick<Walkin, "days">) => dayCount(w) > 1;
export const firstOffset = (w: Span) => w.startOffset ?? w.dayOffset;
export const lastOffset = (w: Span) => firstOffset(w) + dayCount(w) - 1;
/** True when the drive is running on the given day offset (0 = today). */
export const runsOn = (w: Span, offset: number) => offset >= firstOffset(w) && offset <= lastOffset(w);
/** Which day of the drive a day offset is: 1, 2 or 3. */
export const dayNumberAt = (w: Span, offset: number) => offset - firstOffset(w) + 1;
/** The day of the drive this (resolved) walk-in is set to. */
export const dayNumber = (w: Span) => dayNumberAt(w, w.dayOffset);
/** Day numbers that have not passed yet. */
export const openDays = (w: Span) => Array.from({ length: dayCount(w) }, (_, i) => i + 1).filter((n) => firstOffset(w) + n - 1 >= 0);

/**
 * Points a multi-day drive at one day: the user's pick when it is still ahead,
 * otherwise the first day that has not passed. Null once the whole drive is over.
 */
export function resolveDay(w: Walkin, pick?: number): Walkin | null {
  if (w.startOffset !== undefined) return w;
  if (!isMultiDay(w)) return w.dayOffset < 0 ? null : w;
  const first = w.dayOffset;
  const last = first + dayCount(w) - 1;
  if (last < 0) return null;
  const earliest = Math.max(first, 0);
  const picked = Number.isInteger(pick) ? first + (pick as number) - 1 : earliest;
  return { ...w, startOffset: first, dayOffset: picked >= earliest && picked <= last ? picked : earliest };
}

export const driveKind = (days: number) => (days >= 3 ? `${days}-Day Mega Drive` : `${days}-Day Drive`);

/** "3-Day Mega Drive • Day 2 of 3" */
export function megaLabel(w: Span) {
  const n = dayCount(w);
  return `${driveKind(n)} • Day ${dayNumber(w)} of ${n}`;
}

/**
 * How multi-day drives usually go: the first day draws the longest queue and the
 * last day has the fewest seats left. A rule of thumb, not live data.
 */
export function crowdTips(days: number): string[] {
  if (days >= 3) return ["Heavy Crowd", "Best Balance", "Limited Slots"];
  return ["Heavy Crowd", "Shorter Queue, Fewer Slots"];
}

export const crowdTipText = (days: number) => crowdTips(days).map((t, i) => `Day ${i + 1}: ${t}`).join(" • ");

/** "Day 1" or "Day 1–2": the days before the given one. */
export const earlierDays = (day: number) => (day <= 2 ? "Day 1" : `Day 1–${day - 1}`);
