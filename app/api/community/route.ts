import { z } from "zod";
import { asksForFee } from "@/lib/extract";
import { requireUser } from "@/lib/server/auth";
import { addCommunityDrive } from "@/lib/server/community";
import { db } from "@/lib/server/db";
import { fail, rateLimited, readJson } from "@/lib/server/http";
import { IngestItemSchema, endDateError } from "@/lib/server/ingest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ item: z.unknown(), text: z.string().max(6000).optional() });

/** How far ahead a community drive may be dated. */
const MAX_DAYS_AHEAD = 30;
const indiaDay = (offset = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + offset * 86400000));

/**
 * POST { item, text? } : a signed-in user adds a drive they found elsewhere.
 * Saved as 'pending' and tagged "community": it is listed for other students only after the
 * admin approves it, and the +1 credit is paid then (capped per day).
 * Duplicates, fee posts and past or far-future dates are refused or earn nothing.
 */
export async function POST(request: Request) {
  const user = await requireUser(request, { write: true });
  if (user instanceof Response) return user;
  if (rateLimited(request, `community:${user.id}`, 20)) return fail(429, "rate_limited", "Too many submissions. Please try again later.");

  const body = Body.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", "The drive is malformed.");
  const parsed = IngestItemSchema.safeParse(body.data.item);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(400, "bad_request", `Check the details: ${issue.path.join(".") || "drive"} ${issue.message}.`);
  }
  // Only the fields a pasted post can state; coordinates and links are never taken from the client.
  const item = { ...parsed.data, lat: undefined, lng: undefined, sourceUrl: undefined, eligibility: undefined, salary: undefined };
  const text = body.data.text?.trim() || null;

  if (item.endTime && item.endTime <= item.startTime) return fail(400, "bad_request", "The end time must be after the start time.");
  if (endDateError(item)) return fail(400, "bad_request", "A drive can run for at most 3 days in a row.");
  // A multi-day drive that has started is still worth adding while a day remains.
  if ((item.endDate ?? item.date) < indiaDay() || item.date > indiaDay(MAX_DAYS_AHEAD)) {
    return fail(422, "bad_date", `Only drives dated today or within the next ${MAX_DAYS_AHEAD} days can be added.`);
  }
  // Checked here as well as in the app: the app's check can be bypassed.
  if (asksForFee([text ?? "", item.company, item.role, item.landmark ?? "", item.venue ?? ""].join("\n"))) {
    return fail(422, "fee_post", "This post mentions a fee, deposit or training charge, so it cannot be added. Genuine walk-ins never charge candidates.");
  }

  try {
    const result = await addCommunityDrive(db(), user.id, item, text);
    if (result.status === "capped") return fail(429, "daily_cap", "You have reached today's limit for adding drives.");
    if (result.status === "duplicate") return Response.json({ ok: true, status: "duplicate", rewarded: false, credits: null });
    return Response.json({ ok: true, status: "pending", rewarded: false, credits: null });
  } catch (error) {
    console.error("Community add failed", error);
    return fail(500, "internal_error", "Could not save this drive.");
  }
}
