"use client";

import { useEffect, useState } from "react";
import { KEYS, readStored, useHydrated, writeStored } from "@/lib/hooks";
import { POSTER_FILE_NAME, buildPoster } from "@/lib/poster";
import { REFERRAL_DAILY_CAP, inviteUrl, inviteWhatsappUrl, isRefCode, siteOrigin, type ReferralStats } from "@/lib/referral";
import { useAuth } from "./Auth";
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

  const whatsappBtn = "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-verified-ink px-5 text-[15px] font-bold text-white transition hover:brightness-95";
  return (
    <div className="grid gap-4">
      <section data-testid="refer-hero" aria-labelledby="refer-heading" className="rounded-3xl bg-royal p-5 text-white">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-white text-royal">
          <Icon name="gift" className="size-6" />
        </span>
        <h2 id="refer-heading" className="mt-3 text-[22px] font-extrabold">
          Share Valky, Earn Free Resume Credits!
        </h2>
        <p className="mt-1 text-sm font-medium">
          When a friend signs up with your link and adds their resume, you both get <strong className="font-bold">+1 free resume download</strong>.
        </p>
      </section>

      <section aria-label="Your referral code" className="card rounded-3xl p-4">
        {signedIn && stats && (
          <>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Your referral code</p>
            <div className="mt-2 flex items-center gap-2 rounded-2xl border-2 border-dashed border-royal bg-tint py-2 pl-4 pr-2">
              <span data-testid="ref-code" className="num min-w-0 flex-1 select-all break-all text-xl font-bold tracking-wide text-royal">
                VALKY-{stats.code}
              </span>
              <button type="button" onClick={copy} data-testid="ref-copy" aria-label="Copy my invite link" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-royal px-4 text-sm font-semibold text-white">
                <Icon name="copy" className="size-4" />
                Copy
              </button>
            </div>
            <p className="num mt-2 text-xs text-slate-600" data-testid="ref-stats">
              {stats.joined} joined · {stats.rewarded} {stats.rewarded === 1 ? "credit" : "credits"} earned
              {stats.pending > 0 ? ` · ${stats.pending} yet to add a resume` : ""}
            </p>
          </>
        )}
        {signedIn && failed && <p className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-800">Could not load your referral code. Check your connection and reopen this page.</p>}
        {auth.status === "anon" && (
          <button type="button" onClick={auth.openAuth} className={`${btnGhost} w-full`}>
            Sign in to get your personal code
          </button>
        )}
        {auth.status === "off" && <p className="rounded-2xl bg-tint px-3 py-2 text-[13px] font-medium text-royal">Referral credits open soon. You can already share Valky with your roommates.</p>}

        <a href={inviteWhatsappUrl(origin, code)} target="_blank" rel="noopener noreferrer" data-testid="ref-whatsapp" className={`${whatsappBtn} mt-4`}>
          <Icon name="chat" className="size-5" />
          Invite Roommates on WhatsApp
        </a>
        <p role="status" className="mt-2 text-xs font-medium text-slate-600">
          {note}
        </p>
        {signedIn && (
          <p className="num text-xs text-slate-600">
            Up to {REFERRAL_DAILY_CAP} referral credits a day. Your code is random and never carries your name or email.
          </p>
        )}
      </section>

      <section data-testid="poster-card" aria-labelledby="poster-heading" className="card rounded-3xl p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-tint text-royal">
            <Icon name="printer" className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="poster-heading" className="text-base font-extrabold">
              Hostel &amp; PG Notice Board
            </h2>
            <p className="text-[13px] text-slate-600">An A4 poster with your QR code. Print it and pin it where your hostel mates will see it.</p>
          </div>
        </div>
        <button type="button" onClick={poster} disabled={busy || (signedIn && !code)} className={`${btnAccent} mt-4 w-full`}>
          <Icon name="download" className="size-4" />
          {busy ? "Making poster…" : "Download A4 QR Poster"}
        </button>
      </section>
    </div>
  );
}
