"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { areaPoint } from "@/lib/areas";
import { metroFare, roadKm, type Point } from "@/lib/geo";
import { planOrder } from "@/lib/scheduler";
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

/** The four readiness milestones and today's pocket spend, shared by Home and Profile. */
export function useReadiness() {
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
    const stops = planOrder(today, origin);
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
    { label: "Drive Card", href: "/gatepass", done: picked.some((w) => passes[w.id]) },
  ].map((s) => ({ ...s, done: hydrated && s.done }));
  const doneCount = steps.filter((s) => s.done).length;
  return { steps, doneCount, spend, today, hydrated };
}

/** The resume credits in hand (or the way to get the first one). */
export function CreditsPill() {
  const t = useT();
  const auth = useAuth();
  if (auth.status === "user") {
    return (
      <button type="button" onClick={auth.openUpgrade} data-testid="credits" className="num shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-verified-ink">
        {auth.credits} {t(auth.credits === 1 ? "credit" : "credits")}
      </button>
    );
  }
  if (auth.status === "anon") {
    return (
      <button type="button" onClick={auth.openAuth} data-testid="credits" className="shrink-0 rounded-full bg-tint px-2.5 py-1 text-xs font-semibold text-royal">
        {t("Sign in")} · 1 {t("credit")}
      </button>
    );
  }
  return null;
}

/** "Today's Readiness": the four things to have done before leaving, as milestones on one line. */
export function ReadinessSteps() {
  const t = useT();
  const { steps, doneCount } = useReadiness();
  return (
    <div data-testid="readiness">
      <p className="text-[13px] font-semibold text-slate-600">
        {t("Today's Readiness")} <span className="num font-bold text-ink">{doneCount}/4</span>
      </p>
      <ol className="relative mt-2.5 grid grid-cols-4">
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
            <Link href={s.href} className="flex flex-col items-center gap-1.5 text-center">
              <span className={`num flex size-7 items-center justify-center rounded-full border-2 text-[11px] font-bold transition-colors ${s.done ? "border-royal bg-royal text-white" : "border-slate-300 bg-white text-slate-600"}`}>
                {s.done ? <Icon name="check" className="size-3.5" /> : i + 1}
              </span>
              <span className={`text-[11px] font-medium leading-tight ${s.done ? "text-ink" : "text-slate-600"}`}>{t(s.label)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
