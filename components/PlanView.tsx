"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { WALKINS } from "@/lib/data";
import { time12, timeWindow } from "@/lib/format";
import {
  AUTO_RATE,
  BIKE_RATE,
  autoFare,
  bikeFare,
  bookRideUrl,
  formatKm,
  formatMinutes,
  mapsPlaceUrl,
  mapsRouteUrl,
  metroFare,
  orderStops,
  roadKm,
  travelMinutes,
  type Point,
} from "@/lib/geo";
import { EMPTY_IDS, KEYS, toggle, useStored } from "@/lib/hooks";
import { Icon } from "./icons";
import { Chip, ChipRow, DayLabel, EmptyState, PageHeader, btnGhost, btnPrimary } from "./ui";
import { VerifyBadge } from "./WalkinsView";

type LocState = { status: "idle" | "loading" | "error"; point: Point | null; message?: string };

const smallBtn =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/70 px-3 text-[13px] font-semibold text-ink transition hover:bg-white active:scale-[0.98]";

export function PlanView() {
  const [saved, setSaved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [packed, setPacked] = useStored<string[]>(KEYS.packed, EMPTY_IDS);
  const [pickedDay, setPickedDay] = useState<number | null>(null);
  const [loc, setLoc] = useState<LocState>({ status: "idle", point: null });

  const stopsAll = useMemo(() => WALKINS.filter((w) => saved.includes(w.id)), [saved]);
  const days = useMemo(() => Array.from(new Set(stopsAll.map((w) => w.dayOffset))).sort((a, b) => a - b), [stopsAll]);
  // Defaults to the earliest day with stops, which is today whenever today has any.
  const day = pickedDay !== null && days.includes(pickedDay) ? pickedDay : (days[0] ?? null);

  const stops = useMemo(
    () => orderStops(stopsAll.filter((w) => w.dayOffset === day), loc.point),
    [stopsAll, day, loc.point],
  );

  /** Road distance into each stop; null when there is nothing to measure from. */
  const legs = useMemo(() => {
    let prev: Point | null = loc.point;
    return stops.map((s) => {
      const km = prev ? roadKm(prev, s) : null;
      prev = s;
      return km;
    });
  }, [stops, loc.point]);

  const measured = legs.filter((km): km is number => km !== null);
  const totalKm = measured.reduce((sum, km) => sum + km, 0);
  const totalMin = measured.reduce((sum, km) => sum + travelMinutes(km), 0);
  const fares = [
    { key: "metro", label: "Metro", amount: measured.reduce((sum, km) => sum + metroFare(km), 0), basis: "₹15–₹60 per ride" },
    { key: "bike", label: "Bike Taxi", amount: bikeFare(totalKm), basis: `₹${BIKE_RATE}/km` },
    { key: "auto", label: "Auto", amount: autoFare(totalKm), basis: `₹${AUTO_RATE}/km` },
  ];
  const cheapest = Math.min(...fares.map((f) => f.amount));
  const carry = useMemo(() => Array.from(new Set(stops.flatMap((s) => s.documents))), [stops]);

  const locate = () => {
    if (!("geolocation" in navigator)) {
      setLoc({ status: "error", point: null, message: "Location is not available on this device." });
      return;
    }
    setLoc((l) => ({ ...l, status: "loading" }));
    navigator.geolocation.getCurrentPosition(
      (pos) => setLoc({ status: "idle", point: { lat: pos.coords.latitude, lng: pos.coords.longitude } }),
      () => setLoc({ status: "error", point: null, message: "Could not get your location. Check the permission and try again." }),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  if (stopsAll.length === 0) {
    return (
      <>
        <PageHeader title="Route Plan" subtitle="Your interview day, stop by stop." />
        <EmptyState
          title="No stops yet"
          body="Add walk-ins to your day plan and Valky will order them and estimate distance and fares."
          action={
            <Link href="/" className={btnPrimary}>
              Browse walk-ins
            </Link>
          }
        />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Route Plan" subtitle="Your interview day, stop by stop." />

      {days.length > 1 && (
        <div className="mb-4">
          <ChipRow label="Day">
            {days.map((d) => (
              <Chip key={d} active={d === day} onClick={() => setPickedDay(d)}>
                <DayLabel offset={d} />
              </Chip>
            ))}
          </ChipRow>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="grid gap-4">
          {/* Route at a glance */}
          <section aria-label="Route summary" className="glass rounded-3xl p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              {stops.length} {stops.length === 1 ? "stop" : "stops"} · <DayLabel offset={day ?? 0} />
            </p>
            <p className="mt-1.5 text-[15px] font-medium leading-relaxed">
              {stops.map((s, i) => (
                <span key={s.id}>
                  {i > 0 && <span className="text-slate-400"> → </span>}
                  <span className="text-slate-500">Stop {i + 1}:</span> {time12(s.start)} {s.area}
                </span>
              ))}
            </p>
            <p className="mt-1 text-xs text-slate-400">Sorted by reporting time, then by shortest hop.</p>

            {totalKm > 0 ? (
              <>
                <p className="mt-4 text-sm text-slate-600">
                  <span className="text-lg font-bold text-ink">≈ {formatKm(totalKm)}</span> total ·{" "}
                  {formatMinutes(totalMin)} on the road
                </p>
                <dl className="mt-3 grid grid-cols-3 gap-2">
                  {fares.map((f) => {
                    const best = f.amount === cheapest;
                    return (
                      <div
                        key={f.key}
                        className={`rounded-2xl p-3 text-center ${best ? "bg-royal/10 ring-1 ring-royal/25" : "bg-white/60"}`}
                      >
                        <dt className="text-xs font-semibold text-slate-500">{f.label}</dt>
                        <dd className={`mt-0.5 text-xl font-bold ${best ? "text-royal" : ""}`}>₹{f.amount}</dd>
                        <dd className="text-[11px] leading-tight text-slate-400">{f.basis}</dd>
                      </div>
                    );
                  })}
                </dl>
                <p className="mt-2 text-xs text-slate-400">
                  Estimates from straight-line distance × 1.35. Actual fares vary with route, traffic and surge.
                </p>
              </>
            ) : (
              <p className="mt-4 rounded-2xl bg-white/60 px-3 py-2.5 text-sm text-slate-600">
                Add your start location to see distance and fares.
              </p>
            )}

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <a href={mapsRouteUrl(stops, loc.point)} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
                <Icon name="navigate" className="size-4" />
                Open in Google Maps
              </a>
              <button type="button" onClick={locate} disabled={loc.status === "loading"} className={btnGhost}>
                <Icon name="locate" className="size-4" />
                {loc.status === "loading" ? "Locating…" : loc.point ? "Using my location" : "Start from my location"}
              </button>
            </div>
            {loc.status === "error" && (
              <p role="alert" className="mt-3 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
                {loc.message}
              </p>
            )}
          </section>

          {/* Stops */}
          <section aria-label="Stops" className="glass rounded-3xl p-4">
            <ol className="relative">
              {stops.map((s, i) => {
                const km = legs[i];
                return (
                  <li key={s.id} className="relative pb-6 pl-11 last:pb-0">
                    {i < stops.length - 1 && <span aria-hidden="true" className="absolute left-[15px] top-8 h-full w-px bg-slate-200" />}
                    <span className="absolute left-0 top-0 flex size-8 items-center justify-center rounded-full bg-royal text-sm font-semibold text-white">
                      {i + 1}
                    </span>
                    {km !== null && (
                      <p className="mb-1.5 text-xs font-medium text-slate-500">
                        ≈ {formatKm(km)} · {formatMinutes(travelMinutes(km))} from {i === 0 ? "your location" : "previous stop"} ·
                        Metro ₹{metroFare(km)} · Bike ₹{bikeFare(km)} · Auto ₹{autoFare(km)}
                      </p>
                    )}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-semibold leading-snug">{s.company}</h2>
                        <p className="text-sm text-slate-500">{s.role}</p>
                      </div>
                      <VerifyBadge verified={s.verified} source={s.source} />
                    </div>
                    <p className="mt-1.5 text-sm text-slate-600">
                      <span className="font-medium text-ink">{timeWindow(s)}</span>
                      <span className="text-slate-400"> · </span>
                      {s.area} · {s.landmark}
                    </p>

                    {s.itPark && (
                      <p className="mt-2.5 flex items-start gap-2 rounded-2xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
                        <Icon name="sparkle" className="mt-0.5 size-4 shrink-0" />
                        <span>
                          <strong className="font-semibold">Smart Fare Saver Tip:</strong> This venue is inside an IT park. Walk
                          about 400 m to the main road or Metro station to save ₹35–₹50 on surge fares.
                        </span>
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <a href={mapsPlaceUrl(s)} target="_blank" rel="noopener noreferrer" className={smallBtn}>
                        <Icon name="navigate" className="size-4" />
                        Open in Google Maps
                      </a>
                      <a href={bookRideUrl(s, s.company)} target="_blank" rel="noopener noreferrer" className={smallBtn}>
                        <Icon name="car" className="size-4" />
                        Book Ride
                      </a>
                      <button
                        type="button"
                        onClick={() => setSaved((list) => list.filter((id) => id !== s.id))}
                        className="inline-flex min-h-10 items-center gap-1 px-1 text-[13px] font-medium text-slate-500 hover:text-red-600"
                      >
                        <Icon name="x" className="size-4" />
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>

        <section aria-labelledby="carry-heading" className="glass rounded-3xl p-4">
          <h2 id="carry-heading" className="font-semibold">
            Carry today
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            {stops.length > 1 ? `Print ${stops.length + 1} copies of your resume.` : "Print 2 copies of your resume."}
          </p>
          <ul className="mt-3 grid gap-1">
            {carry.map((item) => {
              const done = packed.includes(item);
              return (
                <li key={item}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-2 hover:bg-white/70">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => setPacked((p) => toggle(p, item))}
                      className="size-5 rounded-md accent-[#1D4ED8]"
                    />
                    <span className={`text-sm ${done ? "text-slate-400 line-through" : ""}`}>{item}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <Link href="/resume" className={`${btnGhost} mt-3 w-full`}>
            <Icon name="printer" className="size-4" />
            Print resume
          </Link>
        </section>
      </div>
    </>
  );
}
