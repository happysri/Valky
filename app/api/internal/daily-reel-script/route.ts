import { createHash, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/server/db";
import { rateLimited } from "@/lib/server/http";
import { ReelChainError, ReelRequestSchema, buildDailyReel, readHistory } from "@/lib/server/reel";
import { fallbackReel } from "@/lib/server/reelFallback";
import { REEL_MODEL, geminiGenerate } from "@/lib/server/reelGemini";
import { gatherStats, istDay } from "@/lib/server/reelStats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Three model calls in a row; hosts that honour this give the route room to finish. */
export const maxDuration = 120;

const MAX_BODY_BYTES = 256 * 1024;

// Internal endpoint: never cached, never indexed.
const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
const fail = (status: number, code: string, message: string) => Response.json({ code, message }, { status, headers: HEADERS });

/** Constant-time comparison; hashing first means lengths never leak either. */
function sameSecret(a: string, b: string) {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/**
 * POST /api/internal/daily-reel-script
 * x-api-key: <INGEST_API_KEY>
 * Body: { "brandVoice": "<text of marketing-bot/brand_voice.md>", "history": [ ...last entries of history.json ],
 *         "city"?: "Hyderabad", "angle"?: "route_saver", "allowSample"?: false }
 *
 * Called once a day by marketing-bot (never by the app's own pages). Returns the script the
 * Remotion studio renders: angle, hook, cast, 4-act Tenglish dialogue, the Valky screen,
 * cards, captions, YouTube title/tags and Instagram caption/hashtags.
 */
export async function POST(request: Request) {
  const secret = process.env.INGEST_API_KEY;
  // Fail closed: with no key configured the endpoint answers nobody.
  if (!secret) return fail(503, "not_configured", "The reel script endpoint is not configured.");
  if (rateLimited(request, "reel-script", 60)) return fail(429, "rate_limited", "Too many requests. Try again later.");

  const key = request.headers.get("x-api-key") ?? "";
  if (!key || !sameSecret(key, secret)) return fail(401, "unauthorized", "Missing or invalid API key.");
  // Checked only after the key, so a stranger cannot learn how the server is set up.
  if (!process.env.GEMINI_API_KEY) return fail(503, "not_configured", "GEMINI_API_KEY is not set on the server.");

  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return fail(413, "too_large", "Body exceeds 256 KB.");
  let json: unknown;
  try {
    json = raw.trim() ? JSON.parse(raw) : {};
  } catch {
    return fail(400, "bad_request", "Body is not valid JSON.");
  }
  const body = ReelRequestSchema.safeParse(json);
  if (!body.success) return fail(400, "bad_request", 'Expected { "brandVoice": string, "history": array }.');

  const now = new Date();
  const postDate = istDay(now);
  const history = readHistory(body.data.history);

  try {
    const { stats, warnings } = await gatherStats({
      db: process.env.DATABASE_URL ? db() : null,
      now,
      city: body.data.city,
      allowSample: body.data.allowSample,
    });
    try {
      const script = await buildDailyReel({
        stats,
        brandVoice: body.data.brandVoice,
        history,
        postDate,
        generate: geminiGenerate,
        model: REEL_MODEL,
        forceAngle: body.data.angle,
        warnings,
      });
      return Response.json(script, { headers: HEADERS });
    } catch (error) {
      // The model failed or broke the rules twice: the reel still goes out, from the built-in script.
      const reason = error instanceof ReelChainError ? `${error.step}: ${error.reason}` : "unexpected error in the script chain";
      if (!(error instanceof ReelChainError)) console.error("Reel script chain failed", error);
      const script = fallbackReel({ stats, history, postDate, forceAngle: body.data.angle, warnings: [...warnings, `Built-in script used (${reason}).`] });
      return Response.json(script, { headers: HEADERS });
    }
  } catch (error) {
    console.error("Reel script failed", error);
    return fail(500, "internal_error", "Could not build the reel script.");
  }
}
