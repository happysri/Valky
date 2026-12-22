import { createHmac, timingSafeEqual } from "node:crypto";
import type { Plan } from "./accounts";

/** Prices live on the server only; the client never sends an amount. */
export const PLANS: Record<Plan, { amountPaise: number; label: string }> = {
  single: { amountPaise: 2900, label: "Single Resume Download" },
  pass: { amountPaise: 9900, label: "Placement Pass" },
};

export function razorpayConfigured() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

/** Creates a Razorpay order (Orders API) and returns its id. */
export async function createRazorpayOrder(plan: Plan, receipt: string): Promise<string> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: JSON.stringify({ amount: PLANS[plan].amountPaise, currency: "INR", receipt, notes: { plan } }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Razorpay order failed with HTTP ${res.status}`);
  const order = (await res.json()) as { id?: string };
  if (!order.id) throw new Error("Razorpay order response had no id");
  return order.id;
}

/**
 * Standard Checkout signature check: HMAC-SHA256 of "<order_id>|<payment_id>"
 * with the key secret must equal the signature Razorpay handed the browser.
 */
export function validPaymentSignature(orderId: string, paymentId: string, signature: string) {
  const expected = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!).update(`${orderId}|${paymentId}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
