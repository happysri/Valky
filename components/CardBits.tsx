"use client";

import type { ReactNode } from "react";
import { calendarDay, relativeDay, time12, timeWindow } from "@/lib/format";
import { mapsPlaceUrl } from "@/lib/geo";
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
export function VerifiedStamp({ walkin: w, className = "" }: { walkin: Pick<Walkin, "verifiedAt" | "gateCutoff">; className?: string }) {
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
      {w.gateCutoff && (
        <Pill className="num bg-amber-50 text-amber-800">
          <Icon name="clock" className="size-3.5" />
          <span data-testid="gate-cutoff">Gate Cutoff: {time12(w.gateCutoff)}</span>
        </Pill>
      )}
    </span>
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
