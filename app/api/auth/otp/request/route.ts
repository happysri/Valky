import { z } from "zod";
import { parseIdentity } from "@/lib/identity";
import { backendConfigured, db } from "@/lib/server/db";
import { fail, rateLimited, readJson, sameOrigin } from "@/lib/server/http";
import { OTP_RESEND_SEC, OTP_TTL_SEC, issueOtp, otpTestMode, sendOtpSms, smsConfigured } from "@/lib/server/otp";

export const runtime = "nodejs";

/**
 * Codes per network address per hour. A hostel or PG shares one address, so this is set for a
 * whole building signing in on the same morning; each mobile number has its own, tighter cap.
 */
const PER_ADDRESS = Math.max(20, Number(process.env.OTP_MAX_PER_ADDRESS_PER_HOUR) || 150);

const Body = z.object({ phone: z.string().trim().max(20) });

/** Sends a 6-digit sign-in code to an Indian mobile number. The answer is the same whether or not the number has an account. */
export async function POST(request: Request) {
  if (!backendConfigured()) return fail(503, "not_configured", "Accounts are not connected on this server yet.");
  if (!sameOrigin(request)) return fail(403, "forbidden", "Cross-site request blocked.");
  if (rateLimited(request, "otp-request", PER_ADDRESS)) return fail(429, "rate_limited", "Too many attempts. Please try again later.");
  if (!smsConfigured() && !otpTestMode()) return fail(503, "sms_not_configured", "Sign-in by code is not set up on this server yet.");

  const body = Body.safeParse(await readJson(request));
  const who = body.success ? parseIdentity(body.data.phone) : null;
  if (!who || who.kind !== "phone") return fail(400, "bad_phone", "Enter a valid 10-digit mobile number.");

  try {
    const issued = await issueOtp(db(), who.phone);
    if (!issued.ok) {
      return issued.reason === "wait"
        ? fail(429, "wait", `Please wait ${issued.retryIn} seconds before asking for another code.`)
        : fail(429, "too_many_codes", "Too many codes sent to this number. Please try again in an hour.");
    }
    if (smsConfigured()) {
      if (!(await sendOtpSms(who.phone, issued.code))) return fail(502, "sms_failed", "Could not send the SMS. Please try again.");
      return Response.json({ ok: true, expiresIn: OTP_TTL_SEC, resendIn: OTP_RESEND_SEC });
    }
    // Test mode: no SMS gateway is connected, so the code is handed back to be shown on screen.
    return Response.json({ ok: true, expiresIn: OTP_TTL_SEC, resendIn: OTP_RESEND_SEC, testCode: issued.code });
  } catch (error) {
    console.error("OTP request failed", error);
    return fail(500, "internal_error", "Could not send the code.");
  }
}
