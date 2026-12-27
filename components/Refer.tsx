"use client";

import { useEffect, useState } from "react";
import { KEYS, readStored, useHydrated, writeStored } from "@/lib/hooks";
import { POSTER_FILE_NAME, buildPoster } from "@/lib/poster";
import { REFERRAL_DAILY_CAP, inviteUrl, inviteWhatsappUrl, isRefCode, siteOrigin, type ReferralStats } from "@/lib/referral";
import { useAuth } from "./Auth";
import { PosterArt } from "./art";
import { EditorialIllustration } from "./EditorialIllustration";
import { Icon } from "./icons";
import { btnAccent, btnGhost } from "./ui";

/** Remembers the code from an invite link (/?ref=CODE) until the visitor creates an account. */
export function useReferralCapture() {
  useEffect(() => {
    // The code is shown to people as VALKY-XXXX, so a link typed that way works too.
    const code = new URLSearchParams(window.location.search).get("ref")?.toUpperCase().replace(/^VALKY-/, "");
    if (isRefCode(code)) writeStored(KEYS.ref, code);
  }, []);
}
export const pendingRefCode = () => {
  const code = readStored<string>(KEYS.ref, "");
  return isRefCode(code) ? code : undefined;
};
export const clearRefCode = () => writeStored(KEYS.ref, "");

/** Refer & Earn: personal link, WhatsApp invite and the printable PG notice-board poster. */
export function ReferCard() {
  const auth = useAuth();
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const signedIn = auth.status === "user";

  useEffect(() => {
    if (!signedIn) return setStats(null);
    let alive = true;
    setFailed(false);
    fetch("/api/referral", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<ReferralStats>) : Promise.reject(new Error(String(r.status)))))
      .then((s) => alive && setStats(s))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
    // Credits change when a referral pays out, so the counts are re-read then.
  }, [signedIn, auth.credits]);

  const code = stats?.code ?? null;
  // The site address is only known in the browser, so links are filled in after the page has loaded there.
  const origin = useHydrated() ? siteOrigin() : "";
  const link = () => inviteUrl(origin || siteOrigin(), code);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link());
      setNote("Invite link copied. Paste it in any chat.");
    } catch {
      setNote("Could not copy. Press and hold the link to copy it.");
    }
  };

  const poster = async () => {
    setBusy(true);
    setNote(null);
    try {
      const bytes = await buildPoster(link(), code);
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = POSTER_FILE_NAME;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setNote("Poster downloaded. Print it on A4 and pin it on your PG notice board.");
    } catch {
      setNote("Could not make the poster on this device.");
    } finally {
      setBusy(false);
    }
  };

  const whatsappBtn = "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-verified px-5 text-[15px] font-bold text-white shadow-[0_2px_6px_rgba(5,150,105,0.25)] transition hover:brightness-95";
  return (
    <div className="grid gap-4">
      <section data-testid="refer-hero" aria-labelledby="refer-heading" className="rounded-2xl bg-linear-to-br from-[#3b5bdb] to-[#6d5be0] px-4 pb-5 pt-3 text-center text-white shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
        <div className="flex justify-center">
          <EditorialIllustration name="refer-friends-hero" width={270} />
        </div>
        <h2 id="refer-heading" className="mx-auto mt-1 max-w-[17rem] text-[21px] font-extrabold leading-snug tracking-tight">
          Share Valky, Earn Free Resume Credits!
        </h2>
        <p className="mx-auto mt-1 max-w-xs text-[13px] font-medium text-white/90">
          Both you &amp; your friend get +1 Free Print Pack download
        </p>
      </section>

      <section aria-label="Your referral code" className="card grid gap-3 rounded-2xl p-4">
        {signedIn && stats && (
          <>
            <div className="flex items-stretch gap-2">
              <span data-testid="ref-code" translate="no" className="num flex min-h-12 min-w-0 flex-1 select-all items-center justify-center break-all rounded-xl border border-dashed border-slate-300 bg-mist px-3 text-lg font-extrabold tracking-wide text-ink">
                VALKY-{stats.code}
              </span>
              <button type="button" onClick={copy} data-testid="ref-copy" aria-label="Copy my invite link" className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl border border-line bg-white px-4 text-sm font-bold text-ink hover:bg-slate-50">
                Copy Code
              </button>
            </div>
            <p className="num text-xs text-slate-600" data-testid="ref-stats">
              {stats.joined} joined · {stats.rewarded} {stats.rewarded === 1 ? "credit" : "credits"} earned
              {stats.pending > 0 ? ` · ${stats.pending} yet to add a resume` : ""}
            </p>
          </>
        )}
        {signedIn && failed && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">Could not load your referral code. Check your connection and reopen this page.</p>}
        {auth.status === "anon" && (
          <button type="button" onClick={auth.openAuth} className={`${btnGhost} w-full`}>
            Sign in to get your personal code
          </button>
        )}
        {auth.status === "off" && <p className="rounded-xl bg-tint px-3 py-2 text-[13px] font-medium text-royal">Referral credits open soon. You can already share Valky with your roommates.</p>}

        <a href={inviteWhatsappUrl(origin, code)} target="_blank" rel="noopener noreferrer" data-testid="ref-whatsapp" className={whatsappBtn}>
          <Icon name="chat" className="size-5" />
          Invite Roommates on WhatsApp
        </a>
        {note && (
          <p role="status" className="text-xs font-medium text-slate-600">
            {note}
          </p>
        )}
        {signedIn && (
          <p className="num text-xs text-slate-600">
            Up to {REFERRAL_DAILY_CAP} referral credits a day. Your code is random and never carries your name or email.
          </p>
        )}
      </section>

      <section data-testid="poster-card" aria-labelledby="poster-heading">
        <h2 id="poster-heading" className="mb-2 text-base font-bold tracking-tight">
          Hostel &amp; PG Notice Board
        </h2>
        <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-cream/60 p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold leading-snug text-amber-900">Download Hostel Notice Board Poster</p>
            <p className="mt-1 text-[13px] leading-snug text-slate-700">Print &amp; put on your PG notice board. Friends scan the QR to join with your code.</p>
            <button type="button" onClick={poster} disabled={busy || (signedIn && !code)} data-testid="poster-download" className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-300 bg-white px-3.5 text-sm font-bold text-ink disabled:opacity-50">
              {busy ? "Making poster…" : "Download Poster PDF"}
              <Icon name="download" className="size-4" />
            </button>
          </div>
          <span aria-hidden="true" className="shrink-0 rotate-6">
            <PosterArt width={74} height={96} />
          </span>
        </div>
      </section>
    </div>
  );
}
