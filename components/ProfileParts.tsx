"use client";

import { useState } from "react";
import { KEYS, useConsent, useStored } from "@/lib/hooks";
import { EXPENSE_KINDS, monthTotals } from "@/lib/survival";
import type { Expense, ExpenseKind } from "@/lib/types";
import { useAuth } from "./Auth";
import { Icon } from "./icons";
import { btnGhost, btnPrimary, inputCls } from "./ui";

const NO_EXPENSES: Expense[] = [];

/** Monthly Walk-In Spend: what attending drives has cost this month, entered by the user. */
export function SpendCard() {
  const [expenses, setExpenses] = useStored<Expense[]>(KEYS.expenses, NO_EXPENSES);
  const [kind, setKind] = useState<ExpenseKind>("travel");
  const [amount, setAmount] = useState("");
  const now = new Date();
  const totals = monthTotals(expenses, now);
  const last = expenses[expenses.length - 1];
  const value = Number(amount);
  const valid = Number.isFinite(value) && value > 0 && value <= 100000;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setExpenses((list) => [...list.slice(-499), { id: `${Date.now()}`, kind, amount: Math.round(value), at: new Date().toISOString() }]);
    setAmount("");
  };

  return (
    <section aria-labelledby="spend-heading" className="glass rounded-xl p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="spend-heading" className="flex items-center gap-2 font-semibold">
          <Icon name="wallet" className="size-5 text-slate-400" />
          Monthly Walk-In Spend
        </h2>
        <span className="text-xs text-slate-500">{now.toLocaleDateString(undefined, { month: "long" })}</span>
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight" aria-live="polite">
        ₹{totals.total.toLocaleString("en-IN")}
      </p>
      <dl className="mt-3 grid grid-cols-3 gap-2">
        {EXPENSE_KINDS.map((k) => (
          <div key={k.kind} className="rounded-2xl bg-slate-50 p-2.5 text-center">
            <dt className="text-xs font-medium text-slate-500">{k.label}</dt>
            <dd className="text-base font-semibold">₹{totals[k.kind].toLocaleString("en-IN")}</dd>
          </div>
        ))}
      </dl>

      <form onSubmit={add} className="mt-3 grid gap-2">
        <div role="group" aria-label="Expense type" className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-200/50 p-1">
          {EXPENSE_KINDS.map((k) => (
            <button
              key={k.kind}
              type="button"
              aria-pressed={kind === k.kind}
              onClick={() => setKind(k.kind)}
              className={`min-h-9 rounded-xl text-[13px] font-semibold transition ${kind === k.kind ? "bg-white text-ink shadow-sm" : "text-slate-500"}`}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <label>
            <span className="sr-only">Amount in rupees</span>
            <input
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
              placeholder="Amount ₹"
              className={inputCls}
            />
          </label>
          <button type="submit" disabled={!valid} className={btnPrimary}>
            <Icon name="plus" className="size-4" />
            Add
          </button>
        </div>
      </form>
      {last && (
        <button
          type="button"
          onClick={() => setExpenses((list) => list.slice(0, -1))}
          className="mt-1 inline-flex min-h-10 items-center text-[13px] font-medium text-slate-500 hover:text-red-600"
        >
          Undo last: {EXPENSE_KINDS.find((k) => k.kind === last.kind)?.label} ₹{last.amount}
        </button>
      )}
    </section>
  );
}

export function ProfileSettings() {
  const [consent, setConsent] = useConsent();
  const [confirming, setConfirming] = useState(false);
  const [deleted, setDeleted] = useState<"done" | "failed" | null>(null);
  const auth = useAuth();

  return (
    <section aria-labelledby="settings-heading" className="glass rounded-xl p-4">
      <h2 id="settings-heading" className="font-semibold">
        Profile Settings
      </h2>

      {auth.status === "user" && auth.user ? (
        <div className="mt-3 rounded-2xl bg-slate-50 p-3">
          <p className="truncate text-sm font-semibold">{auth.user.name || auth.user.email}</p>
          <p className="truncate text-xs text-slate-500">{auth.user.email}</p>
          <p className="mt-2 text-sm text-slate-600">
            <strong className="font-semibold text-ink">{auth.credits}</strong> resume download {auth.credits === 1 ? "credit" : "credits"}
            {auth.user.pass ? " · Placement Pass active" : ""}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={auth.openUpgrade} className={btnPrimary}>
              Upgrade
            </button>
            <button type="button" onClick={() => void auth.signOut()} className={btnGhost}>
              Sign out
            </button>
          </div>
        </div>
      ) : (
        auth.status === "anon" && (
          <div className="mt-3 rounded-2xl bg-slate-50 p-3">
            <p className="text-sm text-slate-600">Sign in to back up your resume and day plan, and to get 1 free resume download.</p>
            <button type="button" onClick={auth.openAuth} className={`${btnPrimary} mt-3 w-full`}>
              Sign in or create account
            </button>
          </div>
        )
      )}

      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <p id="consent-label" className="text-sm font-semibold">
            Privacy consent (DPDP Act 2023)
          </p>
          <p id="consent-help" className="mt-1 text-[13px] leading-relaxed text-slate-600">
            I agree that Valky may send my resume and mock-interview answers to its AI service to review them. Nothing is sent
            unless this is on. You can withdraw consent at any time.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={consent.granted}
          aria-labelledby="consent-label"
          aria-describedby="consent-help"
          onClick={() => setConsent(!consent.granted)}
          className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition ${consent.granted ? "bg-royal" : "bg-slate-300"}`}
        >
          <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${consent.granted ? "left-[22px]" : "left-0.5"}`} />
        </button>
      </div>
      {consent.at && (
        <p className="mt-2 text-xs text-slate-400" suppressHydrationWarning>
          Consent {consent.granted ? "given" : "withdrawn"} on {new Date(consent.at).toLocaleString()}
        </p>
      )}

      <div className="mt-4 border-t border-line pt-4">
        <p className="text-sm font-semibold">Delete My Data</p>
        <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
          Removes your resume, day plan, application statuses, check-ins, preferences and consent record from this device
          {auth.status === "user" ? ", and permanently deletes your Valky account, credits and submissions" : ""}. This cannot be
          undone.
        </p>
        {confirming ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirming(false)} className={btnGhost}>
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                const ok = await auth.deleteEverything();
                setConfirming(false);
                setDeleted(ok ? "done" : "failed");
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-red-600 px-4 text-sm font-semibold text-white active:scale-[0.98]"
            >
              Yes, delete everything
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDeleted(null);
              setConfirming(true);
            }}
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700"
          >
            Delete My Data
          </button>
        )}
        <p role="status" className={`mt-2 text-sm font-medium ${deleted === "failed" ? "text-red-700" : "text-emerald-700"}`}>
          {deleted === "done" ? "Your data has been deleted." : deleted === "failed" ? "Could not delete your account. Nothing was removed; please try again." : ""}
        </p>
      </div>
    </section>
  );
}
