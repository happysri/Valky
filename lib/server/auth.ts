import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { getProfile, type Profile } from "./accounts";
import { backendConfigured, db } from "./db";
import { fail, sameOrigin } from "./http";

const scrypt = promisify(scryptCb) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;

export const SESSION_COOKIE = "valky_session";
const SESSION_DAYS = 30;

/* ---------- Passwords (scrypt) ---------- */

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string | null) {
  const [scheme, saltB64, hashB64] = (stored ?? "").split("$");
  if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(password, Buffer.from(saltB64, "base64"), expected.length);
  return timingSafeEqual(actual, expected);
}

/* ---------- Sessions (HMAC-signed, httpOnly cookie) ---------- */

const sign = (payload: string) => createHmac("sha256", process.env.SESSION_SECRET!).update(payload).digest("base64url");

export function sessionCookie(userId: string) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + SESSION_DAYS * 864e5 })).toString("base64url");
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${payload}.${sign(payload)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`;
}

export const clearedSessionCookie = () => `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

/** Returns the user id for a valid, unexpired session token. */
export function verifySessionToken(token: string | undefined): string | null {
  if (!token || !backendConfigured()) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const { uid, exp } = JSON.parse(Buffer.from(payload, "base64url").toString()) as { uid?: string; exp?: number };
    return typeof uid === "string" && typeof exp === "number" && exp > Date.now() ? uid : null;
  } catch {
    return null;
  }
}

function tokenFrom(request: Request) {
  const cookie = request.headers.get("cookie") ?? "";
  return cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
}

/** The signed-in user's id from the session cookie, without a database round trip. */
export const sessionUserId = (request: Request) => verifySessionToken(tokenFrom(request));

export function isAdminEmail(email: string) {
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return admins.includes(email.toLowerCase());
}

export type SessionUser = Profile & { isAdmin: boolean };

/** Loads the signed-in user from a session token, or null. */
export async function userFromToken(token: string | undefined): Promise<SessionUser | null> {
  const id = verifySessionToken(token);
  if (!id) return null;
  const profile = await getProfile(db(), id);
  return profile ? { ...profile, isAdmin: isAdminEmail(profile.email) } : null;
}

/**
 * Guard for API routes. Returns the user, or the Response to send back.
 * `write` adds the same-origin (CSRF) check for state-changing methods.
 */
export async function requireUser(request: Request, opts: { write?: boolean; admin?: boolean } = {}): Promise<SessionUser | Response> {
  if (!backendConfigured()) return fail(503, "not_configured", "Accounts are not connected on this server yet.");
  if (opts.write && !sameOrigin(request)) return fail(403, "forbidden", "Cross-site request blocked.");
  const user = await userFromToken(tokenFrom(request));
  if (!user) return fail(401, "unauthenticated", "Please sign in.");
  // Admin routes answer 404 so their existence is not advertised.
  if (opts.admin && !user.isAdmin) return fail(404, "not_found", "Not found.");
  return user;
}
