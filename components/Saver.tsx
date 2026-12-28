"use client";

import { transitName } from "@/lib/city";
import { areaPoint } from "@/lib/areas";
import { relativeDay, time12 } from "@/lib/format";
import { formatKm, mapsPlaceUrl, metroFare, roadKm, type Point } from "@/lib/geo";
import { EMPTY_IDS, KEYS, useHydrated, useStored } from "@/lib/hooks";
import { arrivalByKey, nearestMetro } from "@/lib/hubs";
import { cityPlaces } from "@/lib/places";
import { useWalkins } from "@/lib/walkins";
import type { Walkin } from "@/lib/types";
import type { useSaver } from "./Ground";
import { useGatePasses } from "./WalkinExtras";

const PRINT_KM = 2.5;

const card = "rounded-2xl border border-white/40 p-4";
const label = "text-[11px] font-bold uppercase tracking-widest text-yellow-300";

/** Metro leg from where the candidate starts (arrival station or PG area) to the venue. */
function metroRoute(from: Point | null, w: Walkin) {
  const off = nearestMetro(w);
  const walk = `Get down at ${off.hub.name}, then ≈ ${formatKm(off.km)} to the venue.`;
  if (!from) return { line: walk, fare: null as number | null };
  const on = nearestMetro(from);
  if (on.hub.name === off.hub.name) return { line: `You are in the same ${off.hub.kind === "metro" ? "Metro" : "station"} area (${off.hub.name}). The venue is ≈ ${formatKm(roadKm(from, w))} away.`, fare: null };
  return { line: `Board at ${on.hub.name}. ${walk}`, fare: metroFare(roadKm(on.hub, off.hub)) };
}

/**
 * Low-battery survival view: no blur, no shadows, no animation, no network polling,
 * white on black. Shows only what gets the candidate through the gate: the drive card,
 * the Metro route and the nearest print shops. Everything here is read from the phone.
 */
export function SaverView({ saver }: { saver: ReturnType<typeof useSaver> }) {
  const walkins = useWalkins();
  const hydrated = useHydrated();
  const [saved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [home] = useStored<string>(KEYS.home, "");
  const [arrivalKey] = useStored<string>(KEYS.arrival, "");
  const { passes } = useGatePasses();

  const plan = walkins.filter((w) => saved.includes(w.id)).sort((a, b) => a.dayOffset - b.dayOffset || a.start.localeCompare(b.start));
  // The nearest day that has stops: today when there are any.
  const stops = plan.filter((w) => w.dayOffset === plan[0]?.dayOffset);
  const otherPasses = Object.values(passes).filter((p) => !stops.some((s) => s.id === p.id));
  const from: Point | null = arrivalByKey(arrivalKey) ?? areaPoint(home) ?? null;
  const fromName = arrivalByKey(arrivalKey)?.name ?? home;

  return (
    <main className="min-h-dvh bg-black px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))] text-white">
      <div className="mx-auto max-w-xl">
        <header className="flex items-center justify-between gap-3 border-b border-white/30 pb-3">
          <div>
            <h1 className="text-xl font-bold">Battery Saver</h1>
            <p className="text-sm text-white/80">
              {saver.level !== null ? `Battery ${saver.level}%. ` : ""}Only your drive card, {transitName()} route and print shops.
            </p>
          </div>
          <button type="button" onClick={saver.toggle} className="min-h-11 shrink-0 rounded-xl border-2 border-white px-4 text-sm font-bold">
            Exit
          </button>
        </header>

        {!hydrated ? null : stops.length === 0 && otherPasses.length === 0 ? (
          <p className={`${card} mt-4 text-[15px]`}>No drives in your Day Plan and no saved drive cards. Exit battery saver to add one.</p>
        ) : (
          <ol className="mt-4 grid gap-4">
            {stops.map((w, i) => {
              const pass = passes[w.id];
              const route = metroRoute(from, w);
              const prints = cityPlaces().filter((p) => p.kind === "print")
                .map((p) => ({ p, km: roadKm(w, p) }))
                .filter((x) => x.km <= PRINT_KM)
                .sort((a, b) => a.km - b.km)
                .slice(0, 2);
              return (
                <li key={w.id} className={card}>
                  <p className={label}>
                    Stop {i + 1} · {relativeDay(w.dayOffset)} · Drive card
                  </p>
                  <h2 className="mt-1 text-lg font-bold leading-snug">{w.company}</h2>
                  <p className="text-[15px] text-white/85">{w.role}</p>
                  <dl className="mt-2 grid grid-cols-[4.5rem_1fr] gap-x-2 gap-y-1 text-[15px]">
                    <dt className="text-white/70">Time</dt>
                    <dd className="font-semibold">
                      {time12(w.start)} to {time12(w.end)}
                    </dd>
                    <dt className="text-white/70">Ref</dt>
                    <dd className="font-semibold">{pass?.ref ?? w.ref}</dd>
                    <dt className="text-white/70">Ask for</dt>
                    <dd>{pass?.hr ?? w.hr}</dd>
                    <dt className="text-white/70">Report to</dt>
                    <dd>{pass?.floor ?? w.floor}</dd>
                    <dt className="text-white/70">Venue</dt>
                    <dd>
                      {w.venue}. {w.landmark}.
                    </dd>
                    <dt className="text-white/70">Carry</dt>
                    <dd>{w.documents.join(", ")}</dd>
                  </dl>

                  <p className={`${label} mt-4`}>{transitName()} route</p>
                  <p className="mt-1 text-[15px]">
                    {route.line}
                    {route.fare !== null && <strong className="font-bold"> Fare ≈ ₹{route.fare}.</strong>}
                  </p>
                  <p className="mt-1 text-sm text-white/70">
                    {from ? `From ${fromName}. ` : "Set your PG area or arrival station for the boarding station. "}Station positions are approximate; change lines where the station map says.
                  </p>
                  <a href={mapsPlaceUrl(w)} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center rounded-xl border-2 border-white px-4 text-sm font-bold">
                    Open venue in Maps
                  </a>

                  <p className={`${label} mt-4`}>Print shop</p>
                  {prints.length === 0 ? (
                    <p className="mt-1 text-[15px]">No print shop listed within {PRINT_KM} km. Print before you travel.</p>
                  ) : (
                    <ul className="mt-1 grid gap-1.5 text-[15px]">
                      {prints.map(({ p, km }) => (
                        <li key={p.id}>
                          <strong className="font-bold">{p.name}</strong> · ≈ {formatKm(km)} · {p.hours}
                          <span translate="no" className="block text-sm text-white/75">{p.detail}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
            {otherPasses.map((p) => (
              <li key={p.id} className={card}>
                <p className={label}>Saved drive card · {p.date}</p>
                <h2 className="mt-1 text-lg font-bold leading-snug">{p.company}</h2>
                <p className="text-[15px] text-white/85">
                  {time12(p.start)} to {time12(p.end)} · Ref {p.ref} · Ask for {p.hr}
                </p>
                <p className="mt-1 text-[15px]">
                  {p.floor}. {p.venue}. {p.landmark}.
                </p>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-5 text-sm text-white/70">Dim your screen and switch off mobile data when you do not need it. Everything on this page works offline.</p>
      </div>
    </main>
  );
}
