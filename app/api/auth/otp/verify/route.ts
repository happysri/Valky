import { z } from "zod";
import { parseIdentity } from "@/lib/identity";
import { isRefCode } from "@/lib/referral";
import { createUser, findLogin } from "@/lib/server/accounts";
import { sessionCookie } from "@/lib/server/auth";
import { backendConfigured, db } from "@/lib/server/db";
import { fail, rateLimited, readJson, sameOrigin } from "@/lib/server/http";
import { checkOtp } from "@/lib/server/otp";
import { linkReferral } from "@/lib/server/referrals";

export const runtime = "nodejs";

const Body = z.object({
  phone: z.string().trim().max(20),
  code: z.string().trim().regex(/^\d{6}$/),
  // DPDP Act 2023: an account cannot be created without explicit consent.
  consent: z.literal(true),
  name: z.string().trim().max(120).optional(),
  ref: z.string().max(32).optional(),
});

/** Checks the code. Signs in the number's account, or creates it on first use. */
export async function POST(request: Request) {
  if (!backendConfigured()) return fail(503, "not_configured", "Accounts are not connected on this server yet.");
  if (!sameOrigin(request)) return fail(403, "forbidden", "Cross-site request blocked.");
  if (rateLimited(request, "otp-verify", 40)) return fail(429, "rate_limited", "Too many attempts. Please try again later.");

  const body = Body.safeParse(await readJson(request));
  if (!body.success) {
    const field = body.error.issues[0]?.path[0];
    return fail(400, field === "consent" ? "consent_required" : "bad_request", field === "consent" ? "Please accept the privacy consent to continue." : field === "code" ? "Enter the 6-digit code." : "Enter a valid 10-digit mobile number.");
  }
  const who = parseIdentity(body.data.phone);
  if (!who || who.kind !== "phone") return fail(400, "bad_phone", "Enter a valid 10-digit mobile number.");

  try {
    const result = await checkOtp(db(), who.phone, body.data.code);
    if (result === "wrong") return fail(401, "wrong_code", "That code is not right. Check the SMS and try again.");
    if (result === "locked") return fail(429, "locked", "Too many wrong tries. Ask for a new code.");
    if (result !== "ok") return fail(410, "expired", "This code has expired. Ask for a new one.");

    const existing = await findLogin(db(), who.key);
    let id = existing?.id ?? null;
    const isNew = !id;
    if (!id) {
      id = await createUser(db(), who.key, null, body.data.name || null, who.phone);
      // Two sign-ins finishing together: the other one created the account.
      if (!id) id = (await findLogin(db(), who.key))?.id ?? null;
      if (!id) return fail(500, "internal_error", "Could not create the account.");
      if (isNew && isRefCode(body.data.ref)) await linkReferral(db(), id, body.data.ref).catch((error) => console.error("Referral link failed", error));
    }
    await db().query("UPDATE users SET phone_verified_at = COALESCE(phone_verified_at, now()), phone = COALESCE(phone, $2) WHERE id = $1", [id, who.phone]);
    return Response.json({ ok: true, isNew }, { headers: { "Set-Cookie": sessionCookie(id) } });
  } catch (error) {
    console.error("OTP verify failed", error);
    return fail(500, "internal_error", "Could not sign in.");
  }
}
