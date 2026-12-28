"use client";

import { verifyLabel } from "@/lib/verify";
import type { ReactNode } from "react";
import { calendarDay, relativeDay, time12, timeWindow } from "@/lib/format";
import { areaPoint } from "@/lib/areas";
import { transitName } from "@/lib/city";
import { autoFare, mapsPlaceUrl, metroFare, roadKm, travelMinutes, type Point } from "@/lib/geo";
import { KEYS, useHydrated, useStored } from "@/lib/hooks";
import { EARLY_MIN } from "@/lib/scheduler";
import { dayCount, firstOffset, isMultiDay, lastOffset } from "@/lib/multiday";
import type { CrowdStatus, Walkin } from "@/lib/types";
import { Icon } from "./icons";
import { OPEN_DRIVE_EVENT } from "./MultiDay";

/** Opens the detail drawer for a drive from anywhere in the app. */
export const openDrive = (id: string) => window.dispatchEvent(new CustomEvent(OPEN_DRIVE_EVENT, { detail: id }));

export const CROWD: Record<CrowdStatus, { label: string; pill: string; dot: string }> = {
  active: { label: "Active", pill: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  heavy: { label: "Heavy Crowd", pill: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
  closed: { label: "Gate Closed", pill: "bg-red-50 text-red-700", dot: "bg-red-500" },
};

/** Monogram badges: one tint for every company, never a logo. */
const MONOGRAM_TONES = ["bg-tint text-royal"];

export function Monogram({ name, className = "size-12 text-base" }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  const tone = MONOGRAM_TONES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % MONOGRAM_TONES.length];
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-lg font-bold ${className} ${tone}`}>
      {initials}
    </span>
  );
}

export function Pill({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}>{children}</span>;
}

export function VerifyBadge({ verified, source }: { verified: boolean; source?: Walkin["source"] }) {
  if (!verified) {
    return (
      <Pill className="bg-amber-50 text-amber-700">
        <Icon name="alert" className="size-3.5" />
        Unverified
      </Pill>
    );
  }
  return (
    <Pill className="border border-emerald-200 bg-emerald-50 text-verified-ink">
      <Icon name="shield" className="size-3.5" />
      {source === "direct" ? "Direct Company" : source === "drive" ? "Verified Drive" : "Verified"}
    </Pill>
  );
}

/**
 * For a drive the admin approved: when it was last confirmed, and the last entry time.
 * "Today" is only claimed when the confirmation really was today; otherwise the date shows.
 */
export function VerifiedStamp({ walkin: w, className = "" }: { walkin: Pick<Walkin, "verifiedAt" | "gateCutoff" | "verifyMethod">; className?: string }) {
  if (!w.verifiedAt) return null;
  const at = new Date(w.verifiedAt);
  const time = time12(`${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`);
  const today = at.toDateString() === new Date().toDateString();
  return (
    <span data-testid="verified-stamp" className={`flex flex-wrap gap-1.5 ${className}`} suppressHydrationWarning>
      <Pill className="num border border-emerald-200 bg-emerald-50 text-verified-ink">
        <Icon name="shield" className="size-3.5" />
        <span data-testid="verified-today">{today ? "Verified Today" : `Verified ${at.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`} • {time}</span>
      </Pill>
      {verifyLabel(w.verifyMethod) && (
        <Pill className="bg-slate-100 text-slate-700">
          <span data-testid="verify-method">{`Checked by: ${verifyLabel(w.verifyMethod)}`}</span>
        </Pill>
      )}
      {w.gateCutoff && (
        <Pill className="num bg-amber-50 text-amber-800">
          <Icon name="clock" className="size-3.5" />
          <span data-testid="gate-cutoff">Gate Cutoff: {time12(w.gateCutoff)}</span>
        </Pill>
      )}
    </span>
  );
}

/** What the trip costs by Metro or bus, what that saves against an auto, and when to leave. Null with no start point. */
export function advantage(w: Pick<Walkin, "lat" | "lng" | "start">, origin: Point | null) {
  if (!origin) return null;
  const km = roadKm(origin, w);
  const transit = metroFare(km);
  const [h, m] = w.start.split(":").map(Number);
  const leave = Math.max(0, h * 60 + m - EARLY_MIN - travelMinutes(km));
  return { transit, save: Math.max(0, autoFare(km) - transit), leaveBy: `${String(Math.floor(leave / 60)).padStart(2, "0")}:${String(leave % 60).padStart(2, "0")}` };
}

/**
 * The three things a job board does not show, on every drive card: whether it is verified
 * and free to attend, the cheap fare and what it saves, and when to leave and the last entry.
 * "Verified Today" is only claimed when the confirmation really was today.
 */
export function AdvantagePills({ walkin: w, origin, className = "" }: { walkin: Walkin; origin: Point | null; className?: string }) {
  const adv = advantage(w, origin);
  const at = w.verifiedAt ? new Date(w.verifiedAt) : null;
  const today = at !== null && at.toDateString() === new Date().toDateString();
  const cutoff = time12(w.gateCutoff ?? w.end);
  const pill = "num inline-flex min-h-6 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold";
  return (
    <span data-testid="advantage-pills" className={`flex flex-wrap gap-1.5 ${className}`} suppressHydrationWarning>
      {w.verified ? (
        <span data-testid="pill-verified" className={`${pill} border border-emerald-200 bg-emerald-50 text-verified-ink`}>
          <Icon name="shield" className="size-3.5 shrink-0" />
          <span data-testid="verified-today">{today ? "Verified Today" : w.source === "direct" ? "Direct Company" : "Verified"}</span> • ₹0 Fee
        </span>
      ) : (
        <span data-testid="pill-verified" className={`${pill} bg-amber-50 text-amber-800`}>
          <Icon name="alert" className="size-3.5 shrink-0" />
          Unverified • Never pay a fee
        </span>
      )}
      <span data-testid="pill-transit" className={`${pill} bg-tint text-royal`}>
        <Icon name="route" className="size-3.5 shrink-0" />
        <span data-testid="fare">{adv ? `${transitName()} ₹${adv.transit}` : "Set area for fare"}</span>
        {adv && adv.save > 0 && <span data-testid="fare-save">{`• Save ₹${adv.save}`}</span>}
      </span>
      <span data-testid="pill-timing" className={`${pill} bg-amber-50 text-amber-800`}>
        <Icon name="clock" className="size-3.5 shrink-0" />
        {adv && <span data-testid="leave-by">{`Leave by ${time12(adv.leaveBy)} •`}</span>}
        <span data-testid="gate-cutoff">{`Cutoff ${cutoff}`}</span>
      </span>
    </span>
  );
}

/** One line at the top of a drive's details: what planning it with Valky saves. */
export function AdvantageBanner({ walkin: w }: { walkin: Walkin }) {
  const hydrated = useHydrated();
  const [home] = useStored<string>(KEYS.home, "");
  const adv = hydrated ? advantage(w, areaPoint(home)) : null;
  return (
    <p data-testid="advantage-banner" className="num flex items-start gap-2 rounded-xl border border-royal/20 bg-tint px-3 py-2 text-[13px] leading-snug text-ink">
      <Icon name="sparkle" className="mt-0.5 size-4 shrink-0 text-royal" />
      <span>
        <strong className="font-bold text-royal">Valky Advantage:</strong>{" "}
        {adv ? (adv.save > 0 ? `Estimated ₹${adv.save} saved vs. an auto. Leave by ${time12(adv.leaveBy)} to reach before the gate closes.` : `Leave by ${time12(adv.leaveBy)} to reach before the gate closes.`) : "Set your area in Profile to see what you save and when to leave."}
      </span>
    </p>
  );
}

function shareText(w: Walkin) {
  return [
    `*${w.role}*`,
    w.company,
    "",
    isMultiDay(w)
      ? `🗓 ${dayCount(w)}-day drive: ${calendarDay(Math.max(firstOffset(w), 0))} to ${calendarDay(lastOffset(w))} · ${timeWindow(w)}`
      : `🗓 ${relativeDay(w.dayOffset)}, ${calendarDay(w.dayOffset)} · ${timeWindow(w)}`,
    `📍 ${w.area} · ${w.landmark}`,
    `💼 ${w.salary} · ${w.eligibility}`,
    w.verified ? `✅ ${w.source === "direct" ? "Direct Company walk-in" : "Verified Drive"}` : "⚠️ Unverified. Confirm before you travel.",
    `🗺 ${mapsPlaceUrl(w)}`,
    "",
    "Shared via *Valky* · Walk • Verify • Print • Travel",
  ].join("\n");
}

export async function shareCard(w: Walkin) {
  const text = shareText(w);
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ text });
      return;
    } catch (error) {
      // The user closed the share sheet: nothing more to do.
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
}
