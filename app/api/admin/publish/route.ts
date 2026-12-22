import { z } from "zod";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { fail, readJson } from "@/lib/server/http";
import { ingestWalkins } from "@/lib/server/ingest";

export const runtime = "nodejs";

const Body = z.object({
  items: z.array(z.unknown()).min(1).max(200),
  /** Tick only when the admin has actually confirmed these drives. */
  verified: z.boolean().default(false),
});

/** Admin only: saves reviewed drives, with the same validation and de-duplication as the ingest endpoint. */
export async function POST(request: Request) {
  const user = await requireUser(request, { write: true, admin: true });
  if (user instanceof Response) return user;

  const body = Body.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", "Send between 1 and 200 drives.");

  try {
    const result = await ingestWalkins(db(), "admin:paste", body.data.items, body.data.verified ? { verifiedAs: "drive" } : {});
    return Response.json(result);
  } catch (error) {
    console.error("Admin publish failed", error);
    return fail(500, "internal_error", "Could not publish walk-ins.");
  }
}
