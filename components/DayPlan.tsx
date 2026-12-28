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
import { EMPTY_RESUME } from "@/lib/review";
import type { Resume } from "@/lib/types";
import { NO_PREFS, type ReminderPrefs } from "@/lib/reminders";
import { buildDayPlan, clock, suggestDrives, suggestExtra, type DayPlan, type PlanItem, type PlanKind, type Suggestion } from "@/lib/scheduler";
import { streamOf } from "@/lib/streams";
import type { AttendedHistory } from "@/lib/types";
import { useWalkins } from "@/lib/walkins";
import { Badge, badgeColor } from "./art";
import { openDrive } from "./CardBits";
import { Icon, type IconName } from "./icons";
import { useReadiness } from "./DayProgressTracker";
import { EditorialIllustration } from "./EditorialIllustration";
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

function Row({ item, compact = false, last = false, feeFree = false }: { item: PlanItem; compact?: boolean; last?: boolean; feeFree?: boolean }) {
  const k = KIND[item.kind];
  const report = item.kind === "report";
  const body = compact ? (
    <>
      <span className="num w-[4.1rem] shrink-0 pt-0.5 text-right text-[12px] font-bold text-ink">{clock(item.min)}</span>
      <span className={`relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full ${k.tone}`}>
        <Icon name={k.icon} className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 break-words text-[13px] font-bold leading-tight">{item.title}</span>
        <span className="line-clamp-2 block break-words text-xs leading-snug text-slate-600">{item.detail}</span>
      </span>
    </>
  ) : (
    <>
      <span className="relative flex w-11 shrink-0 flex-col items-center self-stretch">
        <span className="relative z-10 shrink-0 rounded-full">
          <Badge kind={item.kind} size={44} />
        </span>
        {!last && <span aria-hidden="true" className="mt-0.5 w-0.5 flex-1 rounded-full opacity-40" style={{ background: badgeColor(item.kind) }} />}
      </span>
      <span className={`mb-3 min-w-0 flex-1 ${report ? "card rounded-2xl px-3.5 py-3" : "pt-0.5"}`}>
        <span className="num block text-[13px] font-bold" style={{ color: TIME_INK[item.kind] }}>
          {clock(item.min)}
        </span>
        <span className="line-clamp-2 block break-words text-[15px] font-bold leading-snug text-ink">{item.title}</span>
        <span className="block text-[13px] leading-snug text-slate-600">{item.detail}</span>
        {report && feeFree && (
          <span data-testid="fee-free-pill" className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-verified-ink">
            <Icon name="check" className="size-3.5" />
            Fee Free • Verified
          </span>
        )}
        {item.warn && <span className="mt-1.5 block rounded-lg bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800">{item.warn}</span>}
      </span>
    </>
  );
  const cls = `flex w-full items-start text-left ${compact ? "gap-2.5 py-1" : "gap-3"}`;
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

/** Time labels take the badge's colour, darkened where the badge colour is too light to read. */
const TIME_INK: Record<PlanKind, string> = { ready: "#b45309", leave: "#0f766e", travel: "#0f766e", report: "#3b5bdb", meal: "#c2410c", home: "#6d5bd0" };

/** The full schedule: one badge per step on a connected line, report stops as cards. */
export function DayTimeline({ plan }: { plan: DayPlan }) {
  const all = useWalkins("all");
  const verified = useMemo(() => new Set(all.filter((w) => w.verified).map((w) => w.id)), [all]);
  return (
    <ol data-testid="schedule" aria-label="Day schedule">
      {plan.items.map((item, i) => (
        <motion.li key={`${item.kind}-${item.min}-${i}`} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03, duration: 0.18 }}>
          <Row item={item} last={i === plan.items.length - 1} feeFree={Boolean(item.walkinId && verified.has(item.walkinId))} />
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
  const { hydrated, mode, plan } = useDayPlan();
  const { steps } = useReadiness();
  const [resume] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  const has = hydrated && plan !== null;
  const first = resume.name.trim().split(/\s+/)[0] ?? "";
  const hour = hydrated ? new Date().getHours() : 9;
  const greet = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
  const n = plan?.drives.length ?? 0;
  // "Verified" is only said when every drive in the plan is; a suggested plan says so.
  const kind = !plan ? "" : mode === "suggested" ? "Suggested " : plan.drives.every((w) => w.verified) ? "Verified " : "";
  const summary = plan ? `${n} ${kind}${n === 1 ? "Drive" : "Drives"}${plan.travel !== null ? ` • ₹${plan.travel} Est. ${plan.day === 0 ? "Today" : "Travel"}` : ""}` : "Pick a walk-in and Valky plans your day";
  const lastDone = steps.findLastIndex((s) => s.done);

  return (
    <section data-testid="day-plan" data-mode={has ? mode : "none"} aria-label={t("Day Scheduler")} className="relative overflow-hidden rounded-2xl bg-[#3b5bdb] bg-linear-to-br from-[#3b5bdb] to-[#5f5fe0] text-white shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
      <span aria-hidden="true" className="absolute -bottom-10 -right-6 size-44 rounded-full bg-white/10" />
      <EditorialIllustration name="schedule-hero" width={118} className="absolute bottom-0 right-2" />
      <div className="relative max-w-[66%] py-4 pl-4">
        <h1 className="text-[21px] font-extrabold leading-tight tracking-tight" suppressHydrationWarning>
          {first ? `${greet}, ${first}` : greet}
        </h1>
        <p data-testid="spend" className="num mt-1 text-[13px] font-medium text-white/90">
          {has ? summary : t("Pick a walk-in and Valky plans your day")}
        </p>

        <ol data-testid="readiness" aria-label="Today's Readiness" className="relative mt-4 grid grid-cols-4">
          <span aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-[5px] h-0.5 rounded-full bg-white/30" />
          <span aria-hidden="true" className="absolute left-[12.5%] top-[5px] h-0.5 rounded-full bg-white" style={{ width: `${(Math.max(lastDone, 0) / 3) * 75}%` }} />
          {steps.map((s, i) => (
            <li key={s.label} data-done={s.done} className="relative">
              <Link href={s.href} className="flex flex-col items-center gap-1.5 text-center">
                <span className={`size-3 rounded-full ${s.done ? "bg-white" : "bg-[#9fb0ee]"}`} />
                <span className="flex items-center text-[11px] font-medium leading-tight text-white/90">
                  {t(s.label === "Drive Card" ? "Pass" : s.label)}
                  {i < 3 && (
                    <span aria-hidden="true" className="absolute right-0 translate-x-1/2 text-[9px] text-white/70">
                      →
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ol>

        <Link href={has ? "/plan" : "/walkins"} data-testid="hero-cta" className="mt-4 inline-flex min-h-10 items-center justify-center rounded-full bg-linear-to-r from-[#f97316] to-[#ea580c] px-4 text-[13.5px] font-bold text-white shadow-sm">
          {has ? "Full Schedule →" : "Browse Walk-ins →"}
        </Link>
      </div>
    </section>
  );
}

/** My Day with nothing saved: the suggested day, why each drive was picked, and one tap to take it. */
export function SuggestedDay() {
  const t = useT();
  const { mode, plan, picks, accept, originLabel } = useDayPlan();
  if (mode !== "suggested" || !plan) return null;
  return (
    <section data-testid="suggested-day" aria-label="Suggested day" className="card mb-4 rounded-2xl p-4">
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
