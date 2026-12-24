"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useMemo } from "react";
import { areaPoint } from "@/lib/areas";
import { transitName } from "@/lib/city";
import type { Point } from "@/lib/geo";
import { EMPTY_IDS, KEYS, useHydrated, useStored } from "@/lib/hooks";
import { arrivalByKey } from "@/lib/hubs";
import { useT } from "@/lib/i18n";
import { NO_PREFS, type ReminderPrefs } from "@/lib/reminders";
import { buildDayPlan, clock, suggestDrives, suggestExtra, type DayPlan, type PlanItem, type PlanKind, type Suggestion } from "@/lib/scheduler";
import { streamOf } from "@/lib/streams";
import type { AttendedHistory } from "@/lib/types";
import { useWalkins } from "@/lib/walkins";
import { openDrive } from "./CardBits";
import { Icon, type IconName } from "./icons";
import { CreditsPill, ReadinessSteps } from "./DayProgressTracker";
import { askNotifyPermission } from "./Notify";
import { DayLabel, btnAccent, btnPrimary } from "./ui";

const NO_HISTORY: AttendedHistory = {};

const KIND: Record<PlanKind, { icon: IconName; tone: string }> = {
  // Colour says what kind of step it is: green to prepare and finish, indigo to move, solid indigo to report, amber to eat.
  ready: { icon: "check", tone: "bg-emerald-100 text-verified-ink" },
  leave: { icon: "navigate", tone: "bg-tint text-royal" },
  travel: { icon: "route", tone: "bg-tint text-royal" },
  report: { icon: "briefcase", tone: "bg-royal text-white" },
  meal: { icon: "food", tone: "bg-amber-100 text-amber-800" },
  home: { icon: "home", tone: "bg-emerald-100 text-verified-ink" },
};

/**
 * The day plan for this student: built from the drives saved in My Day, or, when nothing
 * is saved yet, from the drives Valky would pick for them.
 */
export function useDayPlan() {
  const hydrated = useHydrated();
  const city = useWalkins();
  const all = useWalkins("all");
  const [saved, setSaved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [home] = useStored<string>(KEYS.home, "");
  const [arrivalKey] = useStored<string>(KEYS.arrival, "");
  const [streamKey] = useStored<string>(KEYS.stream, "");
  const [history] = useStored<AttendedHistory>(KEYS.history, NO_HISTORY);
  const [myReports] = useStored<string[]>(KEYS.reports, EMPTY_IDS);
  const [rain] = useStored<boolean>(KEYS.rain, false);
  const [prefs, setPrefs] = useStored<ReminderPrefs>(KEYS.reminders, NO_PREFS);

  const arrival = arrivalByKey(arrivalKey);
  const homePoint = areaPoint(home);
  const origin: Point | null = useMemo(() => arrival ?? homePoint ?? null, [arrival, homePoint]);
  const originLabel = arrival ? arrival.name : home;

  return useMemo(() => {
    const opts = { originLabel, transit: transitName(), rain };
    const empty = { hydrated, mode: "none" as const, plan: null as DayPlan | null, picks: [] as Suggestion[], extra: null as Suggestion | null, origin, originLabel, accept: () => {}, addExtra: () => {} };
    if (!hydrated) return empty;

    const remind = (ids: string[]) => {
      const next = { ...prefs };
      for (const id of ids) next[id] = { night: true, morning: true, ...next[id] };
      setPrefs(next);
      void askNotifyPermission();
    };
    const input = { walkins: city, saved, origin, stream: streamOf(streamKey), history, now: new Date(), myReports };

    const planned = all.filter((w) => saved.includes(w.id) && w.dayOffset >= 0);
    if (planned.length > 0) {
      const day = Math.min(...planned.map((w) => w.dayOffset));
      const todays = planned.filter((w) => w.dayOffset === day);
      const extra = suggestExtra(input, todays);
      return {
        ...empty,
        mode: "saved" as const,
        plan: buildDayPlan(todays, origin, opts),
        extra,
        addExtra: () => {
          if (!extra) return;
          setSaved((list) => (list.includes(extra.walkin.id) ? list : [...list, extra.walkin.id]));
          remind([extra.walkin.id]);
        },
      };
    }

    const picks = suggestDrives(input);
    if (picks.length === 0) return empty;
    return {
      ...empty,
      mode: "suggested" as const,
      plan: buildDayPlan(picks.map((p) => p.walkin), origin, opts),
      picks,
      accept: () => {
        const ids = picks.map((p) => p.walkin.id);
        setSaved((list) => [...list, ...ids.filter((id) => !list.includes(id))]);
        remind(ids);
      },
    };
  }, [hydrated, city, all, saved, origin, originLabel, streamKey, history, myReports, rain, prefs, setPrefs, setSaved]);
}

function Row({ item, compact = false }: { item: PlanItem; compact?: boolean }) {
  const k = KIND[item.kind];
  const body = (
    <>
      <span className={`num w-[4.1rem] shrink-0 pt-0.5 text-[12px] font-bold text-ink ${compact ? "text-right" : "text-left"}`}>{clock(item.min)}</span>
      <span className={`relative z-10 flex shrink-0 items-center justify-center rounded-full ${compact ? "size-6" : "size-8"} ${k.tone}`}>
        <Icon name={k.icon} className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`line-clamp-2 break-words font-bold leading-tight ${compact ? "text-[13px]" : "text-sm"}`}>{item.title}</span>
        <span className={`block text-xs leading-snug text-slate-600 ${compact ? "line-clamp-2 break-words" : ""}`}>{item.detail}</span>
        {!compact && item.warn && <span className="mt-1 block rounded-lg bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800">{item.warn}</span>}
      </span>
    </>
  );
  const cls = `flex w-full items-start gap-2.5 text-left ${compact ? "py-1" : "py-2.5"}`;
  if (item.walkinId) {
    const id = item.walkinId;
    return (
      <button type="button" onClick={() => openDrive(id)} className={cls}>
        {body}
      </button>
    );
  }
  return (
    <Link href={item.href} className={cls}>
      {body}
    </Link>
  );
}

/** The full schedule, one row per step, on a single spine. */
export function DayTimeline({ plan }: { plan: DayPlan }) {
  return (
    <ol data-testid="schedule" aria-label="Day schedule" className="relative">
      <span aria-hidden="true" className="absolute bottom-5 left-[5.55rem] top-5 w-0.5 rounded-full bg-line" />
      {plan.items.map((item, i) => (
        <motion.li key={`${item.kind}-${item.min}-${i}`} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03, duration: 0.18 }}>
          <Row item={item} />
        </motion.li>
      ))}
    </ol>
  );
}

/**
 * Home's one hero card: today's readiness and the day plan together. With drives saved it
 * shows the next steps of the day; with none it shows the day Valky would plan.
 */
export function HomeHero() {
  const t = useT();
  const { hydrated, mode, plan, picks, accept } = useDayPlan();
  const has = hydrated && plan !== null;

  // Home shows the steps that carry a decision: when to leave and where to report.
  const key = plan ? plan.items.filter((i) => i.kind === "leave" || i.kind === "report" || i.kind === "travel").slice(0, 3) : [];
  const rows = key.length >= 2 ? key : (plan?.items.slice(0, 3) ?? []);

  return (
    <section data-testid="day-plan" data-mode={has ? mode : "none"} aria-label={t("Day Scheduler")} className="card rounded-3xl p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold tracking-tight">{t(!has ? "Plan my day" : mode === "suggested" ? "Your day, planned" : "Your day plan")}</h1>
          <p className="text-[13px] text-slate-600">{has ? <DayLabel offset={plan.day} /> : t("Pick a walk-in and Valky builds the schedule.")}</p>
        </div>
        <CreditsPill />
      </div>

      <div className="mt-4 border-t border-line pt-4">
        <ReadinessSteps />
      </div>

      {has && (
        <div className="mt-4 rounded-2xl border border-line bg-mist px-2 py-1.5">
          {rows.map((item, i) => (
            <Row key={`${item.kind}-${i}`} item={item} compact />
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {has && (
          <p data-testid="spend" className="num min-w-0 flex-1 basis-full text-[13px] font-medium text-slate-600 min-[400px]:basis-0">
            <span>
              {plan.drives.length} {plan.drives.length === 1 ? "drive" : "drives"}
            </span>
            {plan.spend !== null ? (
              <>
                {" · "}
                <strong className="font-bold text-ink">≈ ₹{plan.spend}</strong> {t("for the day")}
              </>
            ) : (
              ` · ${t("set your area for fares")}`
            )}
          </p>
        )}
        {has && mode === "suggested" && (
          <button type="button" onClick={accept} data-testid="plan-accept" className={`${btnPrimary} min-h-10 px-4 text-[13px]`}>
            <Icon name="check" className="size-4" />
            {t("Use this plan")}
          </button>
        )}
        <Link href={has ? "/plan" : "/walkins"} data-testid="hero-cta" className={`${btnAccent} min-h-10 px-4 text-[13px] ${has ? "" : "w-full"}`}>
          {t(has ? "Full schedule" : "Browse walk-ins")} →
        </Link>
      </div>
      {has && mode === "suggested" && <span className="sr-only">Suggested: {picks.map((p) => p.walkin.company).join(", ")}</span>}
    </section>
  );
}

/** My Day with nothing saved: the suggested day, why each drive was picked, and one tap to take it. */
export function SuggestedDay() {
  const t = useT();
  const { mode, plan, picks, accept, originLabel } = useDayPlan();
  if (mode !== "suggested" || !plan) return null;
  return (
    <section data-testid="suggested-day" aria-label="Suggested day" className="card mb-4 rounded-3xl p-4">
      <div className="flex items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-royal text-white">
          <Icon name="sparkle" className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-extrabold leading-tight">{t("Suggested for you")}</h2>
          <p className="text-xs text-slate-600">
            <DayLabel offset={plan.day} /> · {originLabel ? `from ${originLabel}` : "set your area for exact times"}
          </p>
        </div>
      </div>
      <ul className="mt-2.5 grid gap-1.5">
        {picks.map((p) => (
          <li key={p.walkin.id}>
            <button type="button" onClick={() => openDrive(p.walkin.id)} className="w-full rounded-2xl border border-line bg-mist px-3 py-2 text-left">
              <span className="line-clamp-2 break-words text-sm font-bold">
                {p.walkin.company} · <span className="font-medium text-slate-600">{p.walkin.role}</span>
              </span>
              <span className="line-clamp-2 break-words text-xs text-slate-600">{p.reasons.join(" · ") || "Open today"}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-2.5 border-t border-line pt-2">
        <DayTimeline plan={plan} />
      </div>
      <button type="button" onClick={accept} data-testid="plan-accept" className={`${btnPrimary} mt-3 min-h-12 w-full text-[15px]`}>
        <Icon name="check" className="size-5" />
        {t("Use this plan")}
      </button>
      <p className="mt-1.5 text-center text-xs text-slate-600">Adds these drives to My Day and switches their reminders on.</p>
    </section>
  );
}
