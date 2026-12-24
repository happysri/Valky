import { z } from "zod";
import { asksForFee, basicExtract, type Extracted } from "@/lib/extract";
import { extractWalkin, geminiConfigured } from "@/lib/server/gemini";
import { db } from "@/lib/server/db";
import { fail, rateLimited, readJson, sameOrigin } from "@/lib/server/http";
import { cachedParse, storeParse } from "@/lib/server/parsecache";
import { parseHash } from "@/lib/server/parsehash";
import { DAILY_LIMITS, refundQuota, subjectOf, takeQuota } from "@/lib/server/usage";

export const runtime = "nodejs";
export const maxDuration = 60;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** About 3 MB of image once base64-encoded. */
const MAX_IMAGE_CHARS = 4_200_000;

const Body = z.object({
  text: z.string().max(6000).optional(),
  image: z.object({ type: z.enum(IMAGE_TYPES), data: z.string().min(100).max(MAX_IMAGE_CHARS).regex(/^[A-Za-z0-9+/]+=*$/) }).optional(),
});

const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.replace(/\s+/g, " ").trim().slice(0, max) : undefined);
const hhmm = (v: unknown) => (typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : undefined);
const ROLE_TYPES = ["it", "nonit", "voice", "finance", "core"] as const;

/** Keeps only well-formed fields from whatever the model returned. */
function cleanItem(raw: Record<string, unknown>): Extracted {
  const date = typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : undefined;
  // The model gives the last day; the form works in "how many days" (1 to 3).
  let days: number | undefined;
  if (date && typeof raw.endDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.endDate)) {
    const span = Math.round((Date.parse(`${raw.endDate}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86400000) + 1;
    if (span === 2 || span === 3) days = span;
  }
  const skills = Array.isArray(raw.skills) ? raw.skills.map((s) => str(s, 60)).filter((s): s is string => Boolean(s)).slice(0, 12) : [];
  return {
    company: str(raw.company, 120),
    role: str(raw.role, 160),
    date,
    days,
    startTime: hhmm(raw.startTime),
    endTime: hhmm(raw.endTime),
    area: str(raw.area, 80),
    landmark: str(raw.landmark, 200),
    venue: str(raw.venue, 300),
    skills,
    roleType: ROLE_TYPES.find((r) => r === raw.roleType),
  };
}

const indiaToday = () => new Date(`${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())}T00:00:00`);

type Parsed = { item: Extracted; fee: boolean; isWalkin: boolean };

/**
 * POST { text?, image? } -> { item, fee, isWalkin, source, cached, limit }
 * Reads one pasted walk-in post or poster. Nothing is saved here: the user confirms the
 * details first, and saving is a separate, signed-in call.
 *
 * Cost control, in order:
 *  1. The post is normalised and hashed. A hash Valky has read before is answered from the
 *     database with no AI call, and does not count against the daily allowance.
 *  2. Each person gets DAILY_LIMITS.parse AI reads a day. Past that, pasted text is read by
 *     the built-in reader (no AI); a poster cannot be read until tomorrow.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "forbidden", "Cross-site request blocked.");
  if (rateLimited(request, "analyze", 30)) return fail(429, "rate_limited", "Too many posts analysed. Please try again later.");

  const body = Body.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", "Paste up to 6,000 characters, or upload a JPG, PNG or WebP poster under 3 MB.");
  const text = (body.data.text ?? "").trim();
  const image = body.data.image;
  if (text.length < 20 && !image) return fail(400, "bad_request", "Paste the walk-in post (at least a line or two) or upload its poster.");

  const feeInText = asksForFee(text);
  const max = DAILY_LIMITS.parse;
  let limit: { used: number; max: number; reached: boolean } | null = null;

  if (geminiConfigured()) {
    const hash = parseHash(text, image?.data);
    const store = process.env.DATABASE_URL ? db() : null;
    if (store) {
      try {
        const hit = await cachedParse<Parsed>(store, hash);
        if (hit) return Response.json({ item: hit.item, fee: feeInText || hit.fee === true, isWalkin: hit.isWalkin !== false, source: "gemini", cached: true, limit: null });
      } catch (error) {
        console.error("Analyze: cache read failed", error);
      }
    }

    const subject = subjectOf(request);
    const quota = await takeQuota(subject, "parse").catch((error) => {
      console.error("Analyze: allowance check failed", error);
      // Fail closed: without a working counter, do not spend on the AI.
      return { ok: false, used: max, max };
    });
    limit = { used: quota.used, max, reached: !quota.ok };
    if (quota.ok) {
      try {
        const raw = await extractWalkin(text, image ? { mimeType: image.type, data: image.data } : undefined);
        const parsed: Parsed = { item: cleanItem(raw), fee: feeInText || raw.asksForPayment === true, isWalkin: raw.isWalkin !== false };
        if (store) await storeParse(store, hash, parsed).catch((error) => console.error("Analyze: cache write failed", error));
        return Response.json({ ...parsed, source: "gemini", cached: false, limit });
      } catch (error) {
        console.error("Analyze: Gemini failed", error);
        // The read did not happen, so it is not charged. Fall through to the built-in reader.
        await refundQuota(subject, "parse");
        limit = { used: Math.max(0, quota.used - 1), max, reached: false };
      }
    } else if (text.length < 20) {
      return fail(429, "daily_limit", `You have used today's ${max} AI reads. A poster needs the AI reader, so paste the text of the post instead, or try again tomorrow.`);
    }
  }
  if (text.length < 20) {
    return fail(503, "not_configured", "Reading a poster needs the AI parser, which is not available right now. Paste the text of the post instead.");
  }
  return Response.json({ item: basicExtract(text, indiaToday()), fee: feeInText, isWalkin: true, source: "basic", cached: false, limit });
}
