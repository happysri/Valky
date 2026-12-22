import { z } from "zod";
import { requireUser } from "@/lib/server/auth";
import { GeminiError, geminiConfigured, parseWalkinMessages } from "@/lib/server/gemini";
import { fail, readJson } from "@/lib/server/http";
import { IngestItemSchema } from "@/lib/server/ingest";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({ text: z.string().trim().min(20).max(40000) });

/** Admin only: turns pasted WhatsApp/Telegram messages into structured drives (not saved yet). */
export async function POST(request: Request) {
  const user = await requireUser(request, { write: true, admin: true });
  if (user instanceof Response) return user;
  if (!geminiConfigured()) return fail(503, "not_configured", "Set GEMINI_API_KEY to enable parsing.");

  const body = Body.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", "Paste between 20 and 40,000 characters of messages.");

  try {
    const items = await parseWalkinMessages(body.data.text);
    // Validate each item now so the admin sees problems before publishing.
    return Response.json({
      items: items.slice(0, 200).map((item) => {
        const checked = IngestItemSchema.safeParse(item);
        const issue = checked.success ? null : checked.error.issues[0];
        return { item, error: issue ? `${issue.path.join(".") || "item"}: ${issue.message}` : null };
      }),
    });
  } catch (error) {
    console.error("Gemini parse failed", error);
    // Admin-only route: say what Gemini objected to (bad key, unknown model, quota).
    if (error instanceof GeminiError) return fail(502, "upstream_error", error.message);
    return fail(502, "upstream_error", "The parser could not read these messages. Try again or paste fewer at once.");
  }
}
