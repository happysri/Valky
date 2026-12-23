import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { fail } from "@/lib/server/http";
import { referralStats } from "@/lib/server/referrals";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The signed-in user's referral code and how their invites are doing. Counts only: no names or emails of friends. */
export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  try {
    return Response.json(await referralStats(db(), user.id));
  } catch (error) {
    console.error("Referral lookup failed", error);
    return fail(500, "internal_error", "Could not load your referral link.");
  }
}
