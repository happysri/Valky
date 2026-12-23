"use client";

import { useEffect, useState } from "react";
import { KEYS, readStored, useHydrated, writeStored } from "@/lib/hooks";
import { POSTER_FILE_NAME, buildPoster } from "@/lib/poster";
import { REFERRAL_DAILY_CAP, inviteUrl, inviteWhatsappUrl, isRefCode, siteOrigin, type ReferralStats } from "@/lib/referral";
import { useAuth } from "./Auth";
import { Icon } from "./icons";
import { btnGhost, btnPrimary } from "./ui";

/** Remembers the code from an invite link (/?ref=CODE) until the visitor creates an account. */
export function useReferralCapture() {
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("ref")?.toUpperCase();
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
      setNote("Link copied.");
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

  return (
    <section aria-labelledby="refer-heading" className="glass rounded-xl p-4">
      <h2 id="refer-heading" className="flex items-center gap-2 font-semibold">
        <Icon name="sparkle" className="size-5 text-slate-400" />
        Refer &amp; Earn Resume Credits
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
        When a friend signs up with your link and adds their resume, you both get <strong className="font-semibold text-ink">+1 free resume download</strong>.
      </p>

      {signedIn && stats && (
        <>
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-slate-50 py-1.5 pl-3 pr-1.5">
            <span className="min-w-0 flex-1 select-all truncate text-[13px] font-medium" data-testid="ref-link">
              {link().replace(/^https?:\/\//, "")}
            </span>
            <button type="button" onClick={copy} aria-label="Copy referral link" className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-royal/10 text-royal">
              <Icon name="copy" className="size-4" />
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500" data-testid="ref-stats">
            Code <span className="font-semibold text-ink">{stats.code}</span> · {stats.joined} joined · {stats.rewarded} {stats.rewarded === 1 ? "credit" : "credits"} earned
            {stats.pending > 0 ? ` · ${stats.pending} yet to add a resume` : ""}
          </p>
        </>
      )}
      {signedIn && failed && <p className="mt-3 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-800">Could not load your referral link. Check your connection and reopen this page.</p>}
      {auth.status === "anon" && (
        <button type="button" onClick={auth.openAuth} className={`${btnGhost} mt-3 w-full`}>
          Sign in to get your personal link
        </button>
      )}
      {auth.status === "off" && <p className="mt-3 rounded-2xl bg-slate-50 px-3 py-2 text-[13px] text-slate-600">Accounts are not connected on this server, so invites cannot earn credits yet. You can still share Valky.</p>}

      <div className="mt-3 grid gap-2">
        <a href={inviteWhatsappUrl(origin, code)} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
          <Icon name="chat" className="size-4" />
          Invite Roommates on WhatsApp
        </a>
        <button type="button" onClick={poster} disabled={busy || (signedIn && !code)} className={btnGhost}>
          <Icon name="download" className="size-4" />
          {busy ? "Making poster…" : "Download PG Notice-Board Poster"}
        </button>
      </div>
      <p role="status" className="mt-2 text-xs font-medium text-slate-600">
        {note}
      </p>
      {signedIn && (
        <p className="text-xs text-slate-400">
          Up to {REFERRAL_DAILY_CAP} referral credits a day. Your link carries a random code, never your name or email.
        </p>
      )}
    </section>
  );
}
