"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { cabFare, splitEach } from "@/lib/areas";
import { WALKINS } from "@/lib/data";
import { isExternalId } from "@/lib/external";
import { time12 } from "@/lib/format";
import { autoFare, formatKm, type Point } from "@/lib/geo";
import { KEYS, useStored } from "@/lib/hooks";
import { MISSED_ROUNDS, type MissedRound } from "@/lib/streams";
import { NEARBY_KM, activeDrivesNear, isoDate } from "@/lib/survival";
import { useWalkins } from "@/lib/walkins";
import { freshCheckIn } from "@/lib/gate";
import type { CheckIn, CrowdStatus, Walkin } from "@/lib/types";
import { useGate } from "./Gate";
import { Icon } from "./icons";
import { btnGhost, btnPrimary } from "./ui";

const smallBtn =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3 text-[13px] font-semibold text-ink transition hover:bg-white active:scale-[0.98] disabled:opacity-60";

function SplitRows({ km, people }: { km: number; people: number }) {
  const rows: [string, number][] = [
    ["Auto", autoFare(km)],
    ["Cab", cabFare(km)],
  ];
  return (
    <dl className="grid grid-cols-2 gap-2">
      {rows.map(([label, total]) => (
        <div key={label} className="rounded-2xl bg-slate-50 p-3 text-center">
          <dt className="text-xs font-semibold text-slate-600">{label} · ₹{total} total</dt>
          <dd className="mt-0.5 text-xl font-bold text-royal">₹{splitEach(total, people)}</dd>
          <dd className="text-[11px] text-slate-600">each, split {people} ways</dd>
        </div>
      ))}
    </dl>
  );
}

function PeopleToggle({ people, onChange }: { people: number; onChange: (n: number) => void }) {
  return (
    <div role="group" aria-label="How many are sharing the ride" className="grid grid-cols-2 rounded-2xl bg-slate-200/50 p-1">
      {[2, 3].map((n) => (
        <button key={n} type="button" aria-pressed={people === n} onClick={() => onChange(n)} className={`min-h-10 rounded-xl text-sm font-semibold transition ${people === n ? "bg-white text-ink shadow-sm" : "text-slate-600"}`}>
          {n} friends
        </button>
      ))}
    </div>
  );
}

/* ---------- Share & split ---------- */

/** Per-person cost of sharing an auto or cab for the day's route, and a link a roommate can open. */
export function SplitShare({ stops, totalKm }: { stops: Walkin[]; totalKm: number }) {
  const [people, setPeople] = useState(2);
  const [link, setLink] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const shareable = stops.filter((s) => !isExternalId(s.id));

  const share = async () => {
    const params = new URLSearchParams({ stops: shareable.map((s) => s.id).join("."), d: isoDate(new Date()), n: String(people) });
    if (totalKm > 0) params.set("km", totalKm.toFixed(1));
    const url = `${window.location.origin}/plan?${params.toString()}`;
    setLink(url);
    const text = `My walk-in route today: ${shareable.map((s) => s.company).join(" → ")}. Want to share the ride?`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Valky route", text, url });
        return setNote("Shared.");
      }
      await navigator.clipboard.writeText(url);
      setNote("Link copied. Paste it to your roommate.");
    } catch {
      setNote("Copy the link below and send it to your roommate.");
    }
  };

  return (
    <section aria-labelledby="split-heading" className="card rounded-xl p-4">
      <h2 id="split-heading" className="font-semibold">
        Split the ride
      </h2>
      <p className="mt-0.5 text-sm text-slate-600">Going with roommates? One auto or cab for the whole route, split evenly.</p>
      <div className="mt-3 grid gap-2">
        <PeopleToggle people={people} onChange={(n) => (setPeople(n), setLink(null), setNote(null))} />
        {totalKm > 0 ? (
          <>
            <SplitRows km={totalKm} people={people} />
            <p className="text-xs text-slate-600">For ≈ {formatKm(totalKm)} of road. Estimates without surge; agree the fare before you start.</p>
          </>
        ) : (
          <p className="rounded-2xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600">Add your start location above to see the per-person cost.</p>
        )}
        <button type="button" onClick={share} disabled={shareable.length === 0} className={`${btnPrimary} w-full`}>
          <Icon name="navigate" className="size-4" />
          Share &amp; Split Fare with Roommate
        </button>
        {shareable.length < stops.length && <p className="text-xs text-slate-600">Drives you pasted in stay on your phone, so they are not in the link.</p>}
        {note && (
          <p role="status" className="text-xs font-medium text-emerald-700">
            {note}
          </p>
        )}
        {link && <input readOnly value={link} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} className="w-full rounded-xl border border-line bg-white px-3 py-2 text-xs text-slate-600" />}
      </div>
    </section>
  );
}

type Shared = { ids: string[]; date: string; people: number; km: number | null };

/** Reads a roommate's link. Only known listing ids and sane numbers are accepted; anything else is ignored. */
function parseShared(search: string): Shared | null {
  const q = new URLSearchParams(search);
  const raw = q.get("stops");
  if (!raw) return null;
  const ids = [...new Set(raw.split(".").slice(0, 8))].filter((id) => WALKINS.some((w) => w.id === id));
  if (ids.length === 0) return null;
  const date = q.get("d") ?? "";
  const n = Number(q.get("n"));
  const km = Number(q.get("km"));
  return { ids, date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "", people: n === 3 ? 3 : 2, km: Number.isFinite(km) && km > 0 && km <= 200 ? km : null };
}

/** Shown when the plan is opened from a roommate's link. */
export function SharedRoute({ saved, onAdd }: { saved: string[]; onAdd: (ids: string[]) => void }) {
  const [shared, setShared] = useState<Shared | null>(null);
  // The address bar is only readable in the browser, after the first render.
  useEffect(() => setShared(parseShared(window.location.search)), []);
  if (!shared) return null;

  const close = () => {
    window.history.replaceState(null, "", "/plan");
    setShared(null);
  };
  const drives = shared.ids.map((id) => WALKINS.find((w) => w.id === id)!);
  const missing = shared.ids.filter((id) => !saved.includes(id));
  const stale = shared.date !== "" && shared.date !== isoDate(new Date());

  return (
    <section aria-label="Shared route" className="card mb-4 rounded-xl border-royal/25! p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-royal">A roommate shared their route</p>
      <p className="mt-1.5 text-[15px] font-medium leading-relaxed">
        {drives.map((w, i) => (
          <span key={w.id}>
            {i > 0 && <span className="text-slate-600"> → </span>}
            {w.company} <span className="text-slate-600">({time12(w.start)}, {w.area})</span>
          </span>
        ))}
      </p>
      {stale && <p className="mt-1 text-xs text-amber-700">This link was made on {shared.date}. Check the drives are still on before you plan around it.</p>}
      {shared.km !== null && (
        <div className="mt-3">
          <SplitRows km={shared.km} people={shared.people} />
          <p className="mt-1.5 text-xs text-slate-600">Their estimate for ≈ {formatKm(shared.km)} of road, without surge.</p>
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            onAdd(missing);
            close();
          }}
          disabled={missing.length === 0}
          className={btnPrimary}
        >
          <Icon name="plus" className="size-4" />
          {missing.length === 0 ? "Already in my plan" : `Add ${missing.length === 1 ? "this stop" : `these ${missing.length} stops`}`}
        </button>
        <button type="button" onClick={close} className={btnGhost}>
          Dismiss
        </button>
      </div>
    </section>
  );
}

/* ---------- "Didn't clear round 1?" ---------- */

const NO_CHECKINS: Record<string, CheckIn> = {};

/**
 * After an early-round rejection: a tip that takes a minute to apply, and the nearest
 * drive still taking walk-ins this afternoon, preferring one that does not list the same round.
 */
export function RoundPivot({ origin, fromLabel, excludeId, saved, onAdd }: { origin: Point | null; fromLabel: string; excludeId?: string; saved: string[]; onAdd: (id: string) => void }) {
  const walkins = useWalkins();
  const gate = useGate();
  const [checkins] = useStored<Record<string, CheckIn>>(KEYS.crowd, NO_CHECKINS);
  const [open, setOpen] = useState(false);
  /** The round picked and the moment it was picked. */
  const [picked, setPicked] = useState<{ round: MissedRound; at: Date } | null>(null);
  const round = MISSED_ROUNDS.find((r) => r.key === picked?.round);

  const result = useMemo(() => {
    if (!picked || !round || !origin) return null;
    const today = picked.at.toDateString();
    const crowdOf = (w: Walkin): CrowdStatus => freshCheckIn(checkins[w.id], today, picked.at.getTime())?.status ?? w.crowd;
    const open = activeDrivesNear(origin, walkins, picked.at, crowdOf, excludeId)
      .filter((x) => x.walkin.end > "12:00" && !gate.status.alerts[x.walkin.id] && !saved.includes(x.walkin.id))
      .map((x) => ({ ...x, sameRound: x.walkin.rounds.some((r) => round.matches.test(r)) }));
    const near = open.filter((x) => x.km <= NEARBY_KM).sort((a, b) => Number(a.sameRound) - Number(b.sameRound) || a.km - b.km);
    return { best: near[0] ?? null, beyond: open.find((x) => x.km > NEARBY_KM) ?? null };
  }, [picked, round, origin, walkins, checkins, gate.status, saved, excludeId]);

  return (
    <section aria-label="Round 1 recovery" className="card rounded-xl p-4">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className={`${btnGhost} w-full`}>
        <Icon name="sparkle" className="size-4" />
        Didn&rsquo;t Clear Round 1? Pivot Now
      </button>

      {open && (
        <div className="mt-3" aria-live="polite">
          <p className="mb-2 text-xs font-medium text-slate-600">Which round did you miss?</p>
          <div role="group" aria-label="Round missed" className="grid grid-cols-4 gap-1.5">
            {MISSED_ROUNDS.map((r) => (
              <button
                key={r.key}
                type="button"
                aria-pressed={picked?.round === r.key}
                onClick={() => setPicked({ round: r.key, at: new Date() })}
                className={`min-h-11 rounded-2xl px-1 text-[13px] font-semibold transition active:scale-[0.97] ${picked?.round === r.key ? "bg-ink text-white" : "bg-white text-slate-700"}`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {round && (
            <>
              <div className="mt-3 rounded-2xl bg-tint p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-royal">60-second fix · {round.label}</p>
                <ol className="mt-1.5 grid list-decimal gap-1 pl-5 text-sm leading-snug text-slate-700">
                  {round.tip.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ol>
                {round.practice && (
                  <Link href="/interview" className="mt-2 inline-flex min-h-10 items-center gap-1.5 text-[13px] font-semibold text-royal">
                    <Icon name="clock" className="size-4" />
                    Practise it in Queue Practice (Mock Interview tab)
                  </Link>
                )}
              </div>

              <p className="mb-1.5 mt-3 text-xs font-medium text-slate-600">Nearest walk-in still open this afternoon</p>
              {!origin || !result ? (
                <p className="rounded-2xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600">Tap &ldquo;Start from my location&rdquo; above so Valky knows where to search from.</p>
              ) : result.best ? (
                <div className="rounded-2xl border border-royal/25 bg-white p-3">
                  <p className="text-sm font-semibold">{result.best.walkin.company}</p>
                  <p className="text-xs text-slate-600">{result.best.walkin.role}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    <span className="font-semibold text-ink">≈ {formatKm(result.best.km)}</span> from {fromLabel} · open till {time12(result.best.walkin.end)} · {result.best.walkin.area}
                  </p>
                  <p className={`mt-1 text-xs ${result.best.sameRound ? "text-amber-700" : "text-emerald-700"}`}>
                    {result.best.walkin.rounds.length === 0
                      ? "Rounds not stated for this drive."
                      : result.best.sameRound
                        ? `Also lists a ${round.label} round (${result.best.walkin.rounds.join(" • ")}). Use the fix above first.`
                        : `No ${round.label} round listed: ${result.best.walkin.rounds.join(" • ")}.`}
                  </p>
                  <button type="button" onClick={() => onAdd(result.best!.walkin.id)} className={`${smallBtn} mt-2 w-full`}>
                    <Icon name="plus" className="size-4" />
                    Add to my route
                  </button>
                </div>
              ) : (
                <p className="rounded-2xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600">
                  No other drive within {NEARBY_KM} km of {fromLabel} is still taking walk-ins this afternoon.
                  {result.beyond && ` The nearest open one is ${result.beyond.walkin.company} in ${result.beyond.walkin.area}, about ${formatKm(result.beyond.km)} away.`}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
