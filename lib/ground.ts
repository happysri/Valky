import { time12 } from "./format";
import { mapsPlaceUrl, roadKm, travelMinutes, type Point } from "./geo";
import type { Nearest } from "./hubs";
import type { RoleType, Walkin } from "./types";

/* ---------- Expected CTC ---------- */

export type CtcRange = { low: number; high: number; basis: string };

/**
 * Typical fresher pay in Hyderabad by kind of role, in lakhs per annum. These are
 * broad market estimates kept in one place so they are easy to correct; they are
 * not figures from any company and the card says so.
 */
/** First match wins, so the narrower pattern comes first ("non-voice" before "voice"). */
const BY_ROLE: { match: RegExp; range: CtcRange }[] = [
  { match: /international voice|us voice|uk voice/i, range: { low: 2.6, high: 4.0, basis: "international voice process" } },
  { match: /chat|non[- ]?voice|back office|data entry/i, range: { low: 1.6, high: 2.6, basis: "non-voice and back-office" } },
  { match: /voice|customer support|customer service|bpo|call cent/i, range: { low: 1.8, high: 3.0, basis: "voice and customer support" } },
  { match: /data analyst|analyst/i, range: { low: 2.8, high: 4.5, basis: "analyst trainee" } },
  { match: /software|developer|engineer trainee|programmer|sde|full[- ]?stack|web/i, range: { low: 3.0, high: 4.5, basis: "entry-level software" } },
  { match: /cloud|devops|network|technical support|support engineer|it support/i, range: { low: 2.4, high: 3.8, basis: "IT support and infrastructure" } },
  { match: /test|qa engineer/i, range: { low: 2.4, high: 3.6, basis: "software testing" } },
  { match: /account|finance|kyc|claims|banking|process associate|operations associate/i, range: { low: 2.0, high: 3.2, basis: "finance and operations processes" } },
  { match: /pharma|production|qc|quality|chemist|plant/i, range: { low: 1.8, high: 3.0, basis: "pharma and production trainee" } },
  { match: /sales|store|retail|marketing|field/i, range: { low: 1.8, high: 3.0, basis: "sales and retail" } },
];

const BY_TYPE: Record<RoleType, CtcRange> = {
  it: { low: 2.8, high: 4.5, basis: "entry-level IT" },
  voice: { low: 1.8, high: 3.0, basis: "voice and customer support" },
  finance: { low: 2.0, high: 3.2, basis: "finance and operations processes" },
  core: { low: 1.8, high: 3.0, basis: "core and pharma trainee" },
  nonit: { low: 1.8, high: 2.8, basis: "non-IT graduate" },
};

export function ctcRange(w: Pick<Walkin, "role" | "roleType">): CtcRange {
  return BY_ROLE.find((r) => r.match.test(w.role))?.range ?? BY_TYPE[w.roleType];
}

const lpa = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
export const ctcLabel = (r: CtcRange) => `₹${lpa(r.low)}–${lpa(r.high)} LPA`;

/** A figure the listing itself states, e.g. "₹4.0 LPA"; null when it gives none. */
export function statedSalary(w: Pick<Walkin, "salary">) {
  return /₹|\blpa\b|\d\s*k\b/i.test(w.salary) ? w.salary : null;
}

/** Two polite sentences for "What are your salary expectations?". */
export function ctcScript(w: Pick<Walkin, "role" | "roleType" | "salary" | "company">) {
  const stated = statedSalary(w);
  const first = "As a fresher, my first priority is to learn and grow in this role.";
  if (stated) return `${first} I understand the package for this position is ${stated}, and I am comfortable with that.`;
  return `${first} I am comfortable with your standard package for freshers, and from what I understand it is around ${ctcLabel(ctcRange(w))} for this kind of role in Hyderabad.`;
}

/* ---------- Safety ---------- */

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const fromMinutes = (m: number) => `${String(Math.floor(Math.min(m, 23 * 60 + 45) / 60)).padStart(2, "0")}:${String(Math.min(m, 23 * 60 + 45) % 60).padStart(2, "0")}`;

/** Drives where getting home needs thought: night or rotational shifts, or a window that ends at 6 PM or later. */
export function lateReturn(w: Pick<Walkin, "shift" | "end">) {
  return w.shift === "night" || w.shift === "rotational" || w.end >= "18:00";
}

const WRAP_UP_MIN = 30;
const UNKNOWN_TRIP_MIN = 60;

/**
 * When the candidate should be back: the drive's end, half an hour to wrap up, then the
 * trip home (an hour when the home area is not set), rounded up to the quarter hour.
 */
export function expectedReturn(w: Pick<Walkin, "end" | "lat" | "lng">, home: Point | null) {
  const trip = home ? travelMinutes(roadKm(w, home)) : UNKNOWN_TRIP_MIN;
  return fromMinutes(Math.ceil((toMinutes(w.end) + WRAP_UP_MIN + trip) / 15) * 15);
}

/** The WhatsApp message: where the candidate is, until when, and when to expect them back. */
export function safeStatusText(w: Walkin, day: string, hub: Nearest, home: Point | null) {
  return [
    "*Safe status* (sent with Valky)",
    "I am attending a walk-in interview.",
    `🏢 ${w.company}`,
    `📍 ${w.landmark}, ${w.area}`,
    `🚇 Nearest: ${hub.hub.name}`,
    `🕒 ${day}, ${time12(w.start)} to ${time12(w.end)}`,
    `🏠 Expected back by about ${time12(expectedReturn(w, home))}`,
    `🗺 ${mapsPlaceUrl(w)}`,
    "I will message you when I leave. If you do not hear from me by then, please call.",
  ].join("\n");
}

export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

/* ---------- Offer safety checklist ---------- */

export const OFFER_CHECKS: { key: string; title: string; detail: string; danger?: boolean }[] = [
  {
    key: "originals",
    title: "Do not hand over original certificates",
    detail: "Show originals for verification and give photocopies. An employer that keeps your degree or marksheets can hold you to a job you want to leave.",
    danger: true,
  },
  {
    key: "fees",
    title: "Do not pay any fee or deposit",
    detail: "No processing, training, security, laptop or uniform charges. A genuine employer never asks a new joiner for money.",
    danger: true,
  },
  { key: "letter", title: "Get the offer in writing", detail: "On the company letterhead or from its official email domain, with your name, role, location and joining date." },
  { key: "ctc", title: "Read the CTC break-up", detail: "Check fixed pay, variable pay and deductions. Ask what the monthly in-hand amount will be." },
  { key: "bond", title: "Check for a bond or service agreement", detail: "Note the period and the amount you would owe if you leave early. Do not sign blank or undated pages." },
  { key: "company", title: "Verify the company", detail: "Match the office address, the website and the email domain. Be careful if the offer comes only by WhatsApp or from a personal email address." },
  { key: "copies", title: "Keep a copy of everything you sign", detail: "Take photos of each page before you return it, and never share an OTP, card PIN or net-banking password with anyone." },
];
