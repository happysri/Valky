import { z } from "zod";
import { getProfile, settlePayment } from "@/lib/server/accounts";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { fail, readJson } from "@/lib/server/http";
import { razorpayConfigured, validPaymentSignature } from "@/lib/server/razorpay";

export const runtime = "nodejs";

const Body = z.object({
  razorpay_order_id: z.string().min(1).max(100),
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_signature: z.string().min(1).max(200),
});

/**
 * Verifies the signature Razorpay Checkout returned and, if it is genuine and the
 * order belongs to this user, grants the purchase exactly once.
 */
export async function POST(request: Request) {
  const user = await requireUser(request, { write: true });
  if (user instanceof Response) return user;
  if (!razorpayConfigured()) return fail(503, "not_configured", "Payments are not connected yet.");

  const body = Body.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", "Missing payment details.");
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = body.data;

  if (!validPaymentSignature(orderId, paymentId, signature)) {
    return fail(400, "bad_signature", "Payment could not be verified.");
  }

  try {
    const outcome = await settlePayment(db(), user.id, orderId, paymentId);
    if (outcome === "unknown") return fail(404, "unknown_order", "This order does not belong to your account.");
    const profile = await getProfile(db(), user.id);
    return Response.json({ ok: true, alreadyProcessed: outcome === "already", credits: profile?.credits ?? 0, pass: profile?.pass ?? false });
  } catch (error) {
    console.error("Payment settlement failed", error);
    return fail(500, "internal_error", "Payment received but not yet applied. It will not be charged twice; please retry.");
  }
}
