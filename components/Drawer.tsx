"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { areaNames, areaPoint } from "@/lib/areas";
import { transitName } from "@/lib/city";
import { fitSummary, hasUnstated } from "@/lib/eligibility";
import { timeWindow } from "@/lib/format";
import { clockTime, freshCheckIn } from "@/lib/gate";
import { AUTO_RATE, BIKE_RATE, autoFare, bikeFare, bookRideUrl, formatKm, formatMinutes, mapsPlaceUrl, metroFare, roadKm, travelMinutes } from "@/lib/geo";
import { EMPTY_IDS, KEYS, toggle, useHydrated, useStored } from "@/lib/hooks";
import { HELD_NOTE } from "@/lib/reports";
import { arrivalByKey } from "@/lib/hubs";
import { useT } from "@/lib/i18n";
import { isMultiDay, megaLabel } from "@/lib/multiday";
import { FOOD_MAX_PRICE, PRINT_MAX_RATE, cityPlaces } from "@/lib/places";
import { EMPTY_RESUME, basicReview, isResumeEmpty, matchPercent } from "@/lib/review";
import { cooldownFor, reportCount } from "@/lib/survival";
import { useWalkins } from "@/lib/walkins";
import type { AttendedHistory, CheckIn, CrowdStatus, Place, Resume, Walkin } from "@/lib/types";
import { AdvantageBanner, CROWD, Monogram, VerifiedStamp, VerifyBadge, shareCard } from "./CardBits";
import { FeedbackModal, GroundInsights } from "./Feedback";
import { GateBanner, GateReportButton } from "./Gate";
import { GateView, OffDayBadge } from "./GateCard";
import { CtcCard, HubLine, SafetyBlock } from "./Ground";
import { Icon, type IconName } from "./icons";
import { DaySheet, InsiderBrief, MegaPill, OPEN_DRIVE_EVENT } from "./MultiDay";
import { QueuePractice } from "./QueuePractice";
import { RoundPivot } from "./RouteExtras";
import { DayLabel, btnGhost, btnPrimary } from "./ui";
import { CooldownBadge, GatePassModal, NO_HISTORY, PerkPills, Pitch, Rounds, ScamFlag, useGatePasses } from "./WalkinExtras";

type Tab = "overview" | "travel" | "prep";
const TABS: { key: Tab; label: string }[] = [
  { key: "overview", label: "Overview & CTC" },
  { key: "travel", label: "Travel & Print" },
  { key: "prep", label: "Prep & Live Gate" },
];

const NO_CHECKINS: Record<string, CheckIn> = {};
const todayKey = () => new Date().toDateString();

/**
 * The one detail view for a drive: a sheet that slides up over the current screen.
 * Mounted once in the shell; any screen opens it with openDrive(id), and a link such
 * as /?drive=w13 opens it on arrival.
 */
export function DriveDrawer() {
  const walkins = useWalkins("all");
  const [id, setId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");

  useEffect(() => {
    // Only the listing screens open the sheet from a link. Elsewhere (?drive= on Mock Interview,
    // Resume Studio, Pocket Coach) the parameter picks that screen's drive and must not cover it.
    const fromUrl = new URLSearchParams(window.location.search).get("drive");
    if (fromUrl && ["/", "/walkins"].includes(window.location.pathname)) setId(fromUrl);
    const open = (e: Event) => {
      setTab("overview");
      setId(String((e as CustomEvent<string>).detail));
    };
    window.addEventListener(OPEN_DRIVE_EVENT, open);
    return () => window.removeEventListener(OPEN_DRIVE_EVENT, open);
  }, []);

  // Following a link inside the sheet (Practise, Tailor resume, Route) goes to that screen, so the sheet gets out of the way.
  const pathname = usePathname();
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current !== pathname) setId(null);
    lastPath.current = pathname;
  }, [pathname]);

  const walkin = walkins.find((w) => w.id === id);
  const close = () => setId(null);

  useEffect(() => {
    if (!walkin) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    // Escape closes the drawer, unless a dialog on top of it is open (that one closes first).
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && document.querySelectorAll('[role="dialog"]').length === 1 && setId(null);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [walkin]);

  return <AnimatePresence>{walkin && <Panel key={walkin.id} walkin={walkin} tab={tab} onTab={setTab} onClose={close} />}</AnimatePresence>;
}

function Panel({ walkin: w, tab, onTab, onClose }: { walkin: Walkin; tab: Tab; onTab: (t: Tab) => void; onClose: () => void }) {
  const [saved, setSaved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [dayOpen, setDayOpen] = useState(false);
  const t = useT();
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => closeRef.current?.focus(), []);
  const isSaved = saved.includes(w.id);

  return (
    <div className="fixed inset-0 z-50 print:hidden">
      <motion.div aria-hidden="true" className="absolute inset-0 bg-slate-900/40" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-label={`${w.role} at ${w.company}`}
        data-drawer
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 32, stiffness: 340 }}
        className="absolute inset-x-0 bottom-0 mx-auto flex h-[92dvh] w-full max-w-md flex-col rounded-t-[2rem] border border-b-0 border-line bg-white shadow-[0_-12px_48px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.9)]"
      >
        <span aria-hidden="true" className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-slate-200" />
        <header className="border-b border-line px-4 pb-3 pt-2">
          <div className="flex items-start gap-3">
            <Monogram name={w.company} />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold leading-snug">{w.role}</h2>
              <p className="text-sm text-slate-600">{w.company}</p>
              <p className="mt-0.5 text-[13px] text-slate-600">
                {w.area} · {timeWindow(w)} · <DayLabel offset={w.dayOffset} />
              </p>
            </div>
            <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="-mr-1 flex size-10 shrink-0 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100">
              <Icon name="x" />
            </button>
          </div>
          <button
            type="button"
            aria-pressed={isSaved}
            onClick={() => (isMultiDay(w) && !isSaved ? setDayOpen(true) : setSaved((s) => toggle(s, w.id)))}
            className={`${isSaved ? btnGhost : btnPrimary} mt-3 min-h-10 w-full`}
          >
            <Icon name={isSaved ? "check" : "plus"} className="size-4" />
            {isSaved ? t("Saved to My Day") : t("Save to My Day")}
          </button>
        </header>

        <div role="tablist" aria-label="Drive details" className="flex gap-1.5 border-b border-line px-3 py-2">
          {TABS.map((tb) => (
            <button
              key={tb.key}
              type="button"
              role="tab"
              id={`tab-${tb.key}`}
              aria-selected={tab === tb.key}
              aria-controls="drawer-panel"
              onClick={() => onTab(tb.key)}
              className={`relative min-h-9 flex-1 rounded-full px-2 text-[12.5px] font-semibold leading-tight ${tab === tb.key ? "bg-royal text-white" : "bg-slate-100 text-slate-600"}`}
            >
              {tab === tb.key && <motion.span layoutId="sheet-lens" transition={{ type: "spring", stiffness: 380, damping: 30 }} className="absolute inset-0 rounded-full bg-royal" />}
              <span className="relative">{t(tb.label)}</span>
            </button>
          ))}
        </div>

        <div id="drawer-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex-1 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={tab} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.12 }}>
              {tab === "overview" && <DetailsTab walkin={w} saved={isSaved} onReminders={() => setDayOpen(true)} />}
              {tab === "travel" && <TravelTab walkin={w} />}
              {tab === "prep" && (
                <>
                  <LiveTab walkin={w} />
                  <PrepTab walkin={w} />
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.section>
      {dayOpen && <DaySheet walkin={w} saved={isSaved} onSave={() => setSaved((s) => (s.includes(w.id) ? s : [...s, w.id]))} onClose={() => setDayOpen(false)} />}
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">{title}</h3>
      {children}
    </section>
  );
}

const rowBtn = "flex min-h-12 w-full items-center gap-3 rounded-lg border border-line px-3 text-left text-sm font-semibold text-ink transition hover:bg-slate-50";
function RowButton({ icon, children, onClick, hint }: { icon: IconName; children: ReactNode; onClick: () => void; hint?: string }) {
  return (
    <button type="button" onClick={onClick} className={rowBtn}>
      <Icon name={icon} className="size-5 shrink-0 text-royal" />
      <span className="min-w-0 flex-1">
        {children}
        {hint && <span className="block text-xs font-normal text-slate-600">{hint}</span>}
      </span>
      <Icon name="chevron" className="size-4 shrink-0 -rotate-90 text-slate-600" />
    </button>
  );
}

/* ---------- Details ---------- */

function DetailsTab({ walkin: w, saved, onReminders }: { walkin: Walkin; saved: boolean; onReminders: () => void }) {
  const { passes, save: savePass, remove: removePass } = useGatePasses();
  const [passOpen, setPassOpen] = useState(false);
  const [gateView, setGateView] = useState(false);
  const [history] = useStored<AttendedHistory>(KEYS.history, NO_HISTORY);
  const [reported, setReported] = useStored<string[]>(KEYS.reports, EMPTY_IDS);
  const hydrated = useHydrated();
  const fit = fitSummary(w);
  const pass = passes[w.id];

  const facts: [string, ReactNode][] = [
    ["When", <><span className="font-medium">{timeWindow(w)}</span> · <DayLabel offset={w.dayOffset} />{isMultiDay(w) && <span className="block text-slate-600">{megaLabel(w)}</span>}</>],
    ["Address", <>{w.venue}<span className="block text-slate-600">{w.landmark}</span></>],
    ["Rounds", <Rounds rounds={w.rounds} />],
    [
      "Eligibility",
      <>
        {w.eligibility}
        <span className="mt-1 flex flex-wrap gap-1">
          {fit.map((n) => (
            <span key={n.text} className={`rounded-full px-2 py-0.5 text-xs font-medium ${n.tone === "good" ? "bg-emerald-50 text-emerald-700" : n.tone === "warn" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
              {n.text}
            </span>
          ))}
        </span>
        {hasUnstated(fit) && <span className="mt-1 block text-xs text-slate-600">Not stated means the listing is silent: confirm with HR before you travel.</span>}
      </>,
    ],
    ["Salary", w.salary],
    ["Skills", w.skills.join(", ") || "Not stated"],
    ["Carry", w.documents.join(", ")],
  ];

  return (
    <>
      {w.underReview && (
        <p role="status" data-testid="under-review" className="mb-3 rounded-2xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          {HELD_NOTE}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <VerifyBadge verified={w.verified} source={w.source} />
        <MegaPill walkin={w} />
        <PerkPills walkin={w} />
        <ScamFlag count={reportCount(w, reported)} />
        {hydrated && cooldownFor(w, history, new Date()) && <CooldownBadge />}
        <OffDayBadge walkin={w} />
      </div>
      <VerifiedStamp walkin={w} className="mt-2" />
      <div className="mt-2">
        <AdvantageBanner walkin={w} />
      </div>
      {w.community && <p className="mt-2 text-xs text-slate-600">Pasted from an outside post, not verified by Valky. Check the post for the exact address.</p>}

      <dl className="mt-4 grid gap-2.5 text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[5.5rem_1fr] gap-2">
            <dt className="text-slate-600">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <CtcCard walkin={w} />

      <Block title="At the gate">
        <div className="grid gap-2">
          <RowButton
            icon="ticket"
            hint={pass ? "Saved on this phone. Opens without internet." : "Reference, HR name and floor, saved on this phone."}
            onClick={() => {
              if (!pass) savePass(w);
              setPassOpen(true);
            }}
          >
            {pass ? "View Offline Drive Card" : "Save Offline Drive Card"}
          </RowButton>
          <RowButton icon="clock" hint="Company line, your intro, 3 keywords and the pay range on one screen." onClick={() => setGateView(true)}>
            60-Sec Gate View
          </RowButton>
          {saved && (
            <RowButton icon="bell" hint="8:00 PM and 7:30 AM reminders, and a calendar file for your phone." onClick={onReminders}>
              {isMultiDay(w) ? "Change Day · Reminders · Calendar" : "Reminders · Add to Calendar"}
            </RowButton>
          )}
        </div>
      </Block>

      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3">
        <button type="button" onClick={() => shareCard(w)} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-ink">
          <Icon name="navigate" className="size-4" />
          Share
        </button>
        <button
          type="button"
          aria-pressed={reported.includes(w.id)}
          onClick={() => {
            // Also tell Valky when signed in; three reports hold the listing back until it is reviewed.
            if (!reported.includes(w.id)) void fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ drive: w.id, reason: "asked_fee" }) }).catch(() => {});
            setReported((r) => toggle(r, w.id));
          }}
          className={`inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold ${reported.includes(w.id) ? "text-red-700" : "text-slate-600 hover:text-ink"}`}
        >
          <Icon name="flag" className="size-4" />
          {reported.includes(w.id) ? "Reported · Undo" : "Report Fee / Scam"}
        </button>
      </div>

      {passOpen && passes[w.id] && (
        <GatePassModal
          pass={passes[w.id]}
          onClose={() => setPassOpen(false)}
          onRemove={() => {
            removePass(w.id);
            setPassOpen(false);
          }}
        />
      )}
      {gateView && <GateView walkin={w} onClose={() => setGateView(false)} />}
    </>
  );
}

/* ---------- Travel & Print ---------- */

function nearby(kind: Place["kind"], venue: Walkin) {
  return cityPlaces()
    .filter((p) => p.kind === kind && (kind === "print" ? p.price <= PRINT_MAX_RATE : p.price < FOOD_MAX_PRICE))
    .map((p) => ({ place: p, km: roadKm(venue, p) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 3);
}

function TravelTab({ walkin: w }: { walkin: Walkin }) {
  const t = useT();
  const [home, setHome] = useStored<string>(KEYS.home, "");
  const [arrivalKey] = useStored<string>(KEYS.arrival, "");
  const arrival = arrivalByKey(arrivalKey);
  const origin = arrival ?? areaPoint(home);
  const from = arrival ? arrival.name : home;
  const km = origin ? roadKm(origin, w) : null;
  const prints = useMemo(() => nearby("print", w), [w]);
  const food = useMemo(() => nearby("food", w), [w]);

  return (
    <>
      <Block title="Fares to the venue">
        {km !== null ? (
          <>
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-ink">≈ {formatKm(km)}</span> · {formatMinutes(travelMinutes(km))} from {from}
            </p>
            <dl className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  [transitName(), metroFare(km), "Cheapest"],
                  ["Bike Taxi", bikeFare(km), `₹${BIKE_RATE}/km`],
                  ["Auto", autoFare(km), `₹${AUTO_RATE}/km`],
                ] as const
              ).map(([label, fare, basis], i) => (
                <div key={label} className={`rounded-lg border p-2.5 text-center tabular-nums ${i === 0 ? "border-emerald-200 bg-emerald-50" : "border-line"}`}>
                  <dt className="text-xs font-semibold text-slate-600">{label}</dt>
                  <dd className={`num text-lg font-bold ${i === 0 ? "text-verified-ink" : ""}`}>₹{fare}</dd>
                  <dd className="text-[11px] text-slate-600">{basis}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-xs text-slate-600">Estimates from straight-line distance × 1.35. Actual fares vary with route, traffic and surge.</p>
          </>
        ) : (
          <p className="text-sm text-slate-600">Choose where you start from to see fares.</p>
        )}
        {!arrival && (
          <label className="mt-2 flex items-center gap-2 text-sm">
            <span className="shrink-0 text-slate-600">From</span>
            <select value={home} onChange={(e) => setHome(e.target.value)} aria-label="Your PG or hostel area" className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-medium">
              <option value="">Choose your PG / hostel area…</option>
              {areaNames().map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
        )}
        {w.itPark && (
          <p className="mt-3 flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
            <Icon name="sparkle" className="mt-0.5 size-4 shrink-0" />
            <span>
              <strong className="font-semibold">Fare saver:</strong> {t("This venue is inside an IT park. Walk about 400 m to the main road or station to save ₹35–₹50 on surge fares.")}
            </span>
          </p>
        )}
        <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
          <Icon name="route" className="size-4 shrink-0 text-slate-600" />
          <span>
            <HubLine walkin={w} />
          </span>
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={mapsPlaceUrl(w)} target="_blank" rel="noopener noreferrer" className={`${btnGhost} min-h-10`}>
            <Icon name="navigate" className="size-4" />
            Google Maps
          </a>
          <a href={bookRideUrl(w, w.company)} target="_blank" rel="noopener noreferrer" className={`${btnGhost} min-h-10`}>
            <Icon name="car" className="size-4" />
            Book Ride
          </a>
        </div>
      </Block>

      <SafetyBlock walkin={w} />

      <PlaceList title="Print shops nearby" places={prints} empty="No print shops listed near this venue yet." />
      <PlaceList title={`Budget food nearby (under ₹${FOOD_MAX_PRICE})`} places={food} empty="No budget food spots listed near this venue yet." />
      <p className="mt-2 text-xs text-slate-600">Sample places for this demo. Check opening hours before you rely on them.</p>
    </>
  );
}

function PlaceList({ title, places, empty }: { title: string; places: { place: Place; km: number }[]; empty: string }) {
  return (
    <Block title={title}>
      {places.length === 0 ? (
        <p className="text-sm text-slate-600">{empty}</p>
      ) : (
        <ul className="grid gap-2">
          {places.map(({ place: p, km }) => (
            <li key={p.id}>
              <a href={mapsPlaceUrl(p)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-lg border border-line px-3 py-2.5 hover:bg-slate-50">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{p.name}</span>
                  <span className="block text-xs text-slate-600">
                    <span translate="no">{p.detail} · {p.hours}</span>
                  </span>
                </span>
                <span className="shrink-0 text-xs font-semibold text-slate-600">≈ {formatKm(km)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Block>
  );
}

/* ---------- Resume & Prep ---------- */

function PrepTab({ walkin: w }: { walkin: Walkin }) {
  const [stored] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  const resume = useMemo(() => ({ ...EMPTY_RESUME, ...stored }), [stored]);
  const [practice, setPractice] = useState(false);
  const empty = isResumeEmpty(resume);
  const match = matchPercent(resume, w.skills);
  const review = useMemo(() => (empty ? null : basicReview(resume, { role: w.role, company: w.company, skills: w.skills })), [empty, resume, w]);

  return (
    <>
      <Block title="Resume fixes for this role">
        {empty || !review ? (
          <p className="text-sm text-slate-600">Add your resume to see how well it matches this role and what to fix first.</p>
        ) : (
          <>
            <p className="text-sm text-slate-600">
              {match !== null && (
                <>
                  <strong className="text-lg font-bold text-ink">{match}%</strong> skill match ·{" "}
                </>
              )}
              resume score <strong className="font-semibold text-ink">{review.score}/100</strong>
            </p>
            {review.missingKeywords.length > 0 && (
              <p className="mt-2 text-sm">
                <span className="text-slate-600">Add if you have them: </span>
                {review.missingKeywords.map((k) => (
                  <span key={k} className="mr-1 mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    {k}
                  </span>
                ))}
              </p>
            )}
            <ul className="mt-2 grid gap-1.5">
              {review.fixes.slice(0, 3).map((f) => (
                <li key={f.title} className="rounded-lg border border-line px-3 py-2 text-sm">
                  <span className="font-semibold">{f.title}</span>
                  <span className="block text-[13px] text-slate-600">{f.detail}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1.5 text-xs text-slate-600">Built-in checks on this phone. The AI review on the resume page reads it in full.</p>
          </>
        )}
        <Link href={`/resume?drive=${w.id}`} className={`${btnGhost} mt-3 min-h-10 w-full`}>
          <Icon name="file" className="size-4" />
          {empty ? "Add my resume" : "Tailor resume for this role"}
        </Link>
      </Block>

      <Block title="30-second pitch">
        <Pitch walkin={w} />
      </Block>

      <Block title="Practice">
        <div className="grid gap-2">
          <RowButton icon="mic" hint="Speak on a random topic for 60 seconds." onClick={() => setPractice(true)}>
            JAM Practice
          </RowButton>
          <Link href={`/interview?drive=${w.id}`} className={rowBtn}>
            <Icon name="chat" className="size-5 shrink-0 text-royal" />
            <span className="min-w-0 flex-1">
              AI Mock Interview
              <span className="block text-xs font-normal text-slate-600">Flashcards and a five-question round for this role.</span>
            </span>
            <Icon name="chevron" className="size-4 shrink-0 -rotate-90 text-slate-600" />
          </Link>
        </div>
      </Block>
      {practice && <QueuePractice onClose={() => setPractice(false)} />}
    </>
  );
}

/* ---------- Live Status ---------- */

function LiveTab({ walkin: w }: { walkin: Walkin }) {
  const [saved, setSaved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [checkins, setCheckins] = useStored<Record<string, CheckIn>>(KEYS.crowd, NO_CHECKINS);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const hydrated = useHydrated();
  const isToday = w.dayOffset === 0;
  // A check-in describes the gate for an hour; after that it is dropped and the last known status shows again.
  const mine = hydrated ? freshCheckIn(checkins[w.id], todayKey(), Date.now()) : null;
  const crowd: CrowdStatus = mine?.status ?? w.crowd;

  return (
    <>
      <Block title="Gate status">
        {isToday && !w.community ? (
          <p className="flex items-center gap-2 text-sm">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${CROWD[crowd].pill}`}>
              <span className={`size-1.5 rounded-full ${CROWD[crowd].dot}`} />
              {CROWD[crowd].label}
            </span>
            <span className="text-slate-600">{mine?.at ? `Your check-in at ${clockTime(new Date(mine.at).toISOString())} · clears after 60 min` : "Last known status"}</span>
          </p>
        ) : (
          <p className="text-sm text-slate-600">Live status opens on the day of the drive.</p>
        )}
        <GateBanner walkin={w} className="mt-3" />
        {isToday && (
          <div role="group" aria-label={`Crowd status at ${w.company}`} className="mt-3">
            <p className="mb-1.5 text-xs text-slate-600">At the venue? Tell others what you see:</p>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(CROWD) as CrowdStatus[]).map((status) => (
                <button
                  key={status}
                  type="button"
                  aria-pressed={mine?.status === status}
                  onClick={() => setCheckins((c) => ({ ...c, [w.id]: { status, day: todayKey(), at: Date.now() } }))}
                  className={`min-h-10 rounded-lg px-1 text-[13px] font-semibold ${CROWD[status].pill} ${mine?.status === status ? "ring-2 ring-ink/30" : ""}`}
                >
                  {CROWD[status].label}
                </button>
              ))}
            </div>
          </div>
        )}
        <GateReportButton walkin={w} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-slate-300 px-4 text-sm font-semibold disabled:opacity-100" />
        <p className="mt-2 text-xs text-slate-600">A candidate alert needs 3 separate reports within 45 minutes and clears itself 60 minutes after the last one. Valky never marks a drive as cancelled.</p>
      </Block>

      <Block title="If this one does not work out">
        <RoundPivot origin={w} fromLabel={w.company} excludeId={w.id} saved={saved} onAdd={(id) => setSaved((s) => (s.includes(id) ? s : [...s, id]))} />
      </Block>

      <Block title="Attendee feedback">
        <InsiderBrief walkin={w} />
        <GroundInsights walkin={w} onShare={() => setFeedbackOpen(true)} />
      </Block>
      {feedbackOpen && <FeedbackModal walkin={w} onClose={() => setFeedbackOpen(false)} />}
    </>
  );
}
