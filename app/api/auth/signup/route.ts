import { z } from "zod";
import { createUser } from "@/lib/server/accounts";
import { hashPassword, sessionCookie } from "@/lib/server/auth";
import { backendConfigured, db } from "@/lib/server/db";
import { fail, rateLimited, readJson, sameOrigin } from "@/lib/server/http";
import { linkReferral } from "@/lib/server/referrals";
import { parseIdentity } from "@/lib/identity";
import { isRefCode } from "@/lib/referral";

export const runtime = "nodejs";

const Body = z.object({
  // An email address or an Indian mobile number.
  email: z.string().trim().max(200).refine((v) => parseIdentity(v) !== null),
  password: z.string().min(8).max(200),
  name: z.string().trim().max(120).optional(),
  // DPDP Act 2023: an account cannot be created without explicit consent.
  consent: z.literal(true),
  // Referral code from an invite link. Anything that is not a well-formed code is ignored.
  ref: z.string().max(32).optional(),
});

export async function POST(request: Request) {
  if (!backendConfigured()) return fail(503, "not_configured", "Accounts are not connected on this server yet.");
  if (!sameOrigin(request)) return fail(403, "forbidden", "Cross-site request blocked.");
  if (rateLimited(request, "signup", 10)) return fail(429, "rate_limited", "Too many attempts. Please try again later.");

  const body = Body.safeParse(await readJson(request));
  if (!body.success) {
    const field = body.error.issues[0]?.path[0];
    return fail(
      400,
      "bad_request",
      field === "consent"
        ? "Please accept the privacy consent to create an account."
        : field === "password"
          ? "Use a password of at least 8 characters."
          : "Enter a valid 10-digit mobile number or email address.",
    );
  }

  try {
    const { password, name, ref } = body.data;
    const who = parseIdentity(body.data.email)!;
    const id = await createUser(db(), who.key, await hashPassword(password), name || null, who.kind === "phone" ? who.phone : null);
    if (!id) return fail(409, "email_taken", "An account with this mobile number or email already exists. Sign in instead.");
    if (isRefCode(ref)) {
      // A referral problem must never cost someone their sign-up.
      await linkReferral(db(), id, ref).catch((error) => console.error("Referral link failed", error));
    }
    return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie(id) } });
  } catch (error) {
    console.error("Signup failed", error);
    return fail(500, "internal_error", "Could not create the account.");
  }
}
