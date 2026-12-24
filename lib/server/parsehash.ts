import { createHash } from "node:crypto";

const sha = (s: string) => createHash("sha256").update(s, "utf8").digest("hex");

/**
 * The same forward arrives with different spacing, capitals and invisible characters.
 * Normalising first means all of those copies share one hash.
 * scraper/auto_ingest.py applies the same steps; keep the two in step.
 */
export function normalizePost(text: string) {
  return text
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** "tomorrow" means a different date each day, so such posts are only reused on the day they were read. */
const RELATIVE_DAY = /\b(today|tomorrow|tonight|tmrw|tmrow|2morrow|(mon|tues|wednes|thurs|fri|satur|sun)day|this week|next week)\b|ఈరోజు|ఈ రోజు|రేపు|आज|कल/;

export const indiaDay = (offset = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + offset * 86400000));

/**
 * SHA-256 of the normalised post. `image` is the poster's base64 data when one was uploaded.
 * `day` is the India date the post is being read on (defaults to today).
 */
export function parseHash(text: string, image?: string, day = indiaDay()) {
  const norm = normalizePost(text);
  const parts = [norm];
  if (image) parts.push(`img:${sha(image)}`);
  // A poster may say "tomorrow" too, and it cannot be checked without reading it.
  if (image || RELATIVE_DAY.test(norm)) parts.push(`day:${day}`);
  return sha(parts.join("\n"));
}

export const isParseHash = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);
