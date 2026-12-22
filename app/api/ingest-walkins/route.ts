import { createHash, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/server/db";
import { IngestBodySchema, ingestWalkins } from "@/lib/server/ingest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 512 * 1024;

const fail = (status: number, code: string, message: string) => Response.json({ code, message }, { status });

/** Constant-time comparison; hashing first means lengths never leak either. */
function sameSecret(a: string, b: string) {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/**
 * POST /api/ingest-walkins
 * Authorization: Bearer <INGEST_API_KEY>
 * Body: { "source": "telegram:hyd_walkins", "items": [ { company, role, date, area, startTime, ... } ] }
 */
export async function POST(request: Request) {
  const secret = process.env.INGEST_API_KEY;
  // Fail closed: with no key configured the endpoint accepts nothing.
  if (!secret || !process.env.DATABASE_URL) return fail(503, "not_configured", "Ingestion is not configured.");

  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token || !sameSecret(token, secret)) return fail(401, "unauthorized", "Missing or invalid API key.");

  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return fail(413, "too_large", "Body exceeds 512 KB.");

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return fail(400, "bad_request", "Body is not valid JSON.");
  }
  const body = IngestBodySchema.safeParse(json);
  if (!body.success) {
    return fail(400, "bad_request", 'Expected { "source": string, "items": [1 to 200 objects] }.');
  }

  try {
    const result = await ingestWalkins(db(), body.data.source, body.data.items);
    return Response.json(result);
  } catch (error) {
    console.error("Walk-in ingestion failed", error);
    return fail(500, "internal_error", "Could not save walk-ins.");
  }
}
