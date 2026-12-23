import { z } from "zod";

/** Minimal database surface so the same code runs on `pg` in production and in tests. */
export type Db = { query: (text: string, params: unknown[]) => Promise<{ rows: unknown[] }> };

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const text = (max: number) => z.string().transform(clean).pipe(z.string().min(1).max(max));
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24h HH:MM");

const isRealDate = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export const IngestItemSchema = z.object({
  company: text(120),
  role: text(160),
  /** Drive date, YYYY-MM-DD. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine(isRealDate, "Not a real date"),
  /** Last day of a multi-day drive, YYYY-MM-DD. At most two days after `date`. */
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine(isRealDate, "Not a real date").optional(),
  area: text(80),
  city: text(80).default("Hyderabad"),
  landmark: text(200).optional(),
  venue: text(300).optional(),
  startTime: time,
  endTime: time.optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  eligibility: text(300).optional(),
  salary: text(120).optional(),
  skills: z.array(text(60)).max(20).default([]),
  roleType: z.enum(["it", "nonit", "voice", "finance", "core"]).optional(),
  sourceUrl: z.string().url().max(500).optional(),
});

export const IngestBodySchema = z.object({
  /** Which parser sent this batch, e.g. "telegram:hyd_walkins". */
  source: text(80),
  items: z.array(z.unknown()).min(1).max(200),
});

export type IngestItem = z.infer<typeof IngestItemSchema>;

/** A drive runs for one to three consecutive days. Returns what is wrong with endDate, or null. */
export function endDateError(item: Pick<IngestItem, "date" | "endDate">): string | null {
  if (!item.endDate) return null;
  const span = Math.round((Date.parse(`${item.endDate}T00:00:00Z`) - Date.parse(`${item.date}T00:00:00Z`)) / 86400000);
  if (span < 0) return "endDate: must not be before date";
  if (span > 2) return "endDate: a drive can run for at most 3 days";
  return null;
}

export type IngestResult = {
  received: number;
  inserted: number;
  duplicates: number;
  invalid: { index: number; error: string }[];
};

/** Same identity the database's unique index uses: company + date + area. */
export const dedupeKey = (i: Pick<IngestItem, "company" | "date" | "area">) =>
  `${i.company.toLowerCase()}|${i.date}|${i.area.toLowerCase()}`;

// Rows are unverified unless the caller (an admin action) explicitly says otherwise.
const INSERT_SQL = `
INSERT INTO walkins
  (company, role, city, area, landmark, venue, lat, lng, drive_date, start_time, end_time,
   eligibility, salary, skills, role_type, ingest_source, source_url, verified, source_type, end_date)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
ON CONFLICT (lower(btrim(company)), drive_date, lower(btrim(area))) DO NOTHING
RETURNING id`;

export type IngestOptions = { verifiedAs?: "direct" | "drive" };

export async function ingestWalkins(db: Db, source: string, rawItems: unknown[], opts: IngestOptions = {}): Promise<IngestResult> {
  const result: IngestResult = { received: rawItems.length, inserted: 0, duplicates: 0, invalid: [] };
  const seen = new Set<string>();

  for (const [index, raw] of rawItems.entries()) {
    const parsed = IngestItemSchema.safeParse(raw);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      result.invalid.push({ index, error: `${issue.path.join(".") || "item"}: ${issue.message}` });
      continue;
    }
    const item = parsed.data;
    if (item.endTime && item.endTime <= item.startTime) {
      result.invalid.push({ index, error: "endTime: must be after startTime" });
      continue;
    }

    const span = endDateError(item);
    if (span) {
      result.invalid.push({ index, error: span });
      continue;
    }

    // Duplicate inside this batch: skip without a round trip.
    const key = dedupeKey(item);
    if (seen.has(key)) {
      result.duplicates++;
      continue;
    }
    seen.add(key);

    const { rows } = await db.query(INSERT_SQL, [
      item.company,
      item.role,
      item.city,
      item.area,
      item.landmark ?? null,
      item.venue ?? null,
      item.lat ?? null,
      item.lng ?? null,
      item.date,
      item.startTime,
      item.endTime ?? null,
      item.eligibility ?? null,
      item.salary ?? null,
      item.skills,
      item.roleType ?? null,
      source,
      item.sourceUrl ?? null,
      Boolean(opts.verifiedAs),
      opts.verifiedAs ?? null,
      // A one-day drive stores no end date.
      item.endDate && item.endDate !== item.date ? item.endDate : null,
    ]);
    // No row returned means the unique index rejected it: already in the database.
    if (rows.length) result.inserted++;
    else result.duplicates++;
  }

  return result;
}
