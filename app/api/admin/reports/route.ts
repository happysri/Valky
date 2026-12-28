import { z } from "zod";
import { DRIVE_KEY_RE } from "@/lib/feedback";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { forgetListedDrives, listedDrives } from "@/lib/server/feed";
import { fail, readJson } from "@/lib/server/http";
import { rejectDrive } from "@/lib/server/queue";
import { listReported, reviewReports } from "@/lib/server/reports";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ drive: z.string().regex(DRIVE_KEY_RE), action: z.enum(["dismiss", "remove"]) });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Admin only: listings students reported, with a count per reason. Never who reported. */
export async function GET(request: Request) {
  const user = await requireUser(request, { admin: true });
  if (user instanceof Response) return user;
  try {
    const [reported, drives] = await Promise.all([listReported(db()), listedDrives()]);
    const byId = new Map(drives.map((w) => [w.id, w]));
    return Response.json(
      { reported: reported.map((r) => ({ ...r, company: byId.get(r.key)?.company ?? null, role: byId.get(r.key)?.role ?? null, area: byId.get(r.key)?.area ?? null })) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Reports read failed", error);
    return fail(500, "internal_error", "Could not load reports.");
  }
}

/**
 * Admin only: one decision on a reported listing.
 *  dismiss  the reports were wrong; the listing is shown again and earlier reports stop counting
 *  remove   the listing stays out of the feed (a database listing is also rejected)
 */
export async function POST(request: Request) {
  const user = await requireUser(request, { write: true, admin: true });
  if (user instanceof Response) return user;
  const body = Body.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", "Unknown drive or action.");
  try {
    await reviewReports(db(), body.data.drive, body.data.action === "dismiss" ? "dismissed" : "removed");
    if (body.data.action === "remove" && UUID.test(body.data.drive)) await rejectDrive(db(), body.data.drive, false);
    forgetListedDrives();
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Report review failed", error);
    return fail(500, "internal_error", "Could not save the decision.");
  }
}
