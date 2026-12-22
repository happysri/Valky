"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { AREAS, CITY, ROLE_TYPES, WALKINS } from "@/lib/data";
import { calendarDay, relativeDay, timeWindow } from "@/lib/format";
import { mapsPlaceUrl } from "@/lib/geo";
import { EMPTY_IDS, KEYS, toggle, useStored } from "@/lib/hooks";
import { EMPTY_RESUME, matchPercent } from "@/lib/review";
import type { CheckIn, CrowdStatus, Resume, RoleType, Walkin } from "@/lib/types";
import { Icon } from "./icons";
import { DayLabel, EmptyState, btnGhost, btnPrimary, inputCls } from "./ui";

type DayFilter = "all" | 0 | 1;
type Timing = "morning" | "afternoon" | null;

const NO_CHECKINS: Record<string, CheckIn> = {};
const todayKey = () => new Date().toDateString();

const CROWD: Record<CrowdStatus, { label: string; pill: string; dot: string }> = {
  active: { label: "Active", pill: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  heavy: { label: "Heavy Crowd", pill: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
  closed: { label: "Gate Closed", pill: "bg-red-50 text-red-700", dot: "bg-red-500" },
};

/** Morning = any part of the window before 12:00. Afternoon = any part between 12:00 and 16:00. */
function inTiming(w: Walkin, timing: Timing) {
  if (timing === "morning") return w.start < "12:00";
  if (timing === "afternoon") return w.end > "12:00" && w.start < "16:00";
  return true;
}

export function WalkinsView() {
  const [saved, setSaved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [checkins, setCheckins] = useStored<Record<string, CheckIn>>(KEYS.crowd, NO_CHECKINS);
  const [storedResume] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  const resume = useMemo(() => ({ ...EMPTY_RESUME, ...storedResume }), [storedResume]);

  const [query, setQuery] = useState("");
  const [day, setDay] = useState<DayFilter>("all");
  const [area, setArea] = useState<string>("all");
  const [roleType, setRoleType] = useState<RoleType | "all">("all");
  const [timing, setTiming] = useState<Timing>(null);
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WALKINS.filter((w) => {
      if (day !== "all" && w.dayOffset !== day) return false;
      if (area !== "all" && w.area !== area) return false;
      if (roleType !== "all" && w.roleType !== roleType) return false;
      if (!inTiming(w, timing)) return false;
      if (verifiedOnly && !w.verified) return false;
      if (!q) return true;
      return [w.company, w.role, w.area, w.landmark].join(" ").toLowerCase().includes(q);
    }).sort((a, b) => a.dayOffset - b.dayOffset || a.start.localeCompare(b.start));
  }, [query, day, area, roleType, timing, verifiedOnly]);

  const filtered = Boolean(query) || day !== "all" || area !== "all" || roleType !== "all" || timing !== null || verifiedOnly;
  const clear = () => {
    setQuery("");
    setDay("all");
    setArea("all");
    setRoleType("all");
    setTiming(null);
    setVerifiedOnly(false);
  };

  return (
    <>
      <header className="mb-4">
        <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-royal">
          <Icon name="pin" className="size-4" />
          {CITY}
        </p>
        <h1 className="mt-1 text-[26px] font-bold leading-tight tracking-tight">Today&rsquo;s Verified Walk-ins</h1>
      </header>

      <label className="relative mb-3 block">
        <span className="sr-only">Search walk-ins</span>
        <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 z-10 size-5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search company, role or area"
          className={`${inputCls} glass pl-12`}
        />
      </label>

      <div className="mb-4 grid gap-2">
        <FilterRow
          label="Day"
          value={day}
          onChange={setDay}
          options={[
            ["all", "All"],
            [0, "Today"],
            [1, "Tomorrow"],
          ]}
        />
        <FilterRow label="Area" value={area} onChange={setArea} options={[["all", "All"], ...AREAS.map((a) => [a, a] as [string, string])]} />
        <FilterRow
          label="Role"
          value={roleType}
          onChange={setRoleType}
          options={[["all", "All"], ...(Object.entries(ROLE_TYPES) as [RoleType, string][])]}
        />
        <FilterRow
          label="Time"
          value={timing}
          // Tapping the active timing again clears it.
          onChange={(v) => setTiming((t) => (t === v ? null : v))}
          options={[
            ["morning", "Morning (9–12)"],
            ["afternoon", "Afternoon (12–4)"],
          ]}
        />
      </div>

      <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
        <p className="text-xs text-slate-500" aria-live="polite">
          {list.length} {list.length === 1 ? "walk-in" : "walk-ins"} · Sample listings
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={verifiedOnly}
          onClick={() => setVerifiedOnly((v) => !v)}
          className="inline-flex min-h-11 items-center gap-2.5 text-sm font-medium text-slate-700"
        >
          Verified only
          <span className={`relative h-7 w-12 rounded-full transition ${verifiedOnly ? "bg-royal" : "bg-slate-300"}`}>
            <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${verifiedOnly ? "left-[22px]" : "left-0.5"}`} />
          </span>
        </button>
      </div>

      {list.length === 0 ? (
        <EmptyState
          title="No walk-ins match"
          body="Try another area or day, or clear your filters."
          action={
            filtered && (
              <button type="button" className={btnGhost} onClick={clear}>
                Clear filters
              </button>
            )
          }
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((w) => {
            const mine = checkins[w.id];
            const fresh = mine && mine.day === todayKey() ? mine : null;
            return (
              <WalkinCard
                key={w.id}
                walkin={w}
                match={matchPercent(resume, w.skills)}
                saved={saved.includes(w.id)}
                crowd={fresh?.status ?? w.crowd}
                checkedIn={Boolean(fresh)}
                onToggleSave={() => setSaved((s) => toggle(s, w.id))}
                onCheckIn={(status) => setCheckins((c) => ({ ...c, [w.id]: { status, day: todayKey() } }))}
              />
            );
          })}
        </ul>
      )}

      <p className="glass mt-5 flex items-start gap-3 rounded-3xl p-4 text-sm text-slate-600">
        <Icon name="alert" className="mt-0.5 size-5 shrink-0 text-amber-600" />
        <span>
          <strong className="font-semibold text-ink">Never pay to attend.</strong> Genuine walk-ins do not charge
          registration, training or deposit fees.
        </span>
      </p>
    </>
  );
}

/* ---------- Filters ---------- */

function FilterRow<T extends string | number | null>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: [T, string][];
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-9 shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</span>
      <div role="group" aria-label={label} className="-mr-4 flex flex-1 gap-1.5 overflow-x-auto pr-4 [scrollbar-width:none] lg:mr-0 lg:flex-wrap lg:pr-0">
        {options.map(([v, text]) => {
          const active = v === value;
          return (
            <button
              key={String(v)}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(v)}
              className={`min-h-10 shrink-0 rounded-full px-3.5 text-sm font-medium transition active:scale-[0.97] ${
                active ? "bg-ink text-white" : "border border-white/60 bg-white/70 text-slate-600 hover:bg-white"
              }`}
            >
              {text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Card ---------- */

const MONOGRAM_TONES = [
  "bg-blue-100 text-blue-800",
  "bg-violet-100 text-violet-800",
  "bg-emerald-100 text-emerald-800",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-800",
  "bg-cyan-100 text-cyan-800",
];

function Monogram({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  const tone = MONOGRAM_TONES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % MONOGRAM_TONES.length];
  return (
    <span aria-hidden="true" className={`flex size-12 shrink-0 items-center justify-center rounded-2xl text-base font-bold ${tone}`}>
      {initials}
    </span>
  );
}

function Pill({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}>{children}</span>;
}

export function VerifyBadge({ verified, source }: { verified: boolean; source?: Walkin["source"] }) {
  if (!verified) {
    return (
      <Pill className="bg-amber-50 text-amber-700">
        <Icon name="alert" className="size-3.5" />
        Unverified
      </Pill>
    );
  }
  return (
    <Pill className={source === "direct" ? "bg-royal/10 text-royal" : "bg-emerald-50 text-emerald-700"}>
      <Icon name="shield" className="size-3.5" />
      {source === "direct" ? "Direct Company" : source === "drive" ? "Verified Drive" : "Verified"}
    </Pill>
  );
}

function MatchBadge({ match }: { match: number | null }) {
  if (match === null) {
    return (
      <Link href="/resume" className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 text-xs font-semibold text-slate-600">
        <Icon name="file" className="size-3.5" />
        Add resume
      </Link>
    );
  }
  const tone = match >= 75 ? "bg-emerald-50 text-emerald-700" : match >= 40 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600";
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${tone}`}>
      {match}%<span className="font-semibold"> match</span>
      <span className="sr-only"> with your resume</span>
    </span>
  );
}

function shareText(w: Walkin) {
  const lines = [
    `*${w.role}*`,
    w.company,
    "",
    `🗓 ${relativeDay(w.dayOffset)}, ${calendarDay(w.dayOffset)} · ${timeWindow(w)}`,
    `📍 ${w.area} · ${w.landmark}`,
    `💼 ${w.salary} · ${w.eligibility}`,
    w.verified
      ? `✅ ${w.source === "direct" ? "Direct Company walk-in" : "Verified Drive"}`
      : "⚠️ Unverified. Confirm before you travel.",
    `🗺 ${mapsPlaceUrl(w)}`,
    "",
    "Shared via *Valky* · Walk • Verify • Print • Travel",
  ];
  return lines.join("\n");
}

async function shareCard(w: Walkin) {
  const text = shareText(w);
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ text });
      return;
    } catch (error) {
      // The user closed the share sheet: nothing more to do.
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
}

function WalkinCard({
  walkin: w,
  match,
  saved,
  crowd,
  checkedIn,
  onToggleSave,
  onCheckIn,
}: {
  walkin: Walkin;
  match: number | null;
  saved: boolean;
  crowd: CrowdStatus;
  checkedIn: boolean;
  onToggleSave: () => void;
  onCheckIn: (status: CrowdStatus) => void;
}) {
  const [picking, setPicking] = useState(false);
  const isToday = w.dayOffset === 0;
  const c = CROWD[crowd];

  return (
    <li className="glass flex flex-col rounded-3xl p-4">
      <div className="flex items-start gap-3">
        <Monogram name={w.company} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-semibold leading-snug">{w.company}</h2>
          <p className="text-sm leading-snug text-slate-500">{w.role}</p>
        </div>
        <MatchBadge match={match} />
      </div>

      <dl className="mt-3 grid gap-1.5 text-sm text-slate-600">
        <div className="flex items-center gap-2">
          <Icon name="clock" className="size-4 shrink-0 text-slate-400" />
          <dt className="sr-only">Time slot</dt>
          <dd>
            <span className="font-medium text-ink">{timeWindow(w)}</span>
            <span className="text-slate-400"> · </span>
            <DayLabel offset={w.dayOffset} />
          </dd>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="pin" className="size-4 shrink-0 text-slate-400" />
          <dt className="sr-only">Where</dt>
          <dd className="truncate">
            <span className="font-medium text-ink">{w.area}</span>
            <span className="text-slate-400"> · </span>
            {w.landmark}
          </dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <VerifyBadge verified={w.verified} source={w.source} />
        {isToday ? (
          <Pill className={c.pill}>
            <span className={`size-1.5 rounded-full ${c.dot}`} />
            {c.label}
            {checkedIn && <span className="font-medium opacity-70">· you</span>}
          </Pill>
        ) : (
          <Pill className="bg-slate-100 text-slate-600">Upcoming</Pill>
        )}
      </div>

      <div className="mt-4 grid gap-2">
        <button
          type="button"
          onClick={onToggleSave}
          aria-pressed={saved}
          className={saved ? `${btnGhost} border-royal/30 bg-royal/10 text-royal hover:bg-royal/15` : btnPrimary}
        >
          <Icon name={saved ? "check" : "plus"} className="size-4" />
          {saved ? "In Day Plan" : "Add to Day Plan"}
        </button>

        {picking ? (
          <div role="group" aria-label={`Crowd status at ${w.company}`} className="grid grid-cols-3 gap-2">
            {(Object.keys(CROWD) as CrowdStatus[]).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => {
                  onCheckIn(status);
                  setPicking(false);
                }}
                className={`min-h-11 rounded-2xl px-1 text-[13px] font-semibold transition active:scale-[0.97] ${CROWD[status].pill}`}
              >
                {CROWD[status].label}
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPicking(true)}
              disabled={!isToday}
              title={isToday ? undefined : "Check-in opens on the day of the walk-in"}
              className={btnGhost}
            >
              <Icon name="locate" className="size-4" />
              Live Check-in
            </button>
            <button type="button" onClick={() => shareCard(w)} className={btnGhost}>
              <Icon name="navigate" className="size-4" />
              Share Card
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
