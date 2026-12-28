import { time12 } from "./format";
import { dayCount, dayNumber, isMultiDay } from "./multiday";
import type { Walkin } from "./types";

/**
 * Reminders for the day a student plans to attend. Everything here runs on the
 * device: the app checks what is due while it is open (and on opening), and the
 * calendar file hands the same two alerts to the phone's own calendar so they
 * also arrive when Valky is closed.
 */

export type ReminderKind = "night" | "morning";
export const REMINDERS: Record<ReminderKind, { label: string; hhmm: string; dayShift: number; hint: string }> = {
  night: { label: "Night Before (8:00 PM)", hhmm: "20:00", dayShift: -1, hint: "Prep: questions and resume" },
  morning: { label: "Morning Of (7:30 AM)", hhmm: "07:30", dayShift: 0, hint: "Travel and documents" },
};
export const REMINDER_KINDS = Object.keys(REMINDERS) as ReminderKind[];

/** Which reminders are on, per walk-in id. */
export type ReminderPrefs = Record<string, Partial<Record<ReminderKind, boolean>>>;
export const NO_PREFS: ReminderPrefs = {};

/** A reminder or alert that has been delivered, kept for the Updates tab. */
export type Notice = {
  /** Unique per drive, kind and date, so nothing is delivered twice. */
  key: string;
  walkinId: string;
  kind: ReminderKind | "filled" | "followup" | "leave";
  title: string;
  body: string;
  links: { label: string; href: string }[];
  at: string;
  read: boolean;
};
export const NO_NOTICES: Notice[] = [];
const KEEP_NOTICES_MS = 4 * 86400000;

const pad = (n: number) => String(n).padStart(2, "0");

/** A local date-time `offset` days from `now` at "HH:MM". */
export function atLocal(now: Date, offset: number, hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, h, m, 0, 0);
}

const dayStamp = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

/**
 * When a reminder fires and when it stops being useful: midnight for the night-before
 * one (after that it is no longer "tomorrow"), the end of the drive for the morning one.
 */
export function reminderWindow(w: Pick<Walkin, "dayOffset" | "start" | "end">, kind: ReminderKind, now: Date) {
  const r = REMINDERS[kind];
  return { from: atLocal(now, w.dayOffset + r.dayShift, r.hhmm), until: atLocal(now, w.dayOffset, kind === "night" ? "00:00" : w.end) };
}

/** Whether the reminder can still be delivered: its moment may have passed, but the reason for it has not. */
export function reminderUsable(w: Pick<Walkin, "dayOffset" | "start" | "end">, kind: ReminderKind, now: Date) {
  const { from, until } = reminderWindow(w, kind, now);
  return from < until && now < until;
}

export function noticeFor(w: Walkin, kind: ReminderKind, now: Date): Notice {
  const key = `${w.id}|${kind}|${dayStamp(atLocal(now, w.dayOffset, "00:00"))}`;
  const multi = isMultiDay(w);
  const day = multi ? ` (Day ${dayNumber(w)} of ${dayCount(w)})` : "";
  if (kind === "night") {
    const scout = multi && dayNumber(w) > 1;
    return {
      key,
      walkinId: w.id,
      kind,
      title: `Tomorrow, ${time12(w.start)}: ${w.company}${day}`,
      body: scout
        ? "Read what earlier attendees were asked, then tailor your resume and print it tonight."
        : "Practise the likely questions, then tailor your resume and print it tonight.",
      links: [
        scout ? { label: "Insider brief and questions", href: `/?drive=${w.id}` } : { label: "Practise questions", href: `/interview?drive=${w.id}` },
        { label: "Tailor resume", href: `/resume?drive=${w.id}` },
      ],
      at: now.toISOString(),
      read: false,
    };
  }
  return {
    key,
    walkinId: w.id,
    kind,
    title: `Today, ${time12(w.start)}: ${w.company}${day}`,
    body: `${w.area} · ${w.landmark}. Check your route and fare, and pack: ${w.documents.join(", ")}.`,
    links: [{ label: "Route and checklist", href: "/plan" }],
    at: now.toISOString(),
    read: false,
  };
}

/** Reminders that are switched on, have reached their time, are still useful and were not delivered yet. */
export function dueNotices(plan: Walkin[], prefs: ReminderPrefs, delivered: Notice[], now: Date): Notice[] {
  const seen = new Set(delivered.map((n) => n.key));
  const out: Notice[] = [];
  for (const w of plan) {
    for (const kind of REMINDER_KINDS) {
      // On unless the student switched it off for this drive.
      if (prefs[w.id]?.[kind] === false) continue;
      const { from, until } = reminderWindow(w, kind, now);
      if (!(from < until) || now < from || now >= until) continue;
      const notice = noticeFor(w, kind, now);
      if (!seen.has(notice.key)) out.push(notice);
    }
  }
  return out;
}

/** How long before the leave-by time the "time to leave" alert fires. */
export const LEAVE_LEAD_MIN = 15;

/**
 * "Time to leave" for today's first drive: fires a little before the leave-by time the
 * scheduler worked out, and stops being useful once the reporting time has passed.
 */
export function leaveNotice(first: Walkin, leaveMin: number, detail: string, delivered: Notice[], now: Date): Notice | null {
  const key = `${first.id}|leave|${dayStamp(now)}`;
  if (delivered.some((n) => n.key === key)) return null;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const [h, m] = first.start.split(":").map(Number);
  if (nowMin < leaveMin - LEAVE_LEAD_MIN || nowMin >= h * 60 + m) return null;
  const hhmm = `${pad(Math.floor(leaveMin / 60))}:${pad(leaveMin % 60)}`;
  return {
    key,
    walkinId: first.id,
    kind: "leave",
    title: nowMin >= leaveMin ? `Leave now for ${first.company}` : `Leave by ${time12(hhmm)} for ${first.company}`,
    body: `${detail}. Reporting time ${time12(first.start)} at ${first.landmark || first.area}.`,
    links: [
      { label: "Open route", href: "/route" },
      { label: "Drive card", href: "/gatepass" },
    ],
    at: now.toISOString(),
    read: false,
  };
}

/** Newest first, without entries too old to matter. */
export function addNotices(list: Notice[], fresh: Notice[], now: Date) {
  const keys = new Set(fresh.map((n) => n.key));
  return [...fresh, ...list.filter((n) => !keys.has(n.key))].filter((n) => now.getTime() - new Date(n.at).getTime() < KEEP_NOTICES_MS);
}

/* ---------- Calendar file (.ics) ---------- */

const utcStamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** RFC 5545 allows 75 octets a line; folding at 60 characters leaves room for multi-byte text. */
function fold(line: string) {
  const parts: string[] = [];
  for (let i = 0; i < line.length; i += 60) parts.push((i ? " " : "") + line.slice(i, i + 60));
  return parts.join("\r\n");
}

/**
 * One calendar event for the chosen day, carrying both alerts: 8:00 PM the night
 * before and 7:30 AM on the day (left out when they would fall after the start).
 * Times are written in UTC, so the phone shows them correctly in any time zone.
 */
export function buildIcs(w: Walkin, now: Date, origin: string) {
  const start = atLocal(now, w.dayOffset, w.start);
  const end = atLocal(now, w.dayOffset, w.end);
  const multi = isMultiDay(w) ? ` (Day ${dayNumber(w)} of ${dayCount(w)})` : "";
  const description = [
    `${w.role} at ${w.company}${multi}`,
    `Venue: ${w.venue} (${w.landmark})`,
    w.rounds.length ? `Rounds: ${w.rounds.join(", ")}` : "",
    `Carry: ${w.documents.join(", ")}`,
    w.verified ? "" : "Not verified by Valky: confirm with the company before you travel.",
    "Never pay a fee to attend a walk-in.",
    `Route, fares and checklist: ${origin}/plan`,
  ].filter(Boolean).join("\n");

  const alarm = (kind: ReminderKind, text: string) => {
    const at = atLocal(now, w.dayOffset + REMINDERS[kind].dayShift, REMINDERS[kind].hhmm);
    const minutes = Math.round((start.getTime() - at.getTime()) / 60000);
    if (minutes <= 0) return [];
    return ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(text)}`, `TRIGGER:-PT${minutes}M`, "END:VALARM"];
  };

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Valky//Walk-in Reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:valky-${w.id.replace(/[^A-Za-z0-9-]/g, "")}-${dayStamp(start)}@valky.app`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART:${utcStamp(start)}`,
    `DTEND:${utcStamp(end > start ? end : new Date(start.getTime() + 3600000))}`,
    `SUMMARY:${esc(`Walk-in: ${w.company}${multi}`)}`,
    `LOCATION:${esc(`${w.venue}, ${w.city}`)}`,
    `DESCRIPTION:${esc(description)}`,
    ...alarm("night", `Tomorrow ${time12(w.start)}: ${w.company} walk-in. Prep questions and print your resume.`),
    ...alarm("morning", `Today ${time12(w.start)}: ${w.company} walk-in. Check your route and documents.`),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

export const icsFileName = (w: Pick<Walkin, "company">) => `valky-${w.company.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "walk-in"}.ics`;
