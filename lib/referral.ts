import type { Resume } from "./types";

/** Referral codes: 8 characters, no look-alikes (no I, O, 0 or 1), so they survive being read off a poster. */
export const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const REF_LENGTH = 8;
export const isRefCode = (v: unknown): v is string => typeof v === "string" && /^[A-HJ-NP-Z2-9]{8}$/.test(v);

/** Most referral rewards one person can earn in a day and in all. Further friends still get their own bonus. */
export const REFERRAL_DAILY_CAP = 3;
export const REFERRAL_TOTAL_CAP = 20;

export const INVITE_TEXT = "Stop checking 10 WhatsApp groups! Check today's verified walk-ins + Metro/Auto fare saver + free AI resume check on Valky.";

/** The address printed on posters and sent in invites. Set NEXT_PUBLIC_SITE_URL in production. */
/** A development or private-network address, which must never be shown to a user as the app's link. */
export const isLocalOrigin = (origin: string) => /^https?:\/\/(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|\[::1\])/i.test(origin);

export function siteOrigin() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  return configured || (typeof window === "undefined" ? "" : window.location.origin);
}

export const inviteUrl = (origin: string, code: string | null) => (code ? `${origin}/?ref=${code}` : `${origin}/`);
export const inviteMessage = (origin: string, code: string | null) => `${INVITE_TEXT}\n${inviteUrl(origin, code)}`;
export const inviteWhatsappUrl = (origin: string, code: string | null) => `https://wa.me/?text=${encodeURIComponent(inviteMessage(origin, code))}`;

/**
 * A referral pays out once the invited friend has a real resume in Valky: a name,
 * at least three skills and one education entry. Checked on the server.
 */
export function resumeReady(resume: Pick<Resume, "name" | "skills" | "education">) {
  const skills = resume.skills.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
  return resume.name.trim().length >= 2 && skills.length >= 3 && resume.education.some((e) => e.degree.trim().length >= 2);
}

export type ReferralStats = { code: string; joined: number; rewarded: number; pending: number };
