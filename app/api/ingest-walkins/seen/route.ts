import { z } from "zod";
import { db } from "@/lib/server/db";
import { fail, readJson } from "@/lib/server/http";
import { ingestKeyError } from "@/lib/server/ingestkey";
import { knownHashes, markSeen } from "@/lib/server/parsecache";
import { parseHash } from "@/lib/server/parsehash";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  /** Raw posts; the server normalises and hashes them, so the scraper cannot drift from the app. */
  texts: z.array(z.string().max(6000)).min(1).max(500),
  /** true: record these posts as read (call after the AI pass succeeded). */
  mark: z.boolean().default(false),
});

/**
 * POST /api/ingest-walkins/seen
 * Authorization: Bearer <INGEST_API_KEY>
 * Body: { "texts": [post, ...], "mark"?: boolean }  ->  { "known": [true|false per post] }
 *
 * The scraper asks this before calling the AI and skips every post Valky has already read.
 */
export async function POST(request: Request) {
  const denied = ingestKeyError(request);
  if (denied) return denied;
  const body = Body.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", 'Expected { "texts": [1 to 500 posts], "mark"?: boolean }.');

  try {
    const hashes = body.data.texts.map((t) => parseHash(t));
    const known = new Set(await knownHashes(db(), hashes));
    if (body.data.mark) await markSeen(db(), [...new Set(hashes)]);
    return Response.json({ known: hashes.map((h) => known.has(h)) });
  } catch (error) {
    console.error("Seen check failed", error);
    return fail(500, "internal_error", "Could not check the posts.");
  }
}
