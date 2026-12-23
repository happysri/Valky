import { randomInt } from "node:crypto";
import { REFERRAL_DAILY_CAP, REFERRAL_TOTAL_CAP, REF_ALPHABET, REF_LENGTH, type ReferralStats } from "../referral";
import type { Db } from "./ingest";

type Row = Record<string, unknown>;
const first = (r: { rows: unknown[] }) => (r.rows[0] as Row | undefined) ?? null;

const newCode = () => Array.from({ length: REF_LENGTH }, () => REF_ALPHABET[randomInt(REF_ALPHABET.length)]).join("");

/** The user's referral code, created the first time it is asked for. Random: it reveals nothing about the account. */
export async function ensureRefCode(db: Db, userId: string): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = first(await db.query("SELECT ref_code FROM users WHERE id = $1", [userId]));
    if (existing?.ref_code) return String(existing.ref_code);
    try {
      const row = first(await db.query("UPDATE users SET ref_code = $2 WHERE id = $1 AND ref_code IS NULL RETURNING ref_code", [userId, newCode()]));
      if (row?.ref_code) return String(row.ref_code);
    } catch {
      // The code collided with someone else's (unique index): try another.
    }
  }
  throw new Error("Could not allocate a referral code");
}

/**
 * Records who invited a new account. Only at sign-up, once per account, never for
 * one's own code. An unknown code is ignored.
 */
export async function linkReferral(db: Db, newUserId: string, code: string) {
  await db.query(
    `INSERT INTO referrals (referrer_id, referred_id)
     SELECT id, $1 FROM users WHERE ref_code = $2 AND id <> $1
     ON CONFLICT (referred_id) DO NOTHING`,
    [newUserId, code],
  );
}

/**
 * Pays out a pending referral for this (invited) user, exactly once, in one statement:
 * +1 credit to the friend, and +1 to the referrer unless they have reached their cap.
 * Returns "rewarded", "capped" (friend paid, referrer over the cap) or null (nothing pending).
 */
export async function settleReferral(db: Db, referredId: string): Promise<"rewarded" | "capped" | null> {
  const row = first(
    await db.query(
      `WITH r AS (
         UPDATE referrals SET settled_at = now(), status = CASE
           WHEN (SELECT count(*) FROM referrals x WHERE x.referrer_id = referrals.referrer_id AND x.status = 'rewarded') >= $2 THEN 'capped'
           WHEN (SELECT count(*) FROM referrals x WHERE x.referrer_id = referrals.referrer_id AND x.status = 'rewarded' AND x.settled_at > now() - interval '24 hours') >= $3 THEN 'capped'
           ELSE 'rewarded' END
         WHERE referred_id = $1 AND status = 'pending'
         RETURNING referrer_id, status
       ), referrer AS (
         UPDATE resume_credits SET balance = balance + 1, updated_at = now()
         WHERE user_id IN (SELECT referrer_id FROM r WHERE status = 'rewarded')
       ), friend AS (
         UPDATE resume_credits SET balance = balance + 1, updated_at = now()
         WHERE user_id = $1 AND EXISTS (SELECT 1 FROM r)
       )
       SELECT status FROM r`,
      [referredId, REFERRAL_TOTAL_CAP, REFERRAL_DAILY_CAP],
    ),
  );
  return row ? (row.status as "rewarded" | "capped") : null;
}

export async function referralStats(db: Db, userId: string): Promise<ReferralStats> {
  const code = await ensureRefCode(db, userId);
  const row = first(
    await db.query(
      `SELECT count(*)::int AS joined,
              count(*) FILTER (WHERE status = 'rewarded')::int AS rewarded,
              count(*) FILTER (WHERE status = 'pending')::int AS pending
       FROM referrals WHERE referrer_id = $1`,
      [userId],
    ),
  );
  return { code, joined: Number(row?.joined ?? 0), rewarded: Number(row?.rewarded ?? 0), pending: Number(row?.pending ?? 0) };
}
