import { db } from "@/lib/server/db";
import { loadFeed } from "@/lib/server/feed";
import { fail, rateLimited } from "@/lib/server/http";
import { heldKeys } from "@/lib/server/reports";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/walkins : the public feed. Only drives the admin has approved, and never one
 * that mentions a fee. Pending, rejected and quarantined drives are not in this response.
 * `held` lists every listing kept back after student reports (built-in ones included), so
 * the apps drop those too until the admin has reviewed them.
 */
export async function GET(request: Request) {
  if (!process.env.DATABASE_URL) return fail(503, "not_configured", "Live listings are not connected.");
  if (rateLimited(request, "feed", 3000)) return fail(429, "rate_limited", "Too many requests.");
  try {
    const [drives, held] = await Promise.all([loadFeed(db()), heldKeys(db())]);
    return Response.json({ drives: drives.filter((d) => !held.includes(d.id)), held }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Feed read failed", error);
    return fail(500, "internal_error", "Could not load walk-ins.");
  }
}
