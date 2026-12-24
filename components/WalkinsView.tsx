"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { BUDGETS, areaNames, areaPoint, dayCost, type Budget } from "@/lib/areas";
import { CITIES, FEATURED_AREAS, offDayOf, transitName, type CityKey } from "@/lib/city";
import { ROLE_TYPES } from "@/lib/data";
import { FIT_FILTERS, passesFit } from "@/lib/eligibility";
import { relativeDay, timeWindow } from "@/lib/format";
import { metroFare, roadKm } from "@/lib/geo";
import { EMPTY_IDS, KEYS, toggle, useHydrated, useStored } from "@/lib/hooks";
import { firstOffset, isMultiDay, runsOn } from "@/lib/multiday";
import { useT } from "@/lib/i18n";
import { EMPTY_RESUME, matchPercent } from "@/lib/review";
import { STREAMS, inStream, streamOf } from "@/lib/streams";
import { FLAG_THRESHOLD, cooldownFor, reportCount } from "@/lib/survival";
import { useCity, useWalkins } from "@/lib/walkins";
import type { AttendedHistory, Resume, RoleType, Walkin } from "@/lib/types";
import { Monogram, openDrive, VerifiedStamp } from "./CardBits";
import { Modal } from "./Auth";
import { useGate } from "./Gate";
import { Icon } from "./icons";
import { DaySheet } from "./MultiDay";
import { Chip, DayLabel, EmptyState, btnGhost, btnPrimary, inputCls } from "./ui";
import { NO_HISTORY } from "./WalkinExtras";

type DayFilter = "all" | "0" | "1";
type Timing = "" | "morning" | "afternoon";

/** Morning = any part of the window before 12:00. Afternoon = any part between 12:00 and 16:00. */
function inTiming(w: Walkin, timing: Timing) {
  if (timing === "morning") return w.start < "12:00";
  if (timing === "afternoon") return w.end > "12:00" && w.start < "16:00";
  return true;
}

type Option = [value: string, label: string];

/** One labelled dropdown in the filter sheet. */
function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Option[] }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>
      <select aria-label={label.split(" (")[0]} value={value} onChange={(e) => onChange(e.target.value)} className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm font-medium text-ink">
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function WalkinsView() {
  const WALKINS = useWalkins();
  const [city, setCity] = useCity();
  const [streamKey, setStreamKey] = useStored<string>(KEYS.stream, "");
  const stream = streamOf(streamKey);
  const [home, setHome] = useStored<string>(KEYS.home, "");
  const homePoint = areaPoint(home);
  const [saved, setSaved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [storedResume] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  const resume = useMemo(() => ({ ...EMPTY_RESUME, ...storedResume }), [storedResume]);
  const [history] = useStored<AttendedHistory>(KEYS.history, NO_HISTORY);
  const [reported] = useStored<string[]>(KEYS.reports, EMPTY_IDS);
  // Eligibility filters describe the candidate, not one search, so they are remembered.
  const [fit, setFit] = useStored<string[]>(KEYS.fit, EMPTY_IDS);
  const gate = useGate();
  const hydrated = useHydrated();

  const [query, setQuery] = useState("");
  const [day, setDay] = useState<DayFilter>("0");
  const [area, setArea] = useState("all");
  const [roleType, setRoleType] = useState<RoleType | "all">("all");
  const [timing, setTiming] = useState<Timing>("");
  const [budget, setBudget] = useState<Budget>(null);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  /** The multi-day drive whose day picker is open. */
  const [dayId, setDayId] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const t = useT();
  const dayFor = WALKINS.find((w) => w.id === dayId);
  /** The drive waiting for a "you attended this company recently" confirmation. */
  const [cooldownId, setCooldownId] = useState<string | null>(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WALKINS.filter((w) => {
      // A multi-day drive matches every day it runs on, whichever day the user picked.
      if (day !== "all" && !runsOn(w, Number(day))) return false;
      if (area !== "all" && w.area !== area) return false;
      // A role picked by hand wins over the stream preset.
      if (roleType !== "all" ? w.roleType !== roleType : !inStream(w, stream)) return false;
      if (budget !== null && homePoint && dayCost(homePoint, w).total >= budget) return false;
      if (!inTiming(w, timing)) return false;
      if (verifiedOnly && !w.verified) return false;
      if (!passesFit(w, fit)) return false;
      if (!q) return true;
      return [w.company, w.role, w.area, w.landmark].join(" ").toLowerCase().includes(q);
    }).sort((a, b) => Math.max(firstOffset(a), 0) - Math.max(firstOffset(b), 0) || a.start.localeCompare(b.start));
  }, [WALKINS, query, day, area, roleType, timing, verifiedOnly, stream, budget, homePoint, fit]);

  const filtered = Boolean(query) || day !== "all" || area !== "all" || roleType !== "all" || timing !== "" || verifiedOnly || stream !== null || budget !== null || fit.length > 0;
  const clear = () => {
    setQuery("");
    setDay("all");
    setArea("all");
    setRoleType("all");
    setTiming("");
    setVerifiedOnly(false);
    setStreamKey("");
    setBudget(null);
    setFit([]);
  };

  const cityOptions: Option[] = CITIES.map((c) => [c.key, c.label]);
  const dayOptions: Option[] = [["all", "Any day"], ["0", "Today"], ["1", "Tomorrow"]];
  const areaOptions: Option[] = [["all", "Any area"], ...FEATURED_AREAS[city].map((a) => [a, a] as Option)];
  const roleOptions: Option[] = [["all", "Any role"], ...(Object.entries(ROLE_TYPES) as Option[])];
  const budgetOptions: Option[] = [["", "Any budget"], ...BUDGETS.map((b) => [String(b), `Under ₹${b} a day`] as Option)];
  const streamOptions: Option[] = [["", "Any stream"], ...STREAMS.map((s) => [s.key, s.label] as Option)];
  const timeOptions: Option[] = [["", "Any time"], ["morning", "Morning (9–12)"], ["afternoon", "Afternoon (12–4)"]];
  const homeOptions: Option[] = [["", "Not set"], ...areaNames().map((a) => [a, a] as Option)];
  const setBudgetStr = (v: string) => setBudget(v ? (Number(v) as Budget) : null);

  const save = (w: Walkin) => {
    if (saved.includes(w.id)) return setSaved((s) => s.filter((id) => id !== w.id));
    if (cooldownFor(w, history, new Date()) && cooldownId !== w.id) return setCooldownId(w.id);
    setCooldownId(null);
    // Adding a multi-day drive first asks which day.
    if (isMultiDay(w)) return setDayId(w.id);
    setSaved((s) => toggle(s, w.id));
    // The next thing to do with a saved drive is plan how to get there.
    setJustSaved(w.company);
    window.clearTimeout(savedTimer.current);
    savedTimer.current = window.setTimeout(() => setJustSaved(null), 5000);
  };
  const [justSaved, setJustSaved] = useState<string | null>(null);
  const savedTimer = useRef(0);

  const activeCount = [area !== "all", roleType !== "all", timing !== "", verifiedOnly, stream !== null, budget !== null, fit.length > 0].filter(Boolean).length;

  return (
    <div>
      <h1 className="sr-only">{t("Walk-ins")}</h1>
      <div className="mb-2 flex gap-2">
        <label className="relative block min-w-0 flex-1">
          <span className="sr-only">Search walk-ins</span>
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-slate-600" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Search company, role or area")} className={`${inputCls} pl-10`} />
        </label>
        <button
          type="button"
          onClick={() => setSheet(true)}
          aria-haspopup="dialog"
          className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold ${activeCount ? "border-royal bg-tint text-royal" : "border-slate-300 bg-white text-slate-700"}`}
        >
          <Icon name="sliders" className="size-4" />
          {t("Filters")}
          {activeCount > 0 && <span className="rounded-full bg-royal px-1.5 text-[11px] leading-5 text-white">{activeCount}</span>}
        </button>
      </div>
      <p className="mb-2.5 text-[13px] text-slate-600" aria-live="polite" data-testid="feed-line">
        <span className="font-semibold text-ink">{day === "all" ? t("All days") : t(day === "0" ? "Today" : "Tomorrow")}</span> · {CITIES.find((c) => c.key === city)?.label} · {list.length} {list.length === 1 ? "walk-in" : "walk-ins"} · Sample listings
      </p>

      {list.length === 0 ? (
        <EmptyState
          title={t("No walk-ins match")}
          body={day === "all" ? "Try another area, or clear your filters." : "Nothing on this day. Open Filters and choose All days, or clear your filters."}
          action={
            filtered && (
              <button type="button" className={btnGhost} onClick={clear}>
                {t("Clear all")}
              </button>
            )
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-2">
          {list.map((w, i) => {
            const isSaved = saved.includes(w.id);
            const match = matchPercent(resume, w.skills);
            const warn: string | null = gate.status.alerts[w.id]
              ? "Candidate alert: gate reported closed"
              : reportCount(w, reported) >= FLAG_THRESHOLD
                ? "Flagged: fee reports"
                : hydrated && offDay(w)
                  ? "Weekend / Holiday Drive — Verify Before Traveling"
                  : null;
            return (
              <motion.li
                key={w.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, delay: Math.min(i, 8) * 0.02 }}
                className="card relative min-w-0 rounded-3xl p-3.5"
              >
                <div className="flex items-start gap-3">
                  <Monogram name={w.company} className="size-11 text-sm" />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[15px] font-bold leading-snug text-ink">
                      {/* The whole card opens the detail sheet; the button on the right sits above this layer. */}
                      <button type="button" onClick={() => openDrive(w.id)} className="max-w-full truncate text-left after:absolute after:inset-0 after:rounded-3xl">
                        {w.role}
                      </button>
                    </h2>
                    <p className="truncate text-sm text-slate-700">{w.company}</p>
                  </div>
                  <button
                    type="button"
                    aria-pressed={isSaved}
                    aria-label={isSaved ? `Remove ${w.company} from My Day` : `Add ${w.company} to My Day`}
                    title={isSaved ? t("Saved to My Day") : t("Save to My Day")}
                    onClick={() => save(w)}
                    className={`relative z-10 inline-flex min-h-10 shrink-0 items-center justify-center gap-1 rounded-full border px-3 text-[13px] font-bold ${isSaved ? "border-emerald-200 bg-emerald-50 text-verified-ink" : "border-royal bg-royal text-white"}`}
                  >
                    <Icon name={isSaved ? "check" : "plus"} className="size-4" />
                    {isSaved ? t("Saved") : t("My Day")}
                  </button>
                </div>

                {/* On its own line so the time slot is never cut short by the button. */}
                <p className="mt-2 flex items-center gap-1.5 truncate text-[13px] text-slate-600">
                  <Icon name="pin" className="size-3.5 shrink-0 text-slate-600" />
                  <span className="truncate">
                    {w.area} · {timeWindow(w)}
                    {day === "all" && (
                      <>
                        {" · "}
                        {relativeDay(w.dayOffset)}
                      </>
                    )}
                  </span>
                </p>
                <div className="mt-2 flex items-center gap-1.5">
                  {w.verified ? (
                    <Tag className="bg-emerald-50 text-verified-ink">
                      <Icon name="shield" className="size-3.5 shrink-0" />
                      {t(w.source === "direct" ? "Direct" : "Verified")}
                    </Tag>
                  ) : (
                    <Tag className="bg-amber-50 text-amber-800">
                      <Icon name="alert" className="size-3.5 shrink-0" />
                      {t("Unverified")}
                    </Tag>
                  )}
                  <Tag className={`num ml-auto ${homePoint ? "border border-emerald-200 bg-emerald-50 text-verified-ink" : "bg-tint text-royal"}`}>
                    <span data-testid="fare">{homePoint ? `${transitName()} ₹${metroFare(roadKm(homePoint, w))}` : t("Set area for fare")}</span>
                    {match !== null && (
                      <span className={`border-l border-emerald-200 pl-1.5 ${match >= 75 ? "text-verified-ink" : "text-slate-600"}`}>
                        {match}% match<span className="sr-only"> with your resume</span>
                      </span>
                    )}
                  </Tag>
                </div>
                <VerifiedStamp walkin={w} className="mt-2" />
                {warn && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-800">
                    <Icon name="alert" className="size-3.5 shrink-0" />
                    {warn}
                  </p>
                )}

                {cooldownId === w.id && !isSaved && (
                  <div role="alert" className="relative z-10 mt-2.5 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                    You attended {w.company} within the last 90 days. Most companies will not re-interview that soon, so this trip may be wasted.
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={() => setCooldownId(null)} className={`${btnGhost} min-h-9`}>
                        Skip it
                      </button>
                      <button type="button" onClick={() => save(w)} className={`${btnGhost} min-h-9`}>
                        Save anyway
                      </button>
                    </div>
                  </div>
                )}
              </motion.li>
            );
          })}
        </ul>
      )}

      <p className="mt-3 flex items-start gap-2 text-xs text-slate-600">
        <Icon name="alert" className="mt-0.5 size-4 shrink-0 text-amber-700" />
        <span>{t("Never pay to attend. Genuine walk-ins do not charge registration, training or deposit fees.")}</span>
      </p>

      {sheet && (
        <Modal title={t("Filters")} onClose={() => setSheet(false)}>
          <div className="grid grid-cols-2 gap-3" data-testid="filter-sheet">
            <FilterSelect label="Day" value={day} onChange={(v) => setDay(v as DayFilter)} options={[dayOptions[1], dayOptions[2], ["all", "All days"]]} />
            <FilterSelect label="Area" value={area} onChange={setArea} options={areaOptions} />
            <FilterSelect label="Role" value={roleType} onChange={(v) => setRoleType(v as RoleType | "all")} options={roleOptions} />
            <FilterSelect label="Budget" value={budget === null ? "" : String(budget)} onChange={setBudgetStr} options={budgetOptions} />
            <fieldset className="col-span-2">
              <legend className="mb-1 text-xs font-semibold text-slate-600">Eligibility</legend>
              <div className="flex flex-wrap gap-1.5">
                {FIT_FILTERS.map((f) => (
                  <Chip key={f.key} active={fit.includes(f.key)} onClick={() => setFit((l) => toggle(l, f.key))}>
                    {f.label}
                  </Chip>
                ))}
              </div>
            </fieldset>
            <div className="col-span-2">
              <FilterSelect label="My area (for fares and budget)" value={home} onChange={setHome} options={homeOptions} />
            </div>
            <details className="col-span-2">
              <summary className="flex min-h-9 cursor-pointer items-center text-[13px] font-semibold text-slate-600">More: city, stream, time, verified only</summary>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <FilterSelect label="City" value={city} onChange={(v) => setCity(v as CityKey)} options={cityOptions} />
                <FilterSelect label="Stream" value={streamKey} onChange={setStreamKey} options={streamOptions} />
                <FilterSelect label="Time" value={timing} onChange={(v) => setTiming(v as Timing)} options={timeOptions} />
                <label className="flex min-h-10 cursor-pointer items-center gap-2 self-end text-sm font-medium">
                  <input type="checkbox" checked={verifiedOnly} onChange={() => setVerifiedOnly((v) => !v)} className="size-4 accent-[var(--color-royal)]" />
                  Verified only
                </label>
              </div>
            </details>
            {(fit.includes("gap") || fit.includes("cutoff")) && <p className="col-span-2 text-xs text-slate-600">Strict drives are hidden. Where a listing does not state its rule, open it and check Eligibility.</p>}
            {budget !== null && (
              <p className="col-span-2 text-xs text-slate-600">
                {homePoint ? `Day cost = ${transitName()} there and back from ${home} + ₹10 prints. Estimates.` : "Choose “My area” to filter by day cost."}
              </p>
            )}
            <button type="button" onClick={clear} disabled={!filtered} className={btnGhost}>
              {t("Clear all")}
            </button>
            <button type="button" onClick={() => setSheet(false)} className={btnPrimary}>
              {t("Show walk-ins")} ({list.length})
            </button>
          </div>
        </Modal>
      )}

      <AnimatePresence>
        {justSaved && (
          <motion.div
            role="status"
            data-testid="next-toast"
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="bar fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] z-40 mx-auto flex w-[calc(100%-1.5rem)] max-w-[26.5rem] items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 text-[13px]"
          >
            <Icon name="check" className="size-4 shrink-0 text-verified-ink" />
            <span className="min-w-0 flex-1 truncate font-semibold">{justSaved} saved to My Day</span>
            <Link href="/route" className="inline-flex min-h-9 shrink-0 items-center rounded-full bg-royal px-3.5 font-bold text-white">
              Plan route →
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      {dayFor && <DaySheet walkin={dayFor} saved={saved.includes(dayFor.id)} onSave={() => setSaved((s) => (s.includes(dayFor.id) ? s : [...s, dayFor.id]))} onClose={() => setDayId(null)} />}
    </div>
  );
}

function Tag({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`inline-flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums leading-snug ${className}`}>{children}</span>;
}

/** Whether the day the user would attend falls on a weekend or a fixed public holiday. */
function offDay(w: Pick<Walkin, "dayOffset">) {
  const now = new Date();
  return offDayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + w.dayOffset)) !== null;
}
