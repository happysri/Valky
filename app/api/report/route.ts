import { z } from "zod";
import { DRIVE_KEY_RE } from "@/lib/feedback";
import { REPORT_KEYS } from "@/lib/reports";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { listedDrives } from "@/lib/server/feed";
import { fail, rateLimited, readJson } from "@/lib/server/http";
import { submitReport } from "@/lib/server/reports";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ drive: z.string().regex(DRIVE_KEY_RE), reason: z.enum(REPORT_KEYS) });

/**
 * POST /api/report : a signed-in user reports a problem with a listing, choosing one fixed
 * reason. One report per user per drive (sending again changes the reason). Nothing is
 * shown to other students about who reported or why; enough reports hold the listing back
 * until the admin has reviewed it.
 */
export async function POST(request: Request) {
  const user = await requireUser(request, { write: true });
  if (user instanceof Response) return user;
  // Per user, not per address: a whole hostel can share one IP.
  if (rateLimited(request, `report:${user.id}`, 10)) return fail(429, "rate_limited", "Too many reports. Please try again later.");
  const body = Body.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", "Choose one of the listed reasons.");
  if (!(await listedDrives()).some((w) => w.id === body.data.drive)) return fail(404, "unknown_drive", "This drive is not listed.");
  try {
    await submitReport(db(), user.id, body.data.drive, body.data.reason);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Report failed", error);
    return fail(500, "internal_error", "Could not save the report.");
  }
}
