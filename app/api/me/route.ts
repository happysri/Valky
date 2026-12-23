import { z } from "zod";
import { deleteUser, saveState } from "@/lib/server/accounts";
import { clearedSessionCookie, requireUser } from "@/lib/server/auth";
import { ResumeSchema } from "@/lib/server/claude";
import { db } from "@/lib/server/db";
import { fail, readJson } from "@/lib/server/http";
import { razorpayConfigured } from "@/lib/server/razorpay";
import { settleReferral } from "@/lib/server/referrals";
import { resumeReady } from "@/lib/referral";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const id = z.string().max(64);

const StateBody = z.object({
  resume: ResumeSchema,
  saved: z.array(id).max(200),
  statuses: z.record(id, z.enum(["attended", "shortlisted"])),
  areas: z.array(z.string().max(80)).max(30),
});

/** The signed-in user's profile, credits and synced app state. */
export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  return Response.json({
    user: { email: user.email, name: user.name, isAdmin: user.isAdmin, pass: user.pass },
    credits: user.credits,
    resume: user.resume,
    state: user.state,
    paymentsReady: razorpayConfigured(),
  });
}

/** Saves the device's resume, saved walk-ins, statuses and preferred areas to the account. */
export async function PUT(request: Request) {
  const user = await requireUser(request, { write: true });
  if (user instanceof Response) return user;

  const body = StateBody.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", "The data to sync is malformed or too large.");
  const { resume, saved, statuses, areas } = body.data;
  const skills = resume.skills
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 50);

  try {
    await saveState(db(), user.id, { resume, state: { saved, statuses, areas }, skills, areas, name: resume.name.trim() || null });
    // An invited user who now has a real resume: pay out the referral (once; the statement is a no-op afterwards).
    let referral: "rewarded" | "capped" | null = null;
    if (resumeReady(resume)) {
      referral = await settleReferral(db(), user.id).catch((error) => {
        console.error("Referral payout failed", error);
        return null;
      });
    }
    return Response.json({ ok: true, referralBonus: referral !== null });
  } catch (error) {
    console.error("State sync failed", error);
    return fail(500, "internal_error", "Could not save your data.");
  }
}

/** "Delete My Data": removes the account and everything attached to it. */
export async function DELETE(request: Request) {
  const user = await requireUser(request, { write: true });
  if (user instanceof Response) return user;
  try {
    await deleteUser(db(), user.id);
    return Response.json({ ok: true }, { headers: { "Set-Cookie": clearedSessionCookie() } });
  } catch (error) {
    console.error("Account deletion failed", error);
    return fail(500, "internal_error", "Could not delete your data. Please try again.");
  }
}
