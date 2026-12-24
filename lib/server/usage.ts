import { createHmac } from "node:crypto";
import { sessionUserId } from "./auth";
import { db } from "./db";
import { indiaDay } from "./parsehash";

/** AI calls each person may make per India calendar day. Reused cached results are free and not counted. */
export const DAILY_LIMITS = { parse: 5, review: 3 } as const;
export type UsageKind = keyof typeof DAILY_LIMITS;
export type Quota = { ok: boolean; used: number; max: number };

/**
 * Who the allowance belongs to: the account when signed in, otherwise the network address.
 * The address is passed through a keyed hash, so the table never holds it.
 */
export function subjectOf(request: Request) {
  const id = sessionUserId(request);
  if (id) return `u:${id}`;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const key = process.env.SESSION_SECRET || "valky-local";
  return `a:${createHmac("sha256", key).update(ip).digest("hex").slice(0, 32)}`;
}

// Used only when no database is connected (demo mode). Per server instance.
const memory = new Map<string, number>();

/** Takes one use if any are left today. One statement, so two requests at once cannot both take the last one. */
export async function takeQuota(subject: string, kind: UsageKind): Promise<Quota> {
  const max = DAILY_LIMITS[kind];
  const day = indiaDay();
  if (!process.env.DATABASE_URL) {
    const key = `${subject}|${kind}|${day}`;
    const used = memory.get(key) ?? 0;
    if (used >= max) return { ok: false, used, max };
    if (memory.size > 5000) memory.clear();
    memory.set(key, used + 1);
    return { ok: true, used: used + 1, max };
  }
  const { rows } = await db().query(
    `INSERT INTO ai_usage (subject, kind, day, used) VALUES ($1, $2, $3, 1)
     ON CONFLICT (subject, kind, day) DO UPDATE SET used = ai_usage.used + 1 WHERE ai_usage.used < $4
     RETURNING used`,
    [subject, kind, day, max],
  );
  const row = rows[0] as { used: number } | undefined;
  return row ? { ok: true, used: Number(row.used), max } : { ok: false, used: max, max };
}

/** Gives a use back when the AI call it paid for failed. */
export async function refundQuota(subject: string, kind: UsageKind) {
  const day = indiaDay();
  if (!process.env.DATABASE_URL) {
    const key = `${subject}|${kind}|${day}`;
    memory.set(key, Math.max(0, (memory.get(key) ?? 1) - 1));
    return;
  }
  await db()
    .query(`UPDATE ai_usage SET used = used - 1 WHERE subject = $1 AND kind = $2 AND day = $3 AND used > 0`, [subject, kind, day])
    .catch((error) => console.error("Could not refund AI allowance", error));
}
