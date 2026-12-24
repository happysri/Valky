import { z } from "zod";
import { parseIdentity } from "@/lib/identity";
import { findLogin } from "@/lib/server/accounts";
import { sessionCookie, verifyPassword } from "@/lib/server/auth";
import { backendConfigured, db } from "@/lib/server/db";
import { fail, rateLimited, readJson, sameOrigin } from "@/lib/server/http";

export const runtime = "nodejs";

const Body = z.object({
  // An email address or a mobile number.
  email: z.string().trim().max(200),
  password: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  if (!backendConfigured()) return fail(503, "not_configured", "Accounts are not connected on this server yet.");
  if (!sameOrigin(request)) return fail(403, "forbidden", "Cross-site request blocked.");
  if (rateLimited(request, "login", 20)) return fail(429, "rate_limited", "Too many attempts. Please try again later.");

  const body = Body.safeParse(await readJson(request));
  // One message for every failure, so the form never reveals which emails have accounts.
  const denied = () => fail(401, "invalid_login", "Mobile number, email or password is incorrect.");
  const who = body.success ? parseIdentity(body.data.email) : null;
  if (!body.success || !who) return denied();

  try {
    const login = await findLogin(db(), who.key);
    const ok = await verifyPassword(body.data.password, login?.passwordHash ?? null);
    if (!login || !ok) return denied();
    return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie(login.id) } });
  } catch (error) {
    console.error("Login failed", error);
    return fail(500, "internal_error", "Could not sign in.");
  }
}
