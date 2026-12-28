"use client";

import { useState } from "react";
import { useConsent } from "@/lib/hooks";
import { displayIdentity } from "@/lib/identity";
import { useAuth } from "./Auth";
import { Icon } from "./icons";
import { btnGhost, btnPrimary } from "./ui";

export function ProfileSettings() {
  const [consent, setConsent] = useConsent();
  const [confirming, setConfirming] = useState(false);
  const [deleted, setDeleted] = useState<"done" | "failed" | null>(null);
  const auth = useAuth();

  return (
    <section aria-labelledby="settings-heading" className="card rounded-xl p-4">
      <h2 id="settings-heading" className="font-semibold">
        Profile Settings
      </h2>

      {auth.status === "user" && auth.user ? (
        <div className="mt-3 min-w-0 rounded-2xl border border-line bg-mist p-3">
          <p className="truncate text-sm font-semibold">{auth.user.name || displayIdentity(auth.user.email)}</p>
          <p className="truncate text-xs text-slate-600">{displayIdentity(auth.user.email)}</p>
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
            I agree that Valky may send my resume and mock-interview answers to its cloud AI service to review them. Nothing is sent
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
      <div data-testid="privacy-map" className="mt-4 grid gap-3 rounded-2xl border border-line p-3 text-[13px] leading-relaxed">
        <div>
          <p className="font-semibold text-verified-ink">Stays on this phone (works offline, nothing uploaded)</p>
          <ul className="mt-1 list-disc pl-5 text-slate-600">
            <li>Reading your resume PDF to fill the form</li>
            <li>Print Pack: merging resume, ID and photo into one PDF</li>
            <li>Offline Drive Card, checklist and calendar alarms</li>
            <li>Built-in ATS checks, the fee check, fares and your day plan</li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-royal">Sent to a cloud AI (only when you tap the button)</p>
          <ul className="mt-1 list-disc pl-5 text-slate-600">
            <li>Paste Drive: the post or poster you paste goes to Google&rsquo;s Gemini. Up to 5 a day.</li>
            <li>AI resume review (ATS audit): your resume text goes to Anthropic&rsquo;s Claude. Needs the consent above. Up to 3 a day.</li>
            <li>AI mock interview and pitch polish: your resume and answers. Need the consent above.</li>
          </ul>
        </div>
      </div>
      {consent.at && (
        <p className="mt-2 text-xs text-slate-600" suppressHydrationWarning>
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
