import { clearedSessionCookie } from "@/lib/server/auth";
import { fail, sameOrigin } from "@/lib/server/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "forbidden", "Cross-site request blocked.");
  return Response.json({ ok: true }, { headers: { "Set-Cookie": clearedSessionCookie() } });
}
