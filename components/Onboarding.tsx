"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { areaNames } from "@/lib/areas";
import { CITIES, setActiveCity, type CityKey } from "@/lib/city";
import { KEYS, useHydrated, useStored } from "@/lib/hooks";
import { EMPTY_RESUME } from "@/lib/review";
import { STREAMS } from "@/lib/streams";
import type { Resume } from "@/lib/types";
import { useCity } from "@/lib/walkins";
import { AuthForm, useAuth } from "./Auth";
import { Icon, Logo } from "./icons";
import { btnGhost, btnPrimary, inputCls } from "./ui";

type Step = "welcome" | "account" | "profile";

/**
 * First run: welcome, sign in with a mobile number or email, then a short profile.
 * Shown once per device (and again after signing out or deleting your data).
 */
export function Onboarding() {
  const hydrated = useHydrated();
  const auth = useAuth();
  const [done, setDone] = useStored<boolean>(KEYS.onboarded, false);
  const [step, setStep] = useState<Step>("welcome");
  const [city, setCity] = useCity();
  const [home, setHome] = useStored<string>(KEYS.home, "");
  const [stream, setStream] = useStored<string>(KEYS.stream, "");
  const [resume, setResume] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  const [name, setName] = useState("");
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
    if (done) setStep("welcome");
  }, [done]);

  // The app behind is revealed only once the welcome is over.
  useEffect(() => {
    if (hydrated) document.documentElement.classList.toggle("ob", done);
  }, [hydrated, done]);

  useEffect(() => {
    if (step === "profile") setName((n) => n || auth.user?.name || resume.name || "");
  }, [step, auth.user, resume.name]);

  if (!hydrated || done || auth.status === "loading") return null;
  if (auth.status === "user" && step === "welcome") return null;

  const finish = () => {
    const full = name.trim();
    if (full && !resume.name.trim()) setResume({ ...EMPTY_RESUME, ...resume, name: full });
    setDone(true);
  };
  const accounts = auth.status !== "off";
  const steps: Step[] = accounts ? ["welcome", "account", "profile"] : ["welcome", "profile"];

  return (
    <div role="dialog" aria-modal="true" aria-label="Welcome to Valky" data-testid="onboarding" className="fixed inset-0 z-[70] overflow-y-auto bg-mist print:hidden">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Logo className="size-8" />
            <span className="font-[family-name:var(--font-heading)] text-lg font-extrabold">Valky</span>
          </div>
          <ol aria-label="Progress" className="flex gap-1.5">
            {steps.map((s) => (
              <li key={s} aria-current={s === step ? "step" : undefined} className={`h-1.5 rounded-full transition-all ${s === step ? "w-6 bg-royal" : "w-1.5 bg-slate-300"}`} />
            ))}
          </ol>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} className="flex flex-1 flex-col" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.2 }}>
            {step === "welcome" && (
              <div className="flex flex-1 flex-col justify-center text-center">
                <motion.div className="mx-auto flex size-28 items-center justify-center rounded-[2rem] bg-tint" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.25 }}>
                  <Logo className="size-16" />
                </motion.div>
                <h1 className="mt-5 text-[28px] font-extrabold leading-tight tracking-tight">
                  Walk in ready,
                  <br />
                  <span className="text-royal">not worried.</span>
                </h1>
                <p className="mx-auto mt-2 max-w-xs text-sm text-slate-600">Verified walk-in drives, the cheapest way there, a resume that fits the role, and a gate pass that works offline.</p>
                <ul className="mx-auto mt-4 grid gap-1.5 text-left text-[13px] font-medium text-slate-700">
                  {["Walk • Verify • Print • Travel", "Never pay to attend a drive", "Your data stays yours (DPDP Act 2023)"].map((line) => (
                    <li key={line} className="flex items-center gap-2">
                      <span className="flex size-5 items-center justify-center rounded-full bg-verified text-white">
                        <Icon name="check" className="size-3.5" />
                      </span>
                      {line}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 grid gap-2">
                  {accounts ? (
                    <>
                      <button type="button" onClick={() => setStep("account")} className={`${btnPrimary} min-h-12 w-full text-[15px]`}>
                        Continue with mobile or email
                      </button>
                      <button type="button" onClick={() => setStep("profile")} className={`${btnGhost} w-full`}>
                        Explore first
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => setStep("profile")} className={`${btnPrimary} min-h-12 w-full text-[15px]`}>
                      Get started
                    </button>
                  )}
                </div>
              </div>
            )}

            {step === "account" && (
              <div className="flex flex-1 flex-col justify-center py-4">
                <h1 className="text-2xl font-extrabold tracking-tight">Sign in or join</h1>
                <p className="mb-4 mt-1 text-sm text-slate-600">Use your mobile number or email. It backs up your plan and gives you 1 free resume download.</p>
                <div className="card rounded-3xl p-4">
                  <AuthForm initialMode="signup" onDone={(mode) => (mode === "signup" ? setStep("profile") : setDone(true))} />
                </div>
                <button type="button" onClick={() => setStep("welcome")} className="mt-3 min-h-10 text-sm font-semibold text-slate-600">
                  ← Back
                </button>
              </div>
            )}

            {step === "profile" && (
              <div className="flex flex-1 flex-col justify-center py-4">
                <h1 className="text-2xl font-extrabold tracking-tight">Create your profile</h1>
                <p className="mb-4 mt-1 text-sm text-slate-600">Four quick details so fares, drives and prep fit you. Change them any time in Profile.</p>
                <div className="card grid gap-3 rounded-3xl p-4">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600">Your name</span>
                    <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} placeholder="As on your resume" className={inputCls} />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-slate-600">City</span>
                      <select
                        aria-label="City"
                        value={city}
                        onChange={(e) => {
                          setCity(e.target.value as CityKey);
                          setHome("");
                        }}
                        className={inputCls}
                      >
                        {CITIES.map((c) => (
                          <option key={c.key} value={c.key}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-slate-600">PG / hostel area</span>
                      <select aria-label="PG or hostel area" value={home} onChange={(e) => setHome(e.target.value)} className={inputCls}>
                        <option value="">Choose…</option>
                        {areaNames().map((a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600">Looking for</span>
                    <select aria-label="Stream" value={stream} onChange={(e) => setStream(e.target.value)} className={inputCls}>
                      <option value="">Any stream</option>
                      {STREAMS.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <button type="button" onClick={finish} className={`${btnPrimary} mt-4 min-h-12 w-full text-[15px]`}>
                  Start using Valky
                </button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
