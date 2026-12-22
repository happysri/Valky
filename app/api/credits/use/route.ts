import { useCredit } from "@/lib/server/accounts";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { fail } from "@/lib/server/http";

export const runtime = "nodejs";

/** Spends one resume download credit. */
export async function POST(request: Request) {
  const user = await requireUser(request, { write: true });
  if (user instanceof Response) return user;
  try {
    const balance = await useCredit(db(), user.id);
    if (balance === null) return fail(402, "no_credits", "You have no resume download credits left.");
    return Response.json({ credits: balance });
  } catch (error) {
    console.error("Credit use failed", error);
    return fail(500, "internal_error", "Could not use a credit.");
  }
}
