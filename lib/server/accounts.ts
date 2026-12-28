import type { Db } from "./ingest";

/** Bump when the consent wording shown at sign-up changes. */
export const CONSENT_VERSION = "2026-12";

export type Plan = "single" | "pass";

export type Profile = {
  id: string;
  email: string;
  name: string | null;
  pass: boolean;
  credits: number;
  resume: unknown | null;
  state: unknown | null;
};

type Row = Record<string, unknown>;
const first = (r: { rows: unknown[] }) => (r.rows[0] as Row | undefined) ?? null;

/** Creates the account and its starting credit (1) together. Returns null if the email is taken. */
export async function createUser(db: Db, email: string, passwordHash: string | null, name: string | null, phone: string | null = null): Promise<string | null> {
  const row = first(
    await db.query(
      `WITH u AS (
         INSERT INTO users (email, password_hash, full_name, consent_given, consent_at, consent_version, phone)
         VALUES (lower($1), $2, $3, true, now(), $4, $5)
         ON CONFLICT (email) DO NOTHING
         RETURNING id
       ), c AS (
         INSERT INTO resume_credits (user_id) SELECT id FROM u
       )
       SELECT id FROM u`,
      [email, passwordHash, name, CONSENT_VERSION, phone],
    ),
  );
  return row ? String(row.id) : null;
}

export async function findLogin(db: Db, email: string): Promise<{ id: string; passwordHash: string | null } | null> {
  const row = first(await db.query("SELECT id, password_hash FROM users WHERE email = lower($1)", [email]));
  return row ? { id: String(row.id), passwordHash: (row.password_hash as string | null) ?? null } : null;
}

export async function getProfile(db: Db, id: string): Promise<Profile | null> {
  const row = first(
    await db.query(
      `SELECT u.id, u.email, u.full_name, u.pass_active, u.resume, u.client_state, COALESCE(c.balance, 0) AS balance
       FROM users u LEFT JOIN resume_credits c ON c.user_id = u.id
       WHERE u.id = $1`,
      [id],
    ),
  );
  if (!row) return null;
  return {
    id: String(row.id),
    email: String(row.email),
    name: (row.full_name as string | null) ?? null,
    pass: Boolean(row.pass_active),
    credits: Number(row.balance),
    resume: row.resume ?? null,
    state: row.client_state ?? null,
  };
}

export async function saveState(
  db: Db,
  id: string,
  data: { resume: unknown; state: unknown; skills: string[]; areas: string[]; name: string | null },
) {
  await db.query(
    `UPDATE users
     SET resume = $2::jsonb, client_state = $3::jsonb, skills = $4, preferred_areas = $5,
         full_name = COALESCE($6, full_name), updated_at = now()
     WHERE id = $1`,
    [id, JSON.stringify(data.resume), JSON.stringify(data.state), data.skills, data.areas, data.name],
  );
}

/** Cascades to credits, payments, applications and submissions. */
export async function deleteUser(db: Db, id: string) {
  // The daily AI allowance is keyed by text, not a foreign key, so it is removed by hand.
  await db.query("DELETE FROM ai_usage WHERE subject = $1", [`u:${id}`]);
  // Sign-in codes are keyed by mobile number, not by account, so the number would otherwise stay behind.
  await db.query(
    `DELETE FROM otp_codes WHERE phone IN (
       SELECT phone FROM users WHERE id = $1 AND phone IS NOT NULL
       UNION SELECT '+' || split_part(email, '@', 1) FROM users WHERE id = $1 AND email LIKE '%@phone.valky.invalid')`,
    [id],
  );
  await db.query("DELETE FROM users WHERE id = $1", [id]);
}

/** Spends one download credit. Returns the new balance, or null if there was nothing to spend. */
export async function useCredit(db: Db, id: string): Promise<number | null> {
  const row = first(
    await db.query(
      `UPDATE resume_credits
       SET balance = balance - 1, lifetime_used = lifetime_used + 1, updated_at = now()
       WHERE user_id = $1 AND balance > 0
       RETURNING balance`,
      [id],
    ),
  );
  return row ? Number(row.balance) : null;
}

export async function addCredit(db: Db, id: string) {
  await db.query("UPDATE resume_credits SET balance = balance + 1, updated_at = now() WHERE user_id = $1", [id]);
}

/* ---------- Payments ---------- */

export async function recordOrder(db: Db, userId: string, orderId: string, plan: Plan, amountPaise: number) {
  await db.query("INSERT INTO payments (user_id, order_id, plan, amount_paise) VALUES ($1, $2, $3, $4)", [
    userId,
    orderId,
    plan,
    amountPaise,
  ]);
}

/**
 * Marks an order paid and grants what it bought, in one statement so it can
 * never happen twice or half-happen. Returns:
 *  "granted"  first successful verification
 *  "already"  this order was settled before (safe to treat as success)
 *  "unknown"  no such order for this user
 */
export async function settlePayment(db: Db, userId: string, orderId: string, paymentId: string): Promise<"granted" | "already" | "unknown"> {
  const row = first(
    await db.query(
      `WITH paid AS (
         UPDATE payments SET status = 'paid', payment_id = $3, paid_at = now()
         WHERE order_id = $2 AND user_id = $1 AND status = 'created'
         RETURNING plan
       ), credit AS (
         UPDATE resume_credits SET balance = balance + 1, updated_at = now()
         WHERE user_id = $1 AND EXISTS (SELECT 1 FROM paid WHERE plan = 'single')
       ), pass AS (
         UPDATE users SET pass_active = true, updated_at = now()
         WHERE id = $1 AND EXISTS (SELECT 1 FROM paid WHERE plan = 'pass')
       )
       SELECT (SELECT count(*) FROM paid)::int AS granted,
              (SELECT count(*) FROM payments WHERE order_id = $2 AND user_id = $1)::int AS known`,
      [userId, orderId, paymentId],
    ),
  );
  if (row && Number(row.granted) > 0) return "granted";
  return row && Number(row.known) > 0 ? "already" : "unknown";
}

/* ---------- Crowdsourced submissions ---------- */

export type SubmissionInput = {
  kind: "student" | "recruiter";
  rawText: string | null;
  poster: Uint8Array | null;
  posterType: string | null;
  payload: unknown | null;
  officialEmail: string | null;
};

export async function createSubmission(db: Db, userId: string, s: SubmissionInput): Promise<string> {
  const row = first(
    await db.query(
      `INSERT INTO submissions (user_id, kind, raw_text, poster, poster_type, payload, official_email)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
       RETURNING id`,
      [userId, s.kind, s.rawText, s.poster, s.posterType, s.payload === null ? null : JSON.stringify(s.payload), s.officialEmail],
    ),
  );
  return String(row!.id);
}

export type PendingSubmission = {
  id: string;
  kind: "student" | "recruiter";
  rawText: string | null;
  hasPoster: boolean;
  payload: unknown | null;
  officialEmail: string | null;
  submittedBy: string;
  createdAt: string;
};

export async function listPendingSubmissions(db: Db): Promise<PendingSubmission[]> {
  const { rows } = await db.query(
    `SELECT s.id, s.kind, s.raw_text, (s.poster IS NOT NULL) AS has_poster, s.payload, s.official_email,
            u.email AS submitted_by, s.created_at
     FROM submissions s JOIN users u ON u.id = s.user_id
     WHERE s.status = 'pending'
     ORDER BY s.created_at
     LIMIT 100`,
    [],
  );
  return (rows as Row[]).map((r) => ({
    id: String(r.id),
    kind: r.kind as "student" | "recruiter",
    rawText: (r.raw_text as string | null) ?? null,
    hasPoster: Boolean(r.has_poster),
    payload: r.payload ?? null,
    officialEmail: (r.official_email as string | null) ?? null,
    submittedBy: String(r.submitted_by),
    createdAt: new Date(r.created_at as string).toISOString(),
  }));
}

/** Moves a pending submission to approved/rejected exactly once. Returns it, or null if it was not pending. */
export async function closeSubmission(db: Db, id: string, status: "approved" | "rejected") {
  const row = first(
    await db.query(
      `UPDATE submissions SET status = $2, reviewed_at = now()
       WHERE id = $1 AND status = 'pending'
       RETURNING user_id, kind, payload, official_email`,
      [id, status],
    ),
  );
  if (!row) return null;
  return {
    userId: String(row.user_id),
    kind: row.kind as "student" | "recruiter",
    payload: row.payload ?? null,
    officialEmail: (row.official_email as string | null) ?? null,
  };
}

export async function getPoster(db: Db, id: string): Promise<{ data: Uint8Array; type: string } | null> {
  const row = first(await db.query("SELECT poster, poster_type FROM submissions WHERE id = $1 AND poster IS NOT NULL", [id]));
  return row ? { data: row.poster as Uint8Array, type: String(row.poster_type) } : null;
}
