import { isPhoneIdentity } from "@/lib/identity";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { recordOrder } from "@/lib/server/accounts";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { fail, rateLimited, readJson } from "@/lib/server/http";
import { PLANS, createRazorpayOrder, razorpayConfigured } from "@/lib/server/razorpay";

export const runtime = "nodejs";

const Body = z.object({ plan: z.enum(["single", "pass"]) });

/** Creates a Razorpay order for the chosen plan. The amount is decided here, never by the client. */
export async function POST(request: Request) {
  const user = await requireUser(request, { write: true });
  if (user instanceof Response) return user;
  if (!razorpayConfigured()) return fail(503, "not_configured", "Payments are not connected yet.");
  if (rateLimited(request, "order", 20)) return fail(429, "rate_limited", "Too many attempts. Please try again later.");

  const body = Body.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", "Unknown plan.");
  const { plan } = body.data;
  if (plan === "pass" && user.pass) return fail(409, "already_active", "Your Placement Pass is already active.");

  try {
    const orderId = await createRazorpayOrder(plan, `valky_${randomBytes(8).toString("hex")}`);
    await recordOrder(db(), user.id, orderId, plan, PLANS[plan].amountPaise);
    return Response.json({
      orderId,
      amount: PLANS[plan].amountPaise,
      currency: "INR",
      keyId: process.env.RAZORPAY_KEY_ID,
      description: PLANS[plan].label,
      // A mobile-number account has no email to prefill at checkout.
      email: isPhoneIdentity(user.email) ? undefined : user.email,
    });
  } catch (error) {
    console.error("Order creation failed", error);
    return fail(502, "upstream_error", "Could not start the payment. Please try again.");
  }
}
