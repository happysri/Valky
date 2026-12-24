import { createHash, timingSafeEqual } from "node:crypto";
import { fail } from "./http";

/** Constant-time comparison; hashing first means lengths never leak either. */
function sameSecret(a: string, b: string) {
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/** Guard for the ingestion routes. Returns the Response to send back, or null when the key is right. */
export function ingestKeyError(request: Request): Response | null {
  const secret = process.env.INGEST_API_KEY;
  // Fail closed: with no key configured the endpoint accepts nothing.
  if (!secret || !process.env.DATABASE_URL) return fail(503, "not_configured", "Ingestion is not configured.");
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token || !sameSecret(token, secret)) return fail(401, "unauthorized", "Missing or invalid API key.");
  return null;
}
