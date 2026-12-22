import { createSubmission } from "@/lib/server/accounts";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { fail, rateLimited } from "@/lib/server/http";
import { IngestItemSchema } from "@/lib/server/ingest";

export const runtime = "nodejs";

const MAX_POSTER_BYTES = 2 * 1024 * 1024;
const POSTER_TYPES = ["image/jpeg", "image/png", "image/webp"];
const EMAIL = /^[^\s@]+@([^\s@]+\.[^\s@]+)$/;
/** Personal mailboxes cannot stand in for a company's official address. */
const FREE_MAIL = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.in", "yahoo.co.in", "outlook.com", "hotmail.com", "live.com",
  "rediffmail.com", "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com", "zoho.com", "mail.com", "gmx.com",
]);

/**
 * Crowdsourced walk-in submission (multipart form).
 *  kind=student   -> rawText and/or poster image. +1 resume credit once an admin approves it.
 *  kind=recruiter -> payload (JSON drive details) + officialEmail on a company domain.
 */
export async function POST(request: Request) {
  const user = await requireUser(request, { write: true });
  if (user instanceof Response) return user;
  if (rateLimited(request, "submit", 10)) return fail(429, "rate_limited", "Too many submissions. Please try again later.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "bad_request", "Send the submission as a form.");
  }
  const kind = form.get("kind");

  try {
    if (kind === "student") {
      const rawText = String(form.get("rawText") ?? "").trim().slice(0, 6000) || null;
      const file = form.get("poster");
      let poster: Uint8Array | null = null;
      let posterType: string | null = null;
      if (file instanceof File && file.size > 0) {
        if (!POSTER_TYPES.includes(file.type)) return fail(400, "bad_poster", "Upload the poster as a JPG, PNG or WebP image.");
        if (file.size > MAX_POSTER_BYTES) return fail(413, "too_large", "The poster must be under 2 MB.");
        poster = new Uint8Array(await file.arrayBuffer());
        posterType = file.type;
      }
      if (!rawText && !poster) return fail(400, "bad_request", "Paste the walk-in message or attach the poster.");
      const id = await createSubmission(db(), user.id, { kind, rawText, poster, posterType, payload: null, officialEmail: null });
      return Response.json({ id, status: "pending" });
    }

    if (kind === "recruiter") {
      const officialEmail = String(form.get("officialEmail") ?? "").trim().toLowerCase();
      const domain = EMAIL.exec(officialEmail)?.[1];
      if (!domain) return fail(400, "bad_email", "Enter your official company email.");
      if (FREE_MAIL.has(domain)) return fail(400, "bad_email", "Use your company email address, not a personal mailbox.");

      let payload: unknown;
      try {
        payload = JSON.parse(String(form.get("payload") ?? ""));
      } catch {
        return fail(400, "bad_request", "The drive details are malformed.");
      }
      const item = IngestItemSchema.safeParse(payload);
      if (!item.success) {
        const issue = item.error.issues[0];
        return fail(400, "bad_request", `Check the drive details (${issue.path.join(".") || "form"}: ${issue.message}).`);
      }
      const id = await createSubmission(db(), user.id, {
        kind,
        rawText: null,
        poster: null,
        posterType: null,
        payload: item.data,
        officialEmail,
      });
      return Response.json({ id, status: "pending" });
    }

    return fail(400, "bad_request", "Unknown submission type.");
  } catch (error) {
    console.error("Submission failed", error);
    return fail(500, "internal_error", "Could not save your submission.");
  }
}
