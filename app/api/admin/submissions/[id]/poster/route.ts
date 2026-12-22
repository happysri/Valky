import { getPoster } from "@/lib/server/accounts";
import { requireUser } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { fail } from "@/lib/server/http";

export const runtime = "nodejs";

/** Admin only: the poster image attached to a submission. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(request, { admin: true });
  if (user instanceof Response) return user;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail(404, "not_found", "Not found.");

  try {
    const poster = await getPoster(db(), id);
    if (!poster) return fail(404, "not_found", "Not found.");
    return new Response(new Uint8Array(poster.data), {
      headers: {
        "Content-Type": poster.type,
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        // User-uploaded bytes: never let them run script if opened directly.
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    console.error("Poster fetch failed", error);
    return fail(500, "internal_error", "Could not load the poster.");
  }
}
