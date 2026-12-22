import { z } from "zod";
import { addCredit, closeSubmission, listPendingSubmissions } from "@/lib/server/accounts";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { fail, readJson } from "@/lib/server/http";
import { ingestWalkins } from "@/lib/server/ingest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin only: the review queue. */
export async function GET(request: Request) {
  const user = await requireUser(request, { admin: true });
  if (user instanceof Response) return user;
  try {
    return Response.json({ submissions: await listPendingSubmissions(db()) });
  } catch (error) {
    console.error("Listing submissions failed", error);
    return fail(500, "internal_error", "Could not load submissions.");
  }
}

const Body = z.object({ id: z.string().uuid(), action: z.enum(["approve", "reject"]) });

/**
 * Admin only: approve or reject a submission.
 *  student approved   -> the submitter earns +1 resume credit
 *  recruiter approved -> the drive is published as a verified, direct walk-in
 */
export async function POST(request: Request) {
  const user = await requireUser(request, { write: true, admin: true });
  if (user instanceof Response) return user;

  const body = Body.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", "Unknown submission or action.");
  const { id, action } = body.data;

  try {
    const closed = await closeSubmission(db(), id, action === "approve" ? "approved" : "rejected");
    if (!closed) return fail(409, "already_reviewed", "This submission was already reviewed.");
    if (action === "reject") return Response.json({ ok: true });

    if (closed.kind === "student") {
      await addCredit(db(), closed.userId);
      return Response.json({ ok: true, creditAwarded: true });
    }
    const domain = closed.officialEmail?.split("@")[1] ?? "unknown";
    const result = await ingestWalkins(db(), `recruiter:${domain}`, [closed.payload], { verifiedAs: "direct" });
    return Response.json({ ok: true, published: result.inserted, duplicate: result.duplicates > 0 });
  } catch (error) {
    console.error("Reviewing submission failed", error);
    return fail(500, "internal_error", "Could not complete the review.");
  }
}
