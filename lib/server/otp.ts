import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { Db } from "./ingest";

/** How long a code works, how soon another can be asked for, and the caps that stop guessing and flooding. */
export const OTP_TTL_SEC = 5 * 60;
export const OTP_RESEND_SEC = 30;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_SENDS_PER_HOUR = 5;

const hashOf = (phone: string, code: string) => createHmac("sha256", process.env.SESSION_SECRET!).update(`otp|${phone}|${code}`).digest("hex");

type Row = { expires_at: string | Date; attempts: number; sent_count: number; window_start: string | Date; sent_at: string | Date; code_hash: string };
const ms = (v: string | Date) => new Date(v).getTime();

export type OtpIssue = { ok: true; code: string } | { ok: false; reason: "wait"; retryIn: number } | { ok: false; reason: "too_many" };

/** Makes a fresh 6-digit code for the number, replacing any earlier one. */
export async function issueOtp(db: Db, phone: string, now = Date.now()): Promise<OtpIssue> {
  // Numbers are not kept once their code is a day old: a number that never signed in leaves no trace.
  await db.query("DELETE FROM otp_codes WHERE expires_at < now() - interval '1 day' AND sent_at < now() - interval '1 day'", []);
  const prev = (await db.query("SELECT expires_at, attempts, sent_count, window_start, sent_at, code_hash FROM otp_codes WHERE phone = $1", [phone])).rows[0] as Row | undefined;
  let count = 1;
  let windowStart = new Date(now);
  if (prev) {
    const since = (now - ms(prev.sent_at)) / 1000;
    if (since < OTP_RESEND_SEC) return { ok: false, reason: "wait", retryIn: Math.ceil(OTP_RESEND_SEC - since) };
    if (now - ms(prev.window_start) < 3600_000) {
      if (prev.sent_count >= OTP_MAX_SENDS_PER_HOUR) return { ok: false, reason: "too_many" };
      count = prev.sent_count + 1;
      windowStart = new Date(prev.window_start);
    }
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.query(
    `INSERT INTO otp_codes (phone, code_hash, expires_at, attempts, sent_count, window_start, sent_at)
     VALUES ($1, $2, $3, 0, $4, $5, $6)
     ON CONFLICT (phone) DO UPDATE SET code_hash = $2, expires_at = $3, attempts = 0, sent_count = $4, window_start = $5, sent_at = $6`,
    [phone, hashOf(phone, code), new Date(now + OTP_TTL_SEC * 1000).toISOString(), count, windowStart.toISOString(), new Date(now).toISOString()],
  );
  return { ok: true, code };
}

export type OtpCheck = "ok" | "wrong" | "expired" | "locked" | "none";

/** Checks a code. A right code is used up; a wrong one counts against the five tries. */
export async function checkOtp(db: Db, phone: string, code: string, now = Date.now()): Promise<OtpCheck> {
  // The attempt is counted first, in one statement, so two guesses sent together cannot share a try.
  const row = (await db.query("UPDATE otp_codes SET attempts = attempts + 1 WHERE phone = $1 RETURNING expires_at, attempts, sent_count, window_start, sent_at, code_hash", [phone])).rows[0] as Row | undefined;
  if (!row) return "none";
  if (ms(row.expires_at) < now) return "expired";
  if (row.attempts > OTP_MAX_ATTEMPTS) return "locked";
  const a = Buffer.from(hashOf(phone, code));
  const b = Buffer.from(row.code_hash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return row.attempts >= OTP_MAX_ATTEMPTS ? "locked" : "wrong";
  // Used once. The send counters are kept so a fresh code cannot be asked for straight away without limit.
  await db.query("UPDATE otp_codes SET expires_at = to_timestamp(0) WHERE phone = $1", [phone]);
  return "ok";
}

/* ---------- Delivery ---------- */

/**
 * SMS goes through a gateway you sign up for (MSG91, Twilio, Fast2SMS ...). Set SMS_GATEWAY_URL and
 * SMS_GATEWAY_KEY and the server POSTs { to, code, message } to it with a Bearer key.
 * With no gateway, codes can only be shown on screen in test mode (never in production unless
 * OTP_TEST_MODE=1 is set on purpose).
 */
export const smsConfigured = () => Boolean(process.env.SMS_GATEWAY_URL && process.env.SMS_GATEWAY_KEY);
export const otpTestMode = () => !smsConfigured() && (process.env.OTP_TEST_MODE === "1" || process.env.NODE_ENV !== "production");

export async function sendOtpSms(phone: string, code: string): Promise<boolean> {
  try {
    const res = await fetch(process.env.SMS_GATEWAY_URL!, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.SMS_GATEWAY_KEY}` },
      body: JSON.stringify({ to: phone, code, message: `${code} is your Valky sign-in code. It works for 5 minutes. Do not share it with anyone.` }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
