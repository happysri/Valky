"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { areaPoint } from "@/lib/areas";
import { metroFare, orderStops, roadKm, type Point } from "@/lib/geo";
import { EMPTY_IDS, KEYS, useHydrated, useStored } from "@/lib/hooks";
import { arrivalByKey } from "@/lib/hubs";
import { useT } from "@/lib/i18n";
import { resumeReady } from "@/lib/referral";
import { EMPTY_RESUME } from "@/lib/review";
import { useWalkins } from "@/lib/walkins";
import type { Resume } from "@/lib/types";
import { useAuth } from "./Auth";
import { Icon } from "./icons";
import { useGatePasses } from "./WalkinExtras";

/** Two resume copies at a nearby shop. */
const PRINT_COST = 10;

/**
 * "Today's Readiness": the four things to have done before leaving as milestones on one
 * line, what today is likely to cost, and the resume credits in hand.
 */
export function DayProgressTracker() {
  const t = useT();
  const auth = useAuth();
  const hydrated = useHydrated();
  const walkins = useWalkins("all");
  const [saved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [resume] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  const [home] = useStored<string>(KEYS.home, "");
  const [arrivalKey] = useStored<string>(KEYS.arrival, "");
  const { passes } = useGatePasses();

  const picked = walkins.filter((w) => saved.includes(w.id));
  const today = picked.filter((w) => w.dayOffset === 0);
  const origin: Point | null = arrivalByKey(arrivalKey) ?? areaPoint(home) ?? null;

  // Pocket spend: Metro along today's route and back to where the day started, plus prints.
  // Metro is the estimate because a city bus on the same route is usually cheaper.
  let spend: number | null = null;
  if (hydrated && origin && today.length > 0) {
    const stops = orderStops(today, origin);
    let prev: Point = origin;
    let travel = 0;
    for (const s of stops) {
      travel += metroFare(roadKm(prev, s));
      prev = s;
    }
    spend = travel + metroFare(roadKm(prev, origin)) + PRINT_COST;
  }

  const steps = [
    { label: "Resume", href: "/resume", done: resumeReady({ ...EMPTY_RESUME, ...resume }) },
    { label: "Drives", href: "/walkins", done: picked.length > 0 },
    // A route needs both ends: at least one drive and somewhere to start from.
    { label: "Route", href: "/route", done: picked.length > 0 && origin !== null },
    { label: "Gate Pass", href: "/gatepass", done: picked.some((w) => passes[w.id]) },
  ].map((s) => ({ ...s, done: hydrated && s.done }));
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <section aria-label={t("Today's Readiness")} className="glass rounded-3xl p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-[15px] font-bold leading-none">
          {t("Today's Readiness")} <span className="font-sans text-sm font-medium text-slate-500">{doneCount}/4</span>
        </h1>
        {auth.status === "user" ? (
          <button type="button" onClick={auth.openUpgrade} data-testid="credits" className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-verified">
            {auth.credits} {t(auth.credits === 1 ? "credit" : "credits")}
          </button>
        ) : auth.status === "anon" ? (
          <button type="button" onClick={auth.openAuth} data-testid="credits" className="shrink-0 rounded-full bg-royal/10 px-2.5 py-1 text-xs font-semibold text-royal">
            {t("Sign in")} · 1 {t("credit")}
          </button>
        ) : (
          <span data-testid="credits" className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
            {t("Demo mode")}
          </span>
        )}
      </div>

      <ol className="relative mt-3 grid grid-cols-4">
        {/* The single line the milestones sit on, and the part of it already covered. */}
        <span aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-3.5 h-0.5 -translate-y-1/2 rounded-full bg-line" />
        <motion.span
          aria-hidden="true"
          className="absolute left-[12.5%] top-3.5 h-0.5 -translate-y-1/2 rounded-full bg-royal"
          initial={false}
          animate={{ width: `${(Math.max(steps.findLastIndex((s) => s.done), 0) / 3) * 75}%` }}
          transition={{ duration: 0.4, ease: "easeOut" }}
        />
        {steps.map((s, i) => (
          <li key={s.label} data-done={s.done} className="relative">
            <Link href={s.href} className="flex flex-col items-center gap-1 text-center">
              <span
                className={`flex size-7 items-center justify-center rounded-full border-2 text-[11px] font-bold transition-colors ${
                  s.done ? "border-royal bg-royal text-white" : "border-slate-300 bg-white text-slate-400"
                }`}
              >
                {s.done ? <Icon name="check" className="size-3.5" /> : i + 1}
              </span>
              <span className={`text-[11px] font-medium leading-tight ${s.done ? "text-ink" : "text-slate-500"}`}>{t(s.label)}</span>
            </Link>
          </li>
        ))}
      </ol>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5">
        <p data-testid="spend" className="flex min-w-0 items-center gap-1.5 text-[13px] text-slate-600">
          <Icon name="wallet" className="size-4 shrink-0 text-verified" />
          {spend !== null ? (
            <span className="truncate">
              <strong className="text-[15px] font-bold tabular-nums text-ink">₹{spend}</strong> {t("est. today")}
            </span>
          ) : (
            <span className="truncate">{hydrated && today.length > 0 ? t("Set your area for spend") : `₹0 ${t("est. today")}`}</span>
          )}
        </p>
        <Link href="/plan" className="inline-flex min-h-8 shrink-0 items-center text-[13px] font-semibold text-royal">
          {t("My Day")} →
        </Link>
      </div>
    </section>
  );
}
