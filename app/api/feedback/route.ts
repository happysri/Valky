import { z } from "zod";
import { listedDrives } from "@/lib/server/feed";
import { DRIVE_KEY_RE, REALITY_KEYS, ROUND_KEYS, checkChips, checkQuestion } from "@/lib/feedback";
import { MAX_DAYS, dayNumberAt, runsOn } from "@/lib/multiday";
import { requireUser } from "@/lib/server/auth";
import { backendConfigured, db } from "@/lib/server/db";
import { getInsights, submitFeedback } from "@/lib/server/feedback";
import { fail, rateLimited, readJson } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  drive: z.string().regex(DRIVE_KEY_RE),
  reality: z.array(z.enum(REALITY_KEYS)).max(REALITY_KEYS.length),
  rounds: z.array(z.enum(ROUND_KEYS)).max(ROUND_KEYS.length),
  question: z.string().max(400).nullable().optional(),
});

const indiaTime = () => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());

/**
 * GET /api/feedback?drive=<id>[&before=<day>] : anonymous totals and the latest questions
 * for one drive. `before=2` keeps only Day 1 of a multi-day drive, `before=3` Days 1 and 2.
 */
export async function GET(request: Request) {
  if (!backendConfigured()) return fail(503, "not_configured", "Shared feedback is not connected.");
  const drive = new URL(request.url).searchParams.get("drive") ?? "";
  if (!DRIVE_KEY_RE.test(drive)) return fail(400, "bad_request", "Unknown drive.");
  const beforeRaw = new URL(request.url).searchParams.get("before");
  const before = beforeRaw === null ? null : Number(beforeRaw);
  if (before !== null && !(Number.isInteger(before) && before >= 2 && before <= MAX_DAYS)) return fail(400, "bad_request", "Unknown day.");
  if (rateLimited(request, "feedback-read", 600)) return fail(429, "rate_limited", "Too many requests.");
  try {
    return Response.json(await getInsights(db(), drive, before), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Feedback read failed", error);
    return fail(500, "internal_error", "Could not load feedback.");
  }
}

/** POST /api/feedback : one submission per user per drive; the first one earns +1 credit. */
export async function POST(request: Request) {
  const user = await requireUser(request, { write: true });
  if (user instanceof Response) return user;
  // Per user, not per address: a whole campus can share one IP.
  if (rateLimited(request, `feedback-write:${user.id}`, 20)) return fail(429, "rate_limited", "Too many submissions. Please try again later.");

  const body = Body.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", "The feedback is malformed.");
  const reality = [...new Set(body.data.reality)];
  const rounds = [...new Set(body.data.rounds)];
  const chips = checkChips(reality, rounds);
  if (!chips.ok) return fail(400, "bad_request", chips.reason);
  // Same filter as the form, enforced here because the form can be bypassed.
  const question = checkQuestion(body.data.question);
  if (!question.ok) return fail(400, "bad_question", question.reason);

  // Feedback is only for a drive that is happening today and has already opened.
  // The day of a multi-day drive comes from the server's calendar, never from the app.
  const walkin = (await listedDrives()).find((w) => w.id === body.data.drive);
  if (!walkin) return fail(404, "unknown_drive", "This drive is not listed.");
  if (!runsOn(walkin, 0) || indiaTime() < walkin.start) {
    return fail(409, "not_started", "You can share your experience once the drive has started.");
  }

  try {
    const result = await submitFeedback(db(), user.id, walkin.id, { reality, rounds, question: question.value }, dayNumberAt(walkin, 0));
    if (result.status === "duplicate") return fail(409, "already_submitted", "You have already shared feedback for this drive.");
    return Response.json({ ok: true, rewarded: result.rewarded, credits: result.credits });
  } catch (error) {
    console.error("Feedback submit failed", error);
    return fail(500, "internal_error", "Could not save your feedback.");
  }
}
