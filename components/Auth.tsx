"use client";

import { motion } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { EMPTY_IDS, KEYS, STORE_EVENT, clearAllData, readStored, writeStored } from "@/lib/hooks";
import { EMPTY_RESUME } from "@/lib/review";
import type { Resume } from "@/lib/types";
import { Icon } from "./icons";
import { btnGhost, btnPrimary, inputCls } from "./ui";

/* ---------- Context ---------- */

export type Account = { email: string; name: string | null; isAdmin: boolean; pass: boolean };
/** "off" = this server has no accounts backend configured; the app stays fully usable without one. */
type Status = "loading" | "off" | "anon" | "user";

type AuthContext = {
  status: Status;
  user: Account | null;
  credits: number;
  paymentsReady: boolean;
  openAuth: () => void;
  openUpgrade: () => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Deletes the account (if signed in) and all local data. Resolves false if the server delete failed. */
  deleteEverything: () => Promise<boolean>;
};

const Ctx = createContext<AuthContext | null>(null);

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

type MeResponse = {
  user: Account;
  credits: number;
  resume: Resume | null;
  state: { saved?: string[]; statuses?: Record<string, string>; areas?: string[] } | null;
  paymentsReady: boolean;
};

const NO_STATUS: Record<string, string> = {};

const localSnapshot = () => ({
  resume: { ...EMPTY_RESUME, ...readStored<Resume>(KEYS.resume, EMPTY_RESUME) },
  saved: readStored<string[]>(KEYS.saved, EMPTY_IDS),
  statuses: readStored<Record<string, string>>(KEYS.status, NO_STATUS),
  areas: readStored<string[]>(KEYS.areas, EMPTY_IDS),
});

/** Fired when a sync paid out a referral bonus, so the credit count is read again. */
const CREDITS_EVENT = "valky:credits";

const pushLocal = () =>
  fetch("/api/me", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(localSnapshot()) })
    .then(async (res) => {
      const body = res.ok ? ((await res.json().catch(() => null)) as { referralBonus?: boolean } | null) : null;
      if (body?.referralBonus) window.dispatchEvent(new Event(CREDITS_EVENT));
    })
    .catch(() => {
      // Offline: the next change (or the next sign-in) syncs again.
    });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<Account | null>(null);
  const [credits, setCredits] = useState(0);
  const [paymentsReady, setPaymentsReady] = useState(false);
  const [modal, setModal] = useState<"auth" | "upgrade" | null>(null);
  /** Email whose server state has been merged into this device, so it happens once per sign-in. */
  const hydratedFor = useRef<string | null>(null);
  const applyingServerState = useRef(false);

  const refresh = useCallback(async () => {
    let res: Response;
    try {
      res = await fetch("/api/me", { cache: "no-store" });
    } catch {
      setStatus((s) => (s === "loading" ? "anon" : s));
      return;
    }
    if (res.status === 503) return setStatus("off");
    if (!res.ok) {
      hydratedFor.current = null;
      setUser(null);
      setCredits(0);
      return setStatus("anon");
    }
    const me = (await res.json()) as MeResponse;
    setUser(me.user);
    setCredits(me.credits);
    setPaymentsReady(me.paymentsReady);
    setStatus("user");

    if (hydratedFor.current !== me.user.email) {
      hydratedFor.current = me.user.email;
      if (me.resume || me.state) {
        // The account already has data: it wins over whatever is on this device.
        applyingServerState.current = true;
        if (me.resume) writeStored(KEYS.resume, me.resume);
        writeStored(KEYS.saved, me.state?.saved ?? []);
        writeStored(KEYS.status, me.state?.statuses ?? {});
        writeStored(KEYS.areas, me.state?.areas ?? []);
        applyingServerState.current = false;
      } else {
        // New account: upload what the user built before signing in.
        void pushLocal();
      }
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onCredits = () => void refresh();
    window.addEventListener(CREDITS_EVENT, onCredits);
    return () => window.removeEventListener(CREDITS_EVENT, onCredits);
  }, [refresh]);

  // While signed in, save local changes to the account (debounced).
  useEffect(() => {
    if (status !== "user") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onChange = () => {
      if (applyingServerState.current) return;
      clearTimeout(timer);
      timer = setTimeout(() => void pushLocal(), 1500);
    };
    window.addEventListener(STORE_EVENT, onChange);
    return () => {
      window.removeEventListener(STORE_EVENT, onChange);
      clearTimeout(timer);
    };
  }, [status]);

  const signOut = useCallback(async () => {
    await pushLocal();
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    // The data lives in the account now; do not leave a copy on a possibly shared device.
    clearAllData();
    await refresh();
  }, [refresh]);

  const deleteEverything = useCallback(async () => {
    if (status === "user") {
      const res = await fetch("/api/me", { method: "DELETE" }).catch(() => null);
      if (!res?.ok) return false;
    }
    clearAllData();
    await refresh();
    return true;
  }, [status, refresh]);

  const value = useMemo<AuthContext>(
    () => ({
      status,
      user,
      credits,
      paymentsReady,
      openAuth: () => setModal("auth"),
      openUpgrade: () => setModal("upgrade"),
      refresh,
      signOut,
      deleteEverything,
    }),
    [status, user, credits, paymentsReady, refresh, signOut, deleteEverything],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {modal === "auth" && <AuthModal onClose={() => setModal(null)} />}
      {modal === "upgrade" && <UpgradeModal onClose={() => setModal(null)} />}
    </Ctx.Provider>
  );
}

/* ---------- Modal shell ---------- */

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center print:hidden">
      <motion.div aria-hidden="true" className="absolute inset-0 bg-slate-900/35" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.16 }} />
      <motion.section
        initial={{ y: 48, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", damping: 30, stiffness: 340 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="glass relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[2rem] border-b-0 bg-white/90! p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id="modal-title" className="text-xl font-bold tracking-tight">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600"
          >
            <Icon name="x" />
          </button>
        </div>
        {children}
      </motion.section>
    </div>
  );
}

function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="grid rounded-2xl bg-slate-200/60 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={value === v}
          onClick={() => onChange(v)}
          className={`min-h-10 rounded-xl text-sm font-medium transition ${value === v ? "bg-white text-ink shadow-sm" : "text-slate-500"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/* ---------- Login / Signup ---------- */

function AuthModal({ onClose }: { onClose: () => void }) {
  const auth = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [method, setMethod] = useState<"email" | "phone">("email");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const off = auth.status === "off";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === "signup" && !consent) return setError("Please accept the privacy consent to create an account.");
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "signup" ? { email, password, name, consent, ref: readStored<string>(KEYS.ref, "") || undefined } : { email, password }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { message?: string } | null;
        return setError(err?.message ?? "Something went wrong. Please try again.");
      }
      // Consent given at sign-up also covers the AI features on this device.
      if (mode === "signup") {
        writeStored(KEYS.consent, { granted: true, at: new Date().toISOString() });
        // The invite code has been used (or was not valid); it must not follow a later account.
        writeStored(KEYS.ref, "");
      }
      await auth.refresh();
      onClose();
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={mode === "login" ? "Welcome back" : "Create your account"} onClose={onClose}>
      <div className="grid gap-3">
        <Segmented
          label="Sign in or create account"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setError(null);
          }}
          options={[
            ["login", "Sign in"],
            ["signup", "Create account"],
          ]}
        />
        <Segmented
          label="Sign-in method"
          value={method}
          onChange={setMethod}
          options={[
            ["email", "Email"],
            ["phone", "Phone OTP"],
          ]}
        />

        {off && (
          <p className="rounded-2xl bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
            Accounts are not connected on this server yet. Everything you do stays on this device.
          </p>
        )}

        {method === "phone" ? (
          <div className="grid gap-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-600">Mobile number</span>
              <input type="tel" inputMode="tel" disabled placeholder="+91" className={`${inputCls} opacity-60`} />
            </label>
            <p className="rounded-2xl bg-slate-100 px-3 py-2.5 text-sm text-slate-600">
              Phone OTP needs an SMS provider (AWS Amplify Auth). It is not connected yet, so please use email for now.
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-3">
            {mode === "signup" && (
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-600">Full name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} className={inputCls} />
              </label>
            )}
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-600">Email</span>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" className={inputCls} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-600">Password</span>
              <input
                type="password"
                required
                minLength={mode === "signup" ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                className={inputCls}
              />
              {mode === "signup" && <span className="mt-1 block text-xs text-slate-400">At least 8 characters.</span>}
            </label>

            {mode === "signup" && (
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-white p-3">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#1E40AF]" />
                <span className="text-[13px] leading-relaxed text-slate-600">
                  <strong className="font-semibold text-ink">Privacy consent (DPDP Act 2023).</strong> I agree that Valky may store my
                  profile, resume and saved walk-ins, and send my resume and mock-interview answers to its AI service to review
                  them. I can withdraw consent or delete my data at any time in Profile Settings.
                </span>
              </label>
            )}

            {error && (
              <p role="alert" className="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            )}
            <button type="submit" disabled={busy || off} className={`${btnPrimary} w-full`}>
              {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
            </button>
            {mode === "signup" && (
              <p className="text-center text-xs text-slate-500">
                New accounts start with 1 free resume download.
                {readStored<string>(KEYS.ref, "") ? " Invited by a friend: you both get +1 more once you add your resume." : ""}
              </p>
            )}
          </form>
        )}
      </div>
    </Modal>
  );
}

/* ---------- Upgrade (Razorpay Standard Checkout) ---------- */

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayOptions = {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill?: { email?: string };
  theme?: { color?: string };
  handler: (response: RazorpayResponse) => void;
  modal?: { ondismiss?: () => void };
};
declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

function loadCheckout() {
  return new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const PLAN_CARDS = [
  { plan: "single", price: "₹29", title: "Single Resume Download", points: ["1 download in any premium resume template", "Pay once with UPI"] },
  { plan: "pass", price: "₹99", title: "Placement Pass", points: ["All 4 ATS resume templates, unlimited downloads", "Unlimited AI mock interviews"] },
] as const;

function UpgradeModal({ onClose }: { onClose: () => void }) {
  const auth = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "ok"; text: string } | null>(null);

  const pay = async (plan: "single" | "pass") => {
    setMessage(null);
    if (auth.status !== "user") return auth.openAuth();
    setBusy(plan);
    let opened = false;
    try {
      const res = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) return setMessage({ tone: "error", text: data?.message ?? "Could not start the payment." });
      if (!(await loadCheckout()) || !window.Razorpay) {
        return setMessage({ tone: "error", text: "Could not load the payment window. Check your connection." });
      }

      new window.Razorpay({
        key: data.keyId,
        order_id: data.orderId,
        amount: data.amount,
        currency: data.currency,
        name: "Valky",
        description: data.description,
        prefill: { email: data.email },
        theme: { color: "#1E40AF" },
        modal: { ondismiss: () => setBusy(null) },
        handler: async (response) => {
          const verify = await fetch("/api/verify-payment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          }).catch(() => null);
          const result = await verify?.json().catch(() => null);
          setBusy(null);
          if (!verify?.ok) {
            return setMessage({ tone: "error", text: result?.message ?? "Payment could not be verified. If money was deducted, contact support with your payment ID." });
          }
          await auth.refresh();
          setMessage({ tone: "ok", text: plan === "single" ? "Payment verified. 1 credit added." : "Payment verified. Your Placement Pass is active." });
        },
      }).open();
      opened = true;
    } catch {
      setMessage({ tone: "error", text: "Could not reach the server. Check your connection." });
    } finally {
      // Once the payment window is open, its handler or dismiss callback clears the busy state.
      if (!opened) setBusy(null);
    }
  };

  return (
    <Modal title="Upgrade" onClose={onClose}>
      <div className="grid gap-3">
        {auth.status === "user" && (
          <p className="text-sm text-slate-600">
            You have <strong className="font-semibold text-ink">{auth.credits}</strong> resume download{" "}
            {auth.credits === 1 ? "credit" : "credits"}
            {auth.user?.pass ? " and an active Placement Pass" : ""}.
          </p>
        )}
        {PLAN_CARDS.map((p) => {
          const owned = p.plan === "pass" && auth.user?.pass;
          return (
            <div key={p.plan} className={`rounded-xl border p-4 ${p.plan === "pass" ? "border-royal/30 bg-royal/5" : "border-line bg-white"}`}>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-semibold">{p.title}</h3>
                <span className="text-2xl font-bold text-royal">{p.price}</span>
              </div>
              <ul className="mt-2 grid gap-1 text-sm text-slate-600">
                {p.points.map((pt) => (
                  <li key={pt} className="flex items-center gap-2">
                    <Icon name="check" className="size-4 shrink-0 text-emerald-600" />
                    {pt}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => pay(p.plan)}
                disabled={busy !== null || owned || (auth.status === "user" && !auth.paymentsReady)}
                className={`${p.plan === "pass" ? btnPrimary : btnGhost} mt-3 w-full`}
              >
                {owned ? "Active" : busy === p.plan ? "Opening payment…" : auth.status === "user" ? `Pay ${p.price} with UPI` : "Sign in to buy"}
              </button>
            </div>
          );
        })}
        {auth.status === "user" && !auth.paymentsReady && (
          <p className="rounded-2xl bg-amber-50 px-3 py-2.5 text-sm text-amber-800">Payments are not connected on this server yet.</p>
        )}
        {auth.status === "off" && (
          <p className="rounded-2xl bg-amber-50 px-3 py-2.5 text-sm text-amber-800">Accounts and payments are not connected on this server yet.</p>
        )}
        <p role="status" className={`text-sm font-medium ${message?.tone === "ok" ? "text-emerald-700" : "text-red-700"}`}>
          {message?.text ?? ""}
        </p>
        <p className="text-xs text-slate-400">Payments are processed by Razorpay. Valky never sees your UPI PIN or card details.</p>
      </div>
    </Modal>
  );
}
