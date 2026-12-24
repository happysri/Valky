"use client";

import Link from "next/link";
import { useState } from "react";
import { areaNames } from "@/lib/areas";
import { activeCity, transitName } from "@/lib/city";
import { time12 } from "@/lib/format";
import { autoFare, bikeFare, formatKm, formatMinutes, mapsRouteUrl, metroFare, travelMinutes } from "@/lib/geo";
import { useT } from "@/lib/i18n";
import { openDrive } from "./CardBits";
import { ArrivalPicker } from "./Ground";
import { Icon } from "./icons";
import { SharedRoute, SplitShare } from "./RouteExtras";
import { Chip, ChipRow, DayLabel, EmptyState, PageHeader, Tabs, btnAccent, btnGhost, btnPrimary } from "./ui";
import { RAIN_BUFFER_MIN, leaveBy, useRoute } from "./useRoute";

type Tab = "fares" | "start" | "split";

/** Route & Fares: the day's stops in sequence, what each way of travelling costs, and how to share it. */
export function RouteView() {
  const t = useT();
  const r = useRoute();
  const [tab, setTab] = useState<Tab>("fares");
  const { stops, legs, rain, buffer, fares, cheapest, totalKm } = r;
  // In rain the pick is the Metro whatever the price; a bike taxi goes last.
  const shown = rain ? [fares[0], fares[2], fares[1]] : fares;
  const itPark = stops.find((s) => s.itPark);

  if (r.stopsAll.length === 0) {
    return (
      <>
        <PageHeader title={t("Route & Fares")} subtitle="Your stops in order, with Metro, Rapido and Auto fares." />
        <SharedRoute saved={r.saved} onAdd={r.addStops} />
        <EmptyState
          title={t("Nothing saved yet")}
          body="Add walk-ins to My Day and the route and fares appear here."
          action={
            <Link href="/walkins" className={btnPrimary}>
              {t("Browse walk-ins")}
            </Link>
          }
        />
      </>
    );
  }

  return (
    <>
      <PageHeader title={t("Route & Fares")} subtitle="Your stops in order, with Metro, Rapido and Auto fares." />
      <SharedRoute saved={r.saved} onAdd={r.addStops} />

      {r.days.length > 1 && (
        <div className="mb-4">
          <ChipRow label="Day">
            {r.days.map((d) => (
              <Chip key={d} active={d === r.day} onClick={() => r.setPickedDay(d)}>
                <DayLabel offset={d} />
              </Chip>
            ))}
          </ChipRow>
        </div>
      )}

      <Tabs
        label="Route sections"
        value={tab}
        onChange={setTab}
        tabs={[
          ["fares", "Sequence & Fares"],
          ["start", "Rain Mode"],
          ["split", "Roommate Split"],
        ]}
      />

      {tab === "fares" && (
        <div className="grid gap-4">
          {totalKm > 0 ? (
            <section aria-label="Fare comparison" className="grid gap-3">
              <p className="num text-sm text-slate-600">
                <span className="text-lg font-bold text-ink">≈ {formatKm(totalKm)}</span> · {formatMinutes(r.totalMin)} on the road
                {r.originLabel && <> from {r.originLabel}</>}
                {rain && <span className="font-semibold text-royal"> (+{RAIN_BUFFER_MIN} min per hop)</span>}
              </p>
              {shown.map((f) => {
                const best = rain ? f.key === "metro" : f.amount === cheapest;
                const avoid = rain && f.key === "bike";
                return (
                  <div key={f.key} data-testid="fare-card" data-best={best} className={`flex items-center gap-3 rounded-2xl border p-4 ${best ? "border-verified bg-emerald-50" : "border-line bg-white"}`}>
                    <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${best ? "bg-white text-verified-ink" : "bg-tint text-royal"}`}>
                      <Icon name={f.key === "metro" ? "route" : f.key === "bike" ? "navigate" : "car"} className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="break-words text-[15px] font-bold">{f.key === "metro" && activeCity().transitNote ? `${f.label} (${activeCity().transitNote})` : f.label}</h2>
                      {best ? (
                        <p data-testid="cheapest-badge" className="num mt-1 inline-flex items-center gap-1 rounded-full bg-verified-ink px-2.5 py-1 text-xs font-bold text-white">
                          <Icon name="check" className="size-3.5" />
                          {rain ? "Best in rain" : "Cheapest"} • {formatMinutes(r.totalMin)}
                        </p>
                      ) : (
                        <p className="text-xs text-slate-600">{avoid ? "Avoid in rain" : f.basis}</p>
                      )}
                    </div>
                    <p data-testid="fare-amount" className={`num shrink-0 text-2xl font-bold ${best ? "text-verified-ink" : "text-ink"}`}>
                      ₹{f.amount}
                    </p>
                  </div>
                );
              })}
              <p className="text-xs text-slate-600">{t("Total route fare")}: estimates from straight-line distance × 1.35. Actual fares vary with route, traffic and surge.</p>
            </section>
          ) : (
            <label className="card flex flex-wrap items-center gap-2 rounded-2xl p-4 text-sm text-slate-600">
              <span>Start from</span>
              <select value={r.home} onChange={(e) => r.setHome(e.target.value)} aria-label="Your PG or hostel area" className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-sm font-medium text-ink">
                <option value="">Choose your area to see fares…</option>
                {areaNames().map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Warm amber: the one money-saving tip on the page. */}
          <aside data-testid="walk-tip" className="flex items-start gap-3 rounded-2xl border border-[#D97706] bg-[#FEF3C7] p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#D97706] text-white">
              <Icon name="wallet" className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-extrabold text-amber-950">{itPark ? "Save ₹40 on Surge!" : "Skip the last-stretch surge"}</h2>
              <p className="text-sm font-semibold text-amber-950">Walk 400m from {transitName()} to main gate</p>
              <p className="mt-0.5 text-[13px] text-amber-900">
                {itPark ? `${itPark.company} is inside an IT park, where cabs and autos add a surge of about ₹40. Book from the main road or the station instead.` : "Cabs and autos booked from a venue gate often add a surge. Walk from the station, or book from the main road."}
              </p>
            </div>
          </aside>

          <ol aria-label="Sequence" className="card rounded-2xl px-4 py-1">
            {stops.map((s, i) => {
              const km = legs[i];
              return (
                <li key={s.id} className="flex items-start gap-3 border-b border-line py-3 last:border-0">
                  <span className="num mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-royal text-[11px] font-semibold text-white">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => openDrive(s.id)} className="num line-clamp-2 max-w-full break-words text-left text-sm font-semibold">
                      {time12(s.start)} · {s.company}
                    </button>
                    <p className="break-words text-xs text-slate-600">{s.area}</p>
                    {km !== null && (
                      <p className="num mt-0.5 text-xs text-slate-600">
                        ≈ {formatKm(km)} · {formatMinutes(travelMinutes(km) + buffer)} · {transitName()} ₹{metroFare(km)} · {rain ? `Auto ₹${autoFare(km)}` : `Rapido ₹${bikeFare(km)} · Auto ₹${autoFare(km)}`}
                        {rain && i === 0 && ` · Leave by ${time12(leaveBy(s.start, travelMinutes(km) + buffer))}`}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          <a href={mapsRouteUrl(stops, r.loc.point)} target="_blank" rel="noopener noreferrer" data-testid="maps-cta" className={`${btnAccent} min-h-12 w-full text-[15px]`}>
            Open Full Route in Maps →
          </a>
        </div>
      )}

      {tab === "start" && (
        <div className="grid gap-2">
          <div className={`card flex items-center justify-between gap-3 rounded-2xl p-3.5 ${rain ? "bg-tint!" : ""}`}>
            <div className="min-w-0">
              <p id="rain-label" className="text-sm font-bold">
                {t("Rain / Heavy Traffic Mode")}
              </p>
              <p id="rain-help" className="text-xs text-slate-600">
                {rain ? `+${RAIN_BUFFER_MIN} min on every hop. ${transitName()} first; leave earlier.` : `Adds +${RAIN_BUFFER_MIN} min per hop and puts ${transitName()} ahead of bike taxis.`}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={rain}
              aria-labelledby="rain-label"
              aria-describedby="rain-help"
              onClick={() => r.setRain(!rain)}
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${rain ? "bg-royal" : "bg-slate-300"}`}
            >
              <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${rain ? "left-[22px]" : "left-0.5"}`} />
            </button>
          </div>
          <label className="card flex flex-wrap items-center gap-2 rounded-2xl p-3.5 text-sm">
            <span className="font-bold">My PG / hostel area</span>
            <select value={r.home} onChange={(e) => r.setHome(e.target.value)} aria-label="Start area" className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-sm font-medium text-ink">
              <option value="">Not set</option>
              {areaNames().map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={r.locate} disabled={r.loc.status === "loading"} className={btnGhost}>
            <Icon name="locate" className="size-4" />
            {r.loc.status === "loading" ? "Locating…" : r.loc.point ? "Using my location" : t("Start from my location")}
          </button>
          {r.loc.status === "error" && (
            <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {r.loc.message}
            </p>
          )}
          <ArrivalPicker value={r.arrivalKey} onChange={r.setArrivalKey} />
        </div>
      )}

      {tab === "split" &&
        (r.day === 0 ? (
          <SplitShare stops={stops} totalKm={totalKm} />
        ) : (
          <p className="card rounded-2xl p-4 text-sm text-slate-600">The roommate split link is for today&rsquo;s route. Pick Today above, or come back on the day.</p>
        ))}
    </>
  );
}
