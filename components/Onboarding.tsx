"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { areaNames } from "@/lib/areas";
import { CITIES, setActiveCity, type CityKey } from "@/lib/city";
import { KEYS, useHydrated, useStored } from "@/lib/hooks";
import { useLang } from "@/lib/i18n";
import { STREAMS } from "@/lib/streams";
import { useCity } from "@/lib/walkins";
import { useAuth } from "./Auth";
import { GuideCards } from "./Guide";
import { Icon, Logo } from "./icons";
import { btnPrimary, inputCls } from "./ui";

type Step = "setup" | "guide";

/** How each city reads as a corridor on the setup step. */
const CORRIDOR: Record<CityKey, string> = {
  hyd: "Hyderabad: Ameerpet → Hitech City",
  blr: "Bengaluru",
  chn: "Chennai",
  apc: "Vijayawada / Vizag",
};

const choice = (on: boolean) =>
  `flex min-h-12 w-full items-center gap-2.5 rounded-xl border px-3.5 text-left text-sm font-semibold transition ${on ? "border-royal bg-tint text-royal" : "border-line bg-white text-ink hover:bg-slate-50"}`;

/**
 * First run, about 30 seconds and no sign-up wall: pick a corridor and a stream so the feed and
 * fares fit straight away, then a 4-step look at how Valky works. Either step can be skipped.
 * Shown once per device (and again after signing out or deleting your data).
 */
export function Onboarding() {
  const hydrated = useHydrated();
  const auth = useAuth();
  const router = useRouter();
  const [done, setDone] = useStored<boolean>(KEYS.onboarded, false);
  const [step, setStep] = useState<Step>("setup");
  const [city, setCity] = useCity();
  const [home, setHome] = useStored<string>(KEYS.home, "");
  const [stream, setStream] = useStored<string>(KEYS.stream, "");
  const [lang, setLang] = useLang();
  setActiveCity(city);

  // Someone already signed in when the app opens has been through this. Checked once only:
  // after signing out the stored flag is cleared a moment before the session is, and the
  // welcome must come back then.
  const checked = useRef(false);
  useEffect(() => {
    if (!hydrated || auth.status === "loading" || checked.current) return;
    checked.current = true;
    if (!done && auth.status === "user") setDone(true);
  }, [hydrated, done, auth.status, setDone]);

  // Start from the first screen the next time the welcome is shown.
  useEffect(() => {
    if (done) setStep("setup");
  }, [done]);

  // The app behind is revealed only once the welcome is over.
  useEffect(() => {
    if (hydrated) document.documentElement.classList.toggle("ob", done);
  }, [hydrated, done]);

  if (!hydrated || done || auth.status === "loading") return null;
  if (auth.status === "user") return null;

  const finish = () => setDone(true);
  const steps: Step[] = ["setup", "guide"];

  return (
    <div role="dialog" aria-modal="true" aria-label="Welcome to Valky" data-testid="onboarding" className="fixed inset-0 z-[70] overflow-y-auto bg-mist print:hidden">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Logo className="h-8 w-auto" />
            <span translate="no" className="font-[family-name:var(--font-heading)] text-lg font-extrabold">
              Valky
            </span>
          </div>
          <div className="flex items-center gap-3">
            <ol aria-label="Progress" className="flex gap-1.5">
              {steps.map((s) => (
                <li key={s} aria-current={s === step ? "step" : undefined} className={`h-1.5 rounded-full transition-all ${s === step ? "w-6 bg-royal" : "w-1.5 bg-slate-300"}`} />
              ))}
            </ol>
            <button
              type="button"
              data-testid="ob-lang"
              translate="no"
              aria-label={lang === "en" ? "Switch to Telugu" : "Switch to English"}
              onClick={() => setLang(lang === "en" ? "te" : "en")}
              className="min-h-9 rounded-full border border-line bg-white px-3 text-xs font-bold text-royal"
            >
              {lang === "en" ? "తెలుగు" : "English"}
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} className="flex flex-1 flex-col justify-center py-5" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.2 }}>
            {step === "setup" && (
              <div data-testid="ob-setup">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/valky-logo.png" alt="Valky: Walk, Verify, Print, Travel" width={176} height={176} data-testid="ob-logo" className="mx-auto mb-3 size-44 rounded-2xl object-contain" />
                <h1 className="text-2xl font-extrabold tracking-tight">Quick Setup</h1>
                <p className="mb-4 mt-1 text-sm text-slate-600">Two taps so drives and fares fit you. No sign-up needed. Change them any time in Profile.</p>

                <div className="card grid gap-4 rounded-2xl p-4">
                  <fieldset>
                    <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">Your corridor</legend>
                    <div className="grid gap-2">
                      {CITIES.map((c) => (
                        <button
                          key={c.key}
                          type="button"
                          data-testid={`ob-city-${c.key}`}
                          aria-pressed={city === c.key}
                          onClick={() => {
                            if (c.key !== city) setHome("");
                            setCity(c.key);
                          }}
                          className={choice(city === c.key)}
                        >
                          <Icon name="pin" className="size-4 shrink-0" />
                          <span className="min-w-0 flex-1">{CORRIDOR[c.key]}</span>
                          {city === c.key && <Icon name="check" className="size-4 shrink-0" />}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset>
                    <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-600">Your stream</legend>
                    <div className="grid grid-cols-2 gap-2">
                      {STREAMS.map((s) => (
                        <button key={s.key} type="button" data-testid={`ob-stream-${s.key}`} aria-pressed={stream === s.key} onClick={() => setStream(stream === s.key ? "" : s.key)} className={`${choice(stream === s.key)} justify-center text-center text-[13px]`}>
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <label className="block">
                    <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">PG / hostel area (optional)</span>
                    <select aria-label="PG or hostel area" value={home} onChange={(e) => setHome(e.target.value)} className={inputCls}>
                      <option value="">Choose…</option>
                      {areaNames().map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                    <span className="mt-1 block text-xs text-slate-600">Fares and leave-by times are worked out from here.</span>
                  </label>
                </div>

                <button type="button" data-testid="ob-next" onClick={() => setStep("guide")} className={`${btnPrimary} mt-4 w-full`}>
                  Continue →
                </button>
                <div className="mt-1 flex items-center justify-between">
                  {auth.status !== "off" ? (
                    <button
                      type="button"
                      onClick={() => {
                        finish();
                        router.push("/profile");
                      }}
                      className="min-h-10 px-1 text-sm font-semibold text-royal"
                    >
                      I have an account
                    </button>
                  ) : (
                    <span />
                  )}
                  <button type="button" data-testid="ob-skip" onClick={finish} className="min-h-10 px-1 text-sm font-semibold text-slate-600">
                    Skip
                  </button>
                </div>
              </div>
            )}

            {step === "guide" && (
              <div data-testid="ob-guide">
                <h1 className="text-2xl font-extrabold tracking-tight">How Valky Gets You There Prepared</h1>
                <p className="mb-4 mt-1 text-sm text-slate-600">Four steps, from a forwarded message to the gate.</p>
                <GuideCards onDone={finish} doneLabel="Start Planning My Day →" onSkip={finish} />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
