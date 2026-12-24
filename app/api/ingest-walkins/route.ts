import { db } from "@/lib/server/db";
import { IngestBodySchema, ingestWalkins } from "@/lib/server/ingest";
import { ingestKeyError } from "@/lib/server/ingestkey";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Room for 200 drives with the post each one came from.
const MAX_BODY_BYTES = 2 * 1024 * 1024;

const fail = (status: number, code: string, message: string) => Response.json({ code, message }, { status });

/**
 * POST /api/ingest-walkins
 * Authorization: Bearer <INGEST_API_KEY>
 * Body: { "source": "telegram:hyd_walkins", "items": [ { company, role, date, area, startTime, sourceText?, ... } ] }
 *
 * Nothing sent here is published. Each drive is saved as 'pending' for the admin queue, or
 * 'quarantined' when it mentions a fee, deposit or training charge.
 */
export async function POST(request: Request) {
  const denied = ingestKeyError(request);
  if (denied) return denied;

  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return fail(413, "too_large", "Body exceeds 2 MB.");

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
