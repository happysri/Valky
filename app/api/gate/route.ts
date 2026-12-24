import { z } from "zod";
import { DRIVE_KEY_RE, filledAlert } from "@/lib/feedback";
import { MAX_ACCURACY_M, NEAR_KM, REPORTS_NEEDED, WINDOW_MIN, gateReportable, toStatus } from "@/lib/gate";
import { straightKm } from "@/lib/geo";
import { dayCount, dayNumberAt, isMultiDay, lastOffset, runsOn } from "@/lib/multiday";
import { loadDayTallies } from "@/lib/server/feedback";
import { requireUser } from "@/lib/server/auth";
import { backendConfigured, db } from "@/lib/server/db";
import { listedDrives } from "@/lib/server/feed";
import { loadGates, reportClosed, reportOpen } from "@/lib/server/gate";
import { fail, rateLimited, readJson } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  drive: z.string().regex(DRIVE_KEY_RE),
  kind: z.enum(["closed", "open"]),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  accuracy: z.number().min(0).max(1e7).optional(),
});

const indiaTime = () => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());

/** Only today's listed drives can carry an alert. */
async function publicStatus() {
  const WALKINS = await listedDrives();
  const status = toStatus(await loadGates(db()));
  const today = new Set(WALKINS.filter((w) => runsOn(w, 0)).map((w) => w.id));
  for (const part of [status.alerts, status.cleared]) for (const id of Object.keys(part)) if (!today.has(id)) delete part[id];

  // Multi-day drives with days still to come: did an earlier day's attendees report the positions filled?
  const multi = WALKINS.filter((w) => isMultiDay(w) && lastOffset(w) >= 0);
  const tallies = await loadDayTallies(db(), multi.map((w) => w.id));
  status.filled = {};
  for (const w of multi) {
    // Only days that have already begun count; a clock set ahead cannot pre-fill tomorrow.
    const upTo = dayNumberAt(w, 0);
    const alert = filledAlert((tallies[w.id] ?? []).filter((t) => t.day <= upTo), dayCount(w));
    if (alert) status.filled[w.id] = alert;
  }
  return status;
}

/** GET /api/gate : anonymous alert state for today's drives. Never says who reported. */
export async function GET(request: Request) {
  if (!backendConfigured()) return fail(503, "not_configured", "Live gate reports are not connected.");
  if (rateLimited(request, "gate-read", 6000)) return fail(429, "rate_limited", "Too many requests.");
  try {
    return Response.json(await publicStatus(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Gate read failed", error);
    return fail(500, "internal_error", "Could not load gate reports.");
  }
}

/** POST /api/gate : a signed-in user reports "closed / full", or clears a standing alert with "still open". */
export async function POST(request: Request) {
  const user = await requireUser(request, { write: true });
  if (user instanceof Response) return user;
  if (rateLimited(request, `gate-write:${user.id}`, 30)) return fail(429, "rate_limited", "Too many reports. Please try again later.");

  const body = Body.safeParse(await readJson(request));
  if (!body.success) return fail(400, "bad_request", "The report is malformed.");
  const { kind, lat, lng, accuracy } = body.data;

  const walkin = (await listedDrives()).find((w) => w.id === body.data.drive);
  if (!walkin) return fail(404, "unknown_drive", "This drive is not listed.");
  if (!gateReportable(walkin, indiaTime())) {
    return fail(409, "not_active", "Gate reports are only taken while a drive is running today.");
  }

  // Distance is worked out here from the raw coordinates, never trusted from the app, and only the yes/no is kept.
  let near: boolean | null = null;
  if (lat !== undefined && lng !== undefined && (accuracy === undefined || accuracy <= MAX_ACCURACY_M)) {
    const km = straightKm({ lat, lng }, walkin);
    if (km > NEAR_KM) {
      return fail(403, "too_far", `Your location is about ${km < 10 ? km.toFixed(1) : Math.round(km)} km from the venue. Reports are only accepted within ${NEAR_KM} km.`);
    }
    near = true;
  }

  try {
    if (kind === "open") {
      // Clearing an alert needs proof of presence; an admin acting for the employer is the only exception.
      if (!near && !user.isAdmin) {
        return fail(403, "location_required", "Share your location at the venue to confirm it is still open. It is checked once and not stored.");
      }
      const before = await loadGates(db());
      if (before[walkin.id]?.alertAt == null) return fail(409, "no_alert", "There is no alert on this drive right now.");
      if ((await reportOpen(db(), user.id, walkin.id, near)) === "repeat") {
        return fail(409, "already_reported", "You have already cleared an alert for this drive today.");
      }
      return Response.json({ ok: true, cleared: true, status: await publicStatus() });
    }

    const saved = await reportClosed(db(), user.id, walkin.id, near);
    if (saved === "capped") return fail(429, "daily_cap", "You have reached today's limit for gate reports.");
    if (saved === "repeat") return fail(409, "already_reported", `You have already reported this drive in the last ${WINDOW_MIN} minutes.`);
    const gate = (await loadGates(db()))[walkin.id];
    return Response.json({
      ok: true,
      near: near === true,
      alert: gate?.alertAt != null,
      counted: gate?.recent ?? 1,
      needed: REPORTS_NEEDED,
      status: await publicStatus(),
    });
  } catch (error) {
    console.error("Gate report failed", error);
    return fail(500, "internal_error", "Could not save your report.");
  }
}
