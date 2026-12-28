"use client";

import { useEffect, useState } from "react";
import { KEYS, useHydrated, useStored } from "@/lib/hooks";
import { helpSheet } from "@/lib/signals";
import { Icon, type IconName } from "./icons";
import { btnGhost, btnPrimary } from "./ui";

/** The journey in four steps. Shown on first run and from the "?" in the top bar. */
export const GUIDE_STEPS: { icon: IconName; title: string; body: string }[] = [
  { icon: "search", title: "Find or Paste Any Drive", body: "Browse zero-fee verified walk-ins or paste any WhatsApp/Telegram message." },
  { icon: "route", title: "Plan Route & Compare Fares", body: "Compare Metro vs. Auto fares, get a Leave-By time & short-walk tips to avoid surge. Fares are estimates." },
  { icon: "printer", title: "1-Click Print Pack & Resume Fix", body: "Fix missing role keywords & merge Resume + ID + Photo on-device for ₹2/page print shops." },
  { icon: "ticket", title: "Offline Drive Card & Live Alerts", body: "Access your Gate ID, checklist & 30-Sec intro pitch even with zero internet." },
];

/** What a job board or a Telegram group does not do. */
export const WHY_POINTS: { icon: IconName; title: string; body: string }[] = [
  { icon: "shield", title: "Never Pay to Attend", body: "Screened for fake registration & consultancy fees." },
  { icon: "clock", title: "Exact Leave-By Time & Fare Saver", body: "Metro vs. Auto cost + 400m surge-avoidance walk tips." },
  { icon: "printer", title: "1-Click Gate Print Pack", body: "Merges Resume + ID + Photo offline on your phone + finds ₹2/page print shops." },
  { icon: "wifiOff", title: "Works Offline at the Gate", body: "Offline Drive Card & 30-Sec intro pitch when mobile signal drops." },
];

/** One step at a time, with dots, Back and Next. `onDone` fires from the last step's button. */
export function GuideCards({ onDone, doneLabel, onSkip }: { onDone: () => void; doneLabel: string; onSkip?: () => void }) {
  const [i, setI] = useState(0);
  const step = GUIDE_STEPS[i];
  const last = i === GUIDE_STEPS.length - 1;
  return (
    <div data-testid="guide" className="grid gap-4">
      <div className="card rounded-2xl p-5 text-center" aria-live="polite">
        <span className="num mx-auto flex size-7 items-center justify-center rounded-full bg-royal text-xs font-bold text-white">{i + 1}</span>
        <span className="mx-auto mt-3 flex size-16 items-center justify-center rounded-2xl bg-tint text-royal">
          <Icon name={step.icon} className="size-8" />
        </span>
        <h3 data-testid="guide-title" className="mt-3 text-lg font-extrabold tracking-tight">
          {step.title}
        </h3>
        <p className="mx-auto mt-1 max-w-xs text-sm leading-relaxed text-slate-600">{step.body}</p>
      </div>
      <ol aria-label="Steps" className="flex justify-center gap-1.5">
        {GUIDE_STEPS.map((s, n) => (
          <li key={s.title}>
            <button type="button" aria-label={`Step ${n + 1}`} aria-current={n === i ? "step" : undefined} onClick={() => setI(n)} className="flex h-6 items-center px-0.5">
              <span className={`block h-1.5 rounded-full transition-all ${n === i ? "w-6 bg-royal" : "w-1.5 bg-slate-300"}`} />
            </button>
          </li>
        ))}
      </ol>
      <div className="grid gap-2">
        {last ? (
          <button type="button" data-testid="guide-done" onClick={onDone} className={`${btnPrimary} w-full`}>
            {doneLabel}
          </button>
        ) : (
          <button type="button" data-testid="guide-next" onClick={() => setI(i + 1)} className={`${btnPrimary} w-full`}>
            Next →
          </button>
        )}
        <div className="flex justify-between">
          <button type="button" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} className="min-h-10 px-2 text-sm font-semibold text-slate-600 disabled:opacity-0">
            ← Back
          </button>
          {onSkip && !last && (
            <button type="button" data-testid="guide-skip" onClick={onSkip} className="min-h-10 px-2 text-sm font-semibold text-slate-600">
              Skip
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** The four advantages as a list. */
export function WhyList() {
  return (
    <ul className="grid gap-3">
      {WHY_POINTS.map((p) => (
        <li key={p.title} className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-tint text-royal">
            <Icon name={p.icon} className="size-[18px]" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-bold text-ink">{p.title}</span>
            <span className="block text-[13px] leading-snug text-slate-600">{p.body}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Home, first visits only: goes away for good once dismissed. Profile can show it again. */
export function WhyValkyCard() {
  const hydrated = useHydrated();
  const [seen, setSeen] = useStored<boolean>(KEYS.why, false);
  if (!hydrated || seen) return null;
  return (
    <section data-testid="why-card" aria-labelledby="why-heading" className="card rounded-2xl border-l-4 border-l-royal p-4">
      <p className="text-[11px] font-bold uppercase tracking-wide text-royal">Why Valky?</p>
      <h2 id="why-heading" className="mb-3 mt-0.5 text-base font-extrabold">
        What Job Boards & Telegram Don&apos;t Give You
      </h2>
      <WhyList />
      <button type="button" data-testid="why-dismiss" onClick={() => setSeen(true)} className={`${btnGhost} mt-4 w-full border-royal/30 font-bold text-royal`}>
        Got it, start planning
      </button>
    </section>
  );
}

/** The "?" in the top bar. */
export function GuideButton() {
  return (
    <button type="button" data-testid="guide-open" aria-label="How it works" title="How it works" onClick={() => helpSheet.set("guide")} className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-white text-slate-700">
      <Icon name="help" />
    </button>
  );
}

/** The guide and the "Why Valky?" card as a sheet over any screen. */
export function HelpSheets() {
  const open = helpSheet.use();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && helpSheet.set(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  if (!open) return null;
  const close = () => helpSheet.set(null);
  const title = open === "guide" ? "How Valky Gets You There Prepared" : "What Job Boards & Telegram Don't Give You";
  return (
    <div role="dialog" aria-modal="true" aria-label={title} data-testid="help-sheet" className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/40 print:hidden sm:items-center" onClick={close}>
      <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-mist p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-royal">{open === "guide" ? "How it works" : "Why Valky?"}</p>
            <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
          </div>
          <button type="button" aria-label="Close" onClick={close} className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-white text-slate-700">
            <Icon name="x" />
          </button>
        </div>
        {open === "guide" ? (
          <GuideCards onDone={close} doneLabel="Got it" />
        ) : (
          <>
            <div className="card rounded-2xl p-4">
              <WhyList />
            </div>
            <button type="button" onClick={close} className={`${btnPrimary} mt-4 w-full`}>
              Got it, start planning
            </button>
          </>
        )}
      </div>
    </div>
  );
}
