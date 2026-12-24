import { db } from "@/lib/server/db";
import { loadFeed } from "@/lib/server/feed";
import { fail, rateLimited } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/walkins : the public feed. Only drives the admin has approved, and never one
 * that mentions a fee. Pending, rejected and quarantined drives are not in this response.
 */
export async function GET(request: Request) {
  if (!process.env.DATABASE_URL) return fail(503, "not_configured", "Live listings are not connected.");
  if (rateLimited(request, "feed", 3000)) return fail(429, "rate_limited", "Too many requests.");
  try {
    return Response.json({ drives: await loadFeed(db()) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Feed read failed", error);
    return fail(500, "internal_error", "Could not load walk-ins.");
  }
}
