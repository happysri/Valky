"use client";

import { useEffect, useMemo, useState } from "react";
import { time12 } from "@/lib/format";
import { EMPTY_IDS, KEYS, useStored } from "@/lib/hooks";
import { useWalkins } from "@/lib/walkins";
import type { Walkin } from "@/lib/types";

/**
 * The drive a tool is working on: the next one in My Day unless the user picks another.
 * A link such as /prep?drive=w3 starts on that drive.
 */
export function useDrivePick() {
  const walkins = useWalkins("all");
  const [saved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [pickedId, setPickedId] = useState<string | null>(null);
  useEffect(() => {
    const drive = new URLSearchParams(window.location.search).get("drive");
    if (drive) setPickedId(drive);
  }, []);
  const byTime = (a: Walkin, b: Walkin) => a.dayOffset - b.dayOffset || a.start.localeCompare(b.start);
  const planned = useMemo(() => walkins.filter((w) => saved.includes(w.id)).sort(byTime), [walkins, saved]);
  const others = useMemo(() => walkins.filter((w) => !saved.includes(w.id)).sort(byTime), [walkins, saved]);
  const walkin: Walkin | undefined = walkins.find((w) => w.id === pickedId) ?? planned[0] ?? others[0];
  return { walkin, planned, others, pick: setPickedId };
}

export function DrivePicker({ pick, label = "Drive" }: { pick: ReturnType<typeof useDrivePick>; label?: string }) {
  const option = (w: Walkin) => (
    <option key={w.id} value={w.id}>
      {w.company} · {time12(w.start)} · {w.area}
    </option>
  );
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>
      <select
        aria-label={label}
        value={pick.walkin?.id ?? ""}
        onChange={(e) => pick.pick(e.target.value)}
        className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-medium text-ink"
      >
        {pick.planned.length > 0 && <optgroup label="In My Day">{pick.planned.map(option)}</optgroup>}
        <optgroup label={pick.planned.length > 0 ? "Other drives" : "All drives"}>{pick.others.map(option)}</optgroup>
      </select>
    </label>
  );
}
