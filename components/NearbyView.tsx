"use client";

import { useMemo, useState } from "react";
import { areaPoint } from "@/lib/areas";
import { formatKm, mapsPlaceUrl, roadKm } from "@/lib/geo";
import { KEYS, useStored } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { FOOD_MAX_PRICE, PRINT_MAX_RATE, cityPlaces } from "@/lib/places";
import type { Place } from "@/lib/types";
import { DrivePicker, useDrivePick } from "./DrivePicker";
import { Icon } from "./icons";
import { PageHeader, Tabs } from "./ui";

/** Print & Food: the nearest cheap print shops and meals under ₹80, around a venue or the user's own area. */
export function NearbyView() {
  const t = useT();
  const pick = useDrivePick();
  const [home] = useStored<string>(KEYS.home, "");
  const [kind, setKind] = useState<Place["kind"]>("print");
  const [around, setAround] = useState<"venue" | "home">("venue");
  const homePoint = areaPoint(home);
  const centre = around === "home" && homePoint ? homePoint : pick.walkin;
  const centreName = around === "home" && homePoint ? home : pick.walkin?.company;

  const places = useMemo(
    () =>
      centre
        ? cityPlaces()
            .filter((p) => p.kind === kind && (kind === "print" ? p.price <= PRINT_MAX_RATE : p.price < FOOD_MAX_PRICE))
            .map((p) => ({ place: p, km: roadKm(centre, p) }))
            .sort((a, b) => a.km - b.km)
            .slice(0, 4)
        : [],
    [centre, kind],
  );

  return (
    <>
      <PageHeader title={t("Print & Food")} subtitle={`Print at ₹${PRINT_MAX_RATE}/page or less, and meals under ₹${FOOD_MAX_PRICE}.`} />
      {homePoint && (
        <Tabs
          label="Search around"
          value={around}
          onChange={setAround}
          tabs={[
            ["venue", "Near a venue"],
            ["home", `Near ${home}`],
          ]}
        />
      )}
      {around === "venue" && <DrivePicker pick={pick} label="Venue" />}
      <Tabs
        label="What to find"
        value={kind}
        onChange={setKind}
        tabs={[
          ["print", t("Print shops")],
          ["food", t("Budget food")],
        ]}
      />
      {places.length === 0 ? (
        <p className="card rounded-2xl p-4 text-sm text-slate-600">Nothing listed near {centreName ?? "here"} yet.</p>
      ) : (
        <ul className="grid gap-2" aria-label={kind === "print" ? "Print shops" : "Budget food"}>
          {places.map(({ place: p, km }) => (
            <li key={p.id}>
              <a href={mapsPlaceUrl(p)} target="_blank" rel="noopener noreferrer" className="card flex items-center gap-3 rounded-2xl p-3">
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${kind === "print" ? "bg-tint text-royal" : "bg-amber-50 text-amber-700"}`}>
                  <Icon name={kind === "print" ? "printer" : "food"} className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 break-words text-sm font-bold">{p.name}</span>
                  <span className="line-clamp-2 break-words text-xs text-slate-600">
                    <span translate="no">{p.detail} · {p.hours}</span>
                  </span>
                </span>
                <span className="shrink-0 text-right tabular-nums">
                  <span className="block text-sm font-bold text-ink">₹{p.price}{kind === "print" ? "/pg" : ""}</span>
                  <span className="block text-xs text-slate-600">≈ {formatKm(km)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-slate-600">
        Distances from {centreName ?? "the venue"}. Sample places for this demo: check opening hours before you rely on them. {t("Carry 2 resume copies, a photo ID copy and 2 photos.")}
      </p>
    </>
  );
}
