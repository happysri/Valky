"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useMemo, useState } from "react";
import { transitName } from "@/lib/city";
import { timeWindow } from "@/lib/format";
import { formatKm } from "@/lib/geo";
import { EMPTY_IDS, KEYS, toggle, useStored } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { Monogram, openDrive } from "./CardBits";
import { GateBanner } from "./Gate";
import { Icon } from "./icons";
import { DaySheet } from "./MultiDay";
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
      <PageHeader title={t("My Day")} subtitle={t("Your saved walk-ins, in order.")} />
      <SharedRoute saved={saved} onAdd={addStops} />

      {days.length > 1 && (
        <div className="mb-3">
          <ChipRow label="Day">
            {days.map((d) => (
              <Chip key={d} active={d === day} onClick={() => setPickedDay(d)}>
                <DayLabel offset={d} />
              </Chip>
            ))}
          </ChipRow>
        </div>
      )}

      <div className="grid gap-2">
        <Link href="/route" className="glass flex min-h-14 items-center gap-3 rounded-2xl px-3.5 py-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-transit">
            <Icon name="route" className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">{t("Route & Fares")}</span>
            <span className="block truncate text-xs text-slate-500" data-testid="route-line">
              {stops.length} {stops.length === 1 ? "stop" : "stops"}
              {totalKm > 0 ? ` · ≈ ${formatKm(totalKm)} · ${transitName()} ₹${fares[0].amount}` : " · set your start to see fares"} · split · rain mode
            </span>
          </span>
          <Icon name="chevron" className="size-4 shrink-0 -rotate-90 text-slate-400" />
        </Link>

        <ol aria-label="Stops" className="grid gap-2">
          {stops.map((s, i) => (
            <motion.li key={s.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16 }} className="glass rounded-2xl p-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-1.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-semibold text-white">{i + 1}</span>
                <Monogram name={s.company} className="size-10 text-sm" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-[15px] font-bold leading-snug">
                    <button type="button" onClick={() => openDrive(s.id)} className="text-left">
                      {s.role}
                    </button>
                  </h2>
                  <p className="truncate text-sm text-slate-700">{s.company}</p>
                  <p className="mt-0.5 text-[13px] text-slate-500">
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

        <details className="glass rounded-2xl px-3.5 py-1.5">
          <summary className="flex min-h-10 cursor-pointer items-center text-sm font-bold">
            {t("Carry list")} · {stops.length > 1 ? `${stops.length + 1} resume copies` : "2 resume copies"}
          </summary>
          <ul className="grid gap-1 pb-2">
            {carry.map((item) => {
              const done = packed.includes(item);
              return (
                <li key={item}>
                  <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-1 hover:bg-slate-50">
                    <input type="checkbox" checked={done} onChange={() => setPacked((p) => toggle(p, item))} className="size-5 accent-[#1E40AF]" />
                    <span className={`text-sm ${done ? "text-slate-400 line-through" : ""}`}>{item}</span>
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
