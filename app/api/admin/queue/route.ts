import { z } from "zod";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { forgetListedDrives } from "@/lib/server/feed";
import { fail, readJson } from "@/lib/server/http";
import { VERIFY_KEYS } from "@/lib/verify";
import { QUEUE_STATUSES, approveDrive, clearFeeFlag, listQueue, rejectDrive, setGateCutoff } from "@/lib/server/queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const Body = z.object({
  id: z.string().uuid(),
  action: z.enum(["approve", "reject", "cutoff", "clear_fee"]),
  /** For approve and cutoff. null on cutoff clears it. */
  gateCutoff: time.nullable().optional(),
  /** For approve: how the drive was checked. Required, so nothing is marked Verified without a stated means. */
  method: z.enum(VERIFY_KEYS).optional(),
});

/** Admin only: the moderation queue for one state, with a count per state. */
export async function GET(request: Request) {
  const user = await requireUser(request, { admin: true });
  if (user instanceof Response) return user;
  const status = QUEUE_STATUSES.find((s) => s === new URL(request.url).searchParams.get("status")) ?? "pending";
  try {
    return Response.json(await listQueue(db(), status), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Queue read failed", error);
    return fail(500, "internal_error", "Could not load the queue.");
  }
}

/**
 * Admin only: one decision on one drive.
 *  approve    list it publicly, stamped verified now (also re-verifies an approved drive)
 *  reject     remove it from the feed and flag it as a scam
 *  cutoff     change the gate cutoff time
 *  clear_fee  the post does not ask for money after all: quarantine -> pending
 */
export async function POST(request: Request) {
  const user = await requireUser(request, { write: true, admin: true });
  if (user instanceof Response) return user;
  const body = Body.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", "Unknown drive or action.");
  const { id, action, gateCutoff, method } = body.data;
  if (action === "approve" && !method) return fail(400, "method_required", "Choose how you verified this drive before approving it.");

  try {
    forgetListedDrives();
    if (action === "approve") {
      const result = await approveDrive(db(), id, gateCutoff ?? null, method!);
      if (result.ok) return Response.json({ ok: true, credited: result.credited });
      return result.reason === "fee"
        ? fail(409, "fee_flagged", "This drive mentions a fee. Clear the fee flag first if the post does not ask candidates for money.")
        : fail(409, "not_reviewable", "This drive was already rejected or no longer exists.");
    }
    const done =
      action === "reject" ? await rejectDrive(db(), id, true)
      : action === "cutoff" ? await setGateCutoff(db(), id, gateCutoff ?? null)
      : await clearFeeFlag(db(), id);
    if (!done) return fail(409, "not_reviewable", "Nothing changed: the drive is not in a state that allows this.");
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Queue action failed", error);
    return fail(500, "internal_error", "Could not save the decision.");
  }
}
