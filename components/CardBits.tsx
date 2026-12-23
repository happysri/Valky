"use client";

import type { ReactNode } from "react";
import { calendarDay, relativeDay, timeWindow } from "@/lib/format";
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

const MONOGRAM_TONES = ["bg-blue-100 text-blue-800", "bg-violet-100 text-violet-800", "bg-emerald-100 text-emerald-800", "bg-amber-100 text-amber-800", "bg-rose-100 text-rose-800", "bg-cyan-100 text-cyan-800"];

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
    <Pill className={source === "direct" ? "bg-royal/10 text-royal" : "bg-emerald-50 text-emerald-700"}>
      <Icon name="shield" className="size-3.5" />
      {source === "direct" ? "Direct Company" : source === "drive" ? "Verified Drive" : "Verified"}
    </Pill>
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
