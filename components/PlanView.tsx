"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { transitName } from "@/lib/city";
import { calendarDay, relativeDay, timeWindow } from "@/lib/format";
import { formatKm } from "@/lib/geo";
import { EMPTY_IDS, KEYS, toggle, useHydrated, useStored } from "@/lib/hooks";
import { clock } from "@/lib/scheduler";
import type { Walkin } from "@/lib/types";
import { useT } from "@/lib/i18n";
import { Monogram, openDrive } from "./CardBits";
import { headerActions } from "@/lib/signals";
import { DayTimeline, SuggestedDay, useDayPlan } from "./DayPlan";
import { EditorialIllustration } from "./EditorialIllustration";
import { GateBanner } from "./Gate";
import { Icon } from "./icons";
import { DaySheet, downloadDayIcs } from "./MultiDay";
import { SharedRoute } from "./RouteExtras";
import { StatusControl, useTracker } from "./Tracker";
import { Chip, ChipRow, DayLabel, EmptyState, PageHeader, btnPrimary } from "./ui";
import { useRoute } from "./useRoute";

const linkBtn = "inline-flex min-h-10 items-center gap-1.5 text-[13px] font-semibold text-slate-600 hover:text-ink";

/** My Day: the saved drives in order, each with its status and reminder. The fare numbers live in Route & Fares. */
export function PlanView() {
  const t = useT();
  const route = useRoute();
  const { saved, setSaved, addStops, stopsAll, stops, days, day, setPickedDay, totalKm, fares } = route;
  const [packed, setPacked] = useStored<string[]>(KEYS.packed, EMPTY_IDS);
  const [dayId, setDayId] = useState<string | null>(null);
  const dayFor = stopsAll.find((w) => w.id === dayId);
  const { forget } = useTracker();
  const carry = useMemo(() => Array.from(new Set(stops.flatMap((s) => s.documents))), [stops]);

  const remove = (id: string) => {
    setSaved((list) => list.filter((x) => x !== id));
    forget(id);
  };

  if (stopsAll.length === 0) {
    return (
      <>
        <PageHeader title={t("My Day")} subtitle={t("Your saved walk-ins, in order.")} />
        <SharedRoute saved={saved} onAdd={addStops} />
        <SuggestedDay />
        <EmptyState
          title={t("Nothing saved yet")}
          body="Tap “+ My Day” on any walk-in. Valky orders your stops and totals the fare."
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
      <h1 className="sr-only">{t("My Day")}</h1>
      <DayBanner day={day} stops={stops} />
      <SharedRoute saved={saved} onAdd={addStops} />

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

      <div className="grid gap-4">
        <Schedule day={day} />
        {stops[0] && (
          <Link href={`/gatepass?drive=${stops[0].id}`} data-testid="open-gatepass" className={`${btnPrimary} sticky bottom-[5.75rem] z-10 w-full ring-[10px] ring-mist`}>
            Open Offline Drive Card →
          </Link>
        )}

        <h2 className="mt-1 text-base font-extrabold">Your drives</h2>
        <Link href="/route" className="card flex min-h-14 items-center gap-3 rounded-2xl px-3.5 py-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-tint text-royal">
            <Icon name="route" className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{t("Route & Fares")}</span>
            <span className="num block text-xs text-slate-600" data-testid="route-line">
              {stops.length} {stops.length === 1 ? "stop" : "stops"}
              {totalKm > 0 ? ` · ≈ ${formatKm(totalKm)} · ${transitName()} ₹${fares[0].amount}` : " · set your start to see fares"} · split · rain mode
            </span>
          </span>
          <Icon name="chevron" className="size-4 shrink-0 -rotate-90 text-slate-600" />
        </Link>

        <ol aria-label="Stops" className="grid gap-2">
          {stops.map((s, i) => (
            <motion.li key={s.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16 }} className="card rounded-2xl p-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-1.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-semibold text-white">{i + 1}</span>
                <Monogram name={s.company} className="size-10 text-sm" />
                <div className="min-w-0 flex-1">
                  <h3 className="text-[15px] font-bold leading-snug">
                    <button type="button" onClick={() => openDrive(s.id)} className="line-clamp-2 break-words text-left">
                      {s.role}
                    </button>
                  </h3>
                  <p className="break-words text-sm text-slate-700">{s.company}</p>
                  <p className="mt-0.5 text-[13px] text-slate-600">
                    <span className="font-medium text-ink">{timeWindow(s)}</span> · {s.area}
                  </p>
                </div>
              </div>

              <GateBanner walkin={s} className="mt-2.5" />
              <div className="mt-2.5">
                <StatusControl walkin={s} />
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 border-t border-line pt-1">
                <button type="button" onClick={() => openDrive(s.id)} className={linkBtn}>
                  <Icon name="chevron" className="size-4 -rotate-90" />
                  {t("Details")}
                </button>
                <button type="button" onClick={() => setDayId(s.id)} className={linkBtn}>
                  <Icon name="bell" className="size-4" />
                  {s.days && s.days > 1 ? "Day · Reminder · .ics" : "Reminder · .ics"}
                </button>
                <button type="button" onClick={() => remove(s.id)} className={`${linkBtn} ml-auto hover:text-red-600`}>
                  <Icon name="x" className="size-4" />
                  {t("Remove")}
                </button>
              </div>
            </motion.li>
          ))}
        </ol>

        <details className="card rounded-2xl px-3.5 py-1.5">
          <summary className="flex min-h-10 cursor-pointer items-center text-sm font-bold">
            {t("Carry list")} · {stops.length > 1 ? `${stops.length + 1} resume copies` : "2 resume copies"}
          </summary>
          <ul className="grid gap-1 pb-2">
            {carry.map((item) => {
              const done = packed.includes(item);
              return (
                <li key={item}>
                  <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-1 hover:bg-slate-50">
                    <input type="checkbox" checked={done} onChange={() => setPacked((p) => toggle(p, item))} className="size-5 accent-[var(--color-royal)]" />
                    <span className={`text-sm ${done ? "text-slate-600 line-through" : ""}`}>{item}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </details>
      </div>

      {dayFor && <DaySheet walkin={dayFor} saved onSave={() => {}} onClose={() => setDayId(null)} />}
    </>
  );
}

/** The scheduler's timeline for the day on screen, and one more drive that would fit. */
function Schedule({ day }: { day: number | null }) {
  const t = useT();
  const { plan, extra, addExtra } = useDayPlan();
  if (!plan || plan.day !== day) return null;
  return (
    <section aria-label={t("Day Scheduler")}>
      <DayTimeline plan={plan} />
      {extra && (
        <div data-testid="plan-extra" className="mb-2 mt-1 flex items-center gap-2 rounded-2xl bg-tint p-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-royal">{t("One more fits your day")}</p>
            <p className="line-clamp-2 break-words text-sm font-bold">{extra.walkin.company}</p>
            <p className="line-clamp-2 break-words text-xs text-slate-600">{extra.reasons.join(" · ")}</p>
          </div>
          <button type="button" onClick={addExtra} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-royal px-3 text-[13px] font-bold text-white">
            <Icon name="plus" className="size-4" />
            {t("Add")}
          </button>
        </div>
      )}
    </section>
  );
}

/** The indigo summary at the top of My Day: the date, how many drives, what travel will cost, and two quick exports. */
function DayBanner({ day, stops }: { day: number | null; stops: Walkin[] }) {
  const { plan } = useDayPlan();
  const [note, setNote] = useState<string | null>(null);
  const travel = plan && plan.day === day ? plan.travel : null;

  const share = async () => {
    const lines = (plan && plan.day === day ? plan.items : []).filter((i) => i.kind === "leave" || i.kind === "report").map((i) => `${clock(i.min)}  ${i.title}`);
    const text = [`My walk-in day (${relativeDay(day ?? 0)}):`, ...lines, travel !== null ? `Est. travel ₹${travel}` : "", "Planned with Valky"].filter(Boolean).join("\n");
    try {
      if (navigator.share) return void (await navigator.share({ title: "My Day", text }));
      await navigator.clipboard.writeText(text);
      setNote("Schedule copied. Paste it in any chat.");
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") setNote("Could not share from this phone.");
    }
  };
  const shareRef = useRef(share);
  shareRef.current = share;

  // Calendar and Share sit in the top bar, as on the design.
  useEffect(() => {
    const iconBtn = "flex size-10 shrink-0 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100";
    headerActions.set(
      <>
        <button
          type="button"
          data-testid="day-ics"
          aria-label="Add the day to my phone calendar (.ics)"
          title="Add to phone calendar (.ics)"
          onClick={() => {
            downloadDayIcs(stops);
            setNote("Calendar file downloaded. Open it to set the alarms.");
          }}
          className={iconBtn}
        >
          <Icon name="calendar" />
        </button>
        <button type="button" data-testid="day-share" aria-label="Share my schedule" title="Share" onClick={() => void shareRef.current()} className={iconBtn}>
          <Icon name="share" />
        </button>
      </>,
    );
    return () => headerActions.set(null);
  }, [stops]);

  return (
    <section data-testid="day-banner" aria-label="Day summary" className="mb-4 flex items-center overflow-hidden rounded-2xl bg-[#3b5bdb] bg-linear-to-r from-[#3b5bdb] via-[#3b5bdb] to-[#2f9aa0] pl-4 text-white shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
      <div className="min-w-0 flex-1 py-4">
        <p className="font-[family-name:var(--font-heading)] text-[21px] font-extrabold leading-tight tracking-tight">
          <BannerDate offset={day ?? 0} />
        </p>
        <p className="num mt-1 text-[13px] font-medium text-white/90">
          <span data-testid="banner-drives">
            {stops.length} {stops.length === 1 ? "Drive" : "Drives"}
          </span>{" "}
          • <span data-testid="banner-travel">{travel !== null ? `₹${travel}` : "Set area for"}</span> Est. Travel
        </p>
        {note && (
          <p role="status" className="mt-1.5 text-[13px] font-semibold">
            {note}
          </p>
        )}
      </div>
      <EditorialIllustration name="schedule-hero" width={92} className="mr-1 self-end" />
    </section>
  );
}

/** "Today · Thu, Dec 24", in white (the shared DayLabel greys its second half for light cards). */
function BannerDate({ offset }: { offset: number }) {
  const hydrated = useHydrated();
  return (
    <>
      {hydrated ? new Date(Date.now() + offset * 86_400_000).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }) : relativeDay(offset)}
    </>
  );
}
