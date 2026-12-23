import { z } from "zod";
import { asksForFee, basicExtract, type Extracted } from "@/lib/extract";
import { extractWalkin, geminiConfigured } from "@/lib/server/gemini";
import { fail, rateLimited, readJson, sameOrigin } from "@/lib/server/http";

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

/**
 * POST { text?, image? } -> { item, fee, isWalkin, source }
 * Reads one pasted walk-in post or poster. Nothing is saved here: the user confirms the
 * details first, and saving is a separate, signed-in call.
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
  if (geminiConfigured()) {
    try {
      const raw = await extractWalkin(text, image ? { mimeType: image.type, data: image.data } : undefined);
      return Response.json({
        item: cleanItem(raw),
        fee: feeInText || raw.asksForPayment === true,
        isWalkin: raw.isWalkin !== false,
        source: "gemini",
      });
    } catch (error) {
      console.error("Analyze: Gemini failed", error);
      // Fall through to the built-in reader when there is text to read.
    }
  }
  if (text.length < 20) {
    return fail(503, "not_configured", "Reading a poster needs the AI parser, which is not available right now. Paste the text of the post instead.");
  }
  return Response.json({ item: basicExtract(text, indiaToday()), fee: feeInText, isWalkin: true, source: "basic" });
}
