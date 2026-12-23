"use client";

import { fitSummary, hasUnstated } from "@/lib/eligibility";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { time12, timeWindow } from "@/lib/format";
import { mapsPlaceUrl } from "@/lib/geo";
import { lateReturn } from "@/lib/ground";
import { KEYS, useConsent, useOnline, useStored } from "@/lib/hooks";
import { isMultiDay, megaLabel } from "@/lib/multiday";
import { EMPTY_RESUME } from "@/lib/review";
import { FLAG_THRESHOLD, SHIFT_LABEL, localPitch, makeGatePass } from "@/lib/survival";
import type { AttendedHistory, GatePass, Resume, Walkin } from "@/lib/types";
import { Modal } from "./Auth";
import { GroundInsights } from "./Feedback";
import { GateBanner } from "./Gate";
import { CtcCard, FrameHelper, SafetyBlock } from "./Ground";
import { Icon } from "./icons";
import { InsiderBrief } from "./MultiDay";
import { DayLabel, btnGhost, btnPrimary } from "./ui";

export const NO_PASSES: Record<string, GatePass> = {};
export const NO_HISTORY: AttendedHistory = {};

const longDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

/* ---------- Small shared badges ---------- */

export function QuietPill({ children }: { children: ReactNode }) {
  return <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">{children}</span>;
}

/** Shift, cab and bond: quiet, so they never compete with the verification badge. */
export function PerkPills({ walkin: w }: { walkin: Pick<Walkin, "shift" | "cab" | "noBond"> & { end?: string } }) {
  return (
    <>
      {w.shift && <QuietPill>{SHIFT_LABEL[w.shift]}</QuietPill>}
      {w.cab ? <QuietPill>2-Way Cab</QuietPill> : lateReturn({ shift: w.shift, end: w.end ?? "" }) && <QuietPill>No Cab Stated</QuietPill>}
      {w.noBond && <QuietPill>No Bond</QuietPill>}
    </>
  );
}

export function Rounds({ rounds }: { rounds: string[] }) {
  return <>{rounds.length ? rounds.join(" • ") : "Rounds not stated"}</>;
}

export function ScamFlag({ count }: { count: number }) {
  if (count < FLAG_THRESHOLD) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
      <Icon name="flag" className="size-3.5" />
      Flagged · {count} fee reports
    </span>
  );
}

export function CooldownBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
      <Icon name="clock" className="size-3.5" />
      Cooldown Warning (90-Day Policy)
    </span>
  );
}

/* ---------- Gate pass ---------- */

/** Saved gate passes live only in localStorage, so they open with no network at all. */
export function useGatePasses() {
  const [passes, setPasses] = useStored<Record<string, GatePass>>(KEYS.passes, NO_PASSES);
  const save = (w: Walkin) => setPasses((p) => ({ ...p, [w.id]: makeGatePass(w, new Date()) }));
  const remove = (id: string) =>
    setPasses((p) => {
      const next = { ...p };
      delete next[id];
      return next;
    });
  return { passes, save, remove };
}

export function GatePassModal({ pass, onClose, onRemove }: { pass: GatePass; onClose: () => void; onRemove: () => void }) {
  const rows: [string, string][] = [
    ["Walk-in ID", pass.ref],
    ["Ask for", pass.hr],
    ["Report to", pass.floor],
    ["Landmark", pass.landmark],
    ["Address", pass.venue],
  ];
  return (
    <Modal title="Gate Pass" onClose={onClose}>
      <div className="rounded-xl border border-royal/20 bg-white p-4">
        <p className="text-lg font-bold leading-snug">{pass.company}</p>
        <p className="text-sm text-slate-500">{pass.role}</p>
        <p className="mt-2 text-sm font-semibold text-royal">
          {longDate(pass.date)} · {time12(pass.start)} – {time12(pass.end)}
        </p>
        <dl className="mt-3 grid gap-2 border-t border-dashed border-slate-200 pt-3 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[5.5rem_1fr] gap-2">
              <dt className="text-slate-500">{label}</dt>
              <dd className={`font-medium ${label === "Walk-in ID" ? "font-mono tracking-wide" : ""}`}>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 border-t border-dashed border-slate-200 pt-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Carry</p>
        <ul className="mt-1.5 grid gap-1 text-sm">
          {pass.documents.map((d) => (
            <li key={d} className="flex items-center gap-2">
              <Icon name="check" className="size-4 shrink-0 text-emerald-600" />
              {d}
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 flex items-center gap-2 text-xs text-slate-500">
        <Icon name="wifiOff" className="size-4 shrink-0" />
        Saved on this phone. Opens without internet.
      </p>
      <button type="button" onClick={onRemove} className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-slate-500 hover:text-red-600">
        Remove this gate pass
      </button>
    </Modal>
  );
}

/* ---------- 30-second pitch ---------- */

export function Pitch({ walkin: w }: { walkin: Walkin }) {
  const [storedResume] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  const resume = useMemo(() => ({ ...EMPTY_RESUME, ...storedResume }), [storedResume]);
  const [consent] = useConsent();
  const online = useOnline();
  const instant = useMemo(() => localPitch(resume, w), [resume, w]);
  const [ai, setAi] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!instant) {
    return (
      <div className="rounded-2xl bg-white p-4 text-sm text-slate-600">
        Add your name, skills and education to your resume and Valky will write your pitch from it.
        <Link href="/resume" className={`${btnGhost} mt-3 w-full`}>
          <Icon name="file" className="size-4" />
          Fill in my resume
        </Link>
      </div>
    );
  }

  const pitch = ai ?? instant;
  const polish = async () => {
    setNote(null);
    setBusy(true);
    try {
      const res = await fetch("/api/pitch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume, target: { role: w.role, company: w.company, skills: w.skills } }),
      });
      const data = (await res.json().catch(() => null)) as { pitch?: string; code?: string } | null;
      if (res.ok && data?.pitch) setAi(data.pitch);
      else setNote(data?.code === "not_configured" ? "Live AI is not connected yet. This is the instant version." : "The AI could not write it just now. This is the instant version.");
    } catch {
      setNote("Could not reach the AI. This is the instant version.");
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(pitch);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNote("Could not copy. Press and hold the text to copy it.");
    }
  };

  return (
    <div className="rounded-2xl bg-royal/5 p-4" aria-live="polite">
      <p className="text-xs font-semibold uppercase tracking-wide text-royal">
        {ai ? "AI-polished" : "Instant"} · about {Math.round((pitch.split(/\s+/).length / 150) * 60)} seconds aloud
      </p>
      <p className="mt-2 text-[15px] leading-relaxed">{pitch}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={copy} className={btnGhost}>
          <Icon name={copied ? "check" : "copy"} className="size-4" />
          {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" onClick={polish} disabled={busy || !consent.granted || !online} className={btnGhost}>
          <Icon name="sparkle" className="size-4" />
          {busy ? "Writing…" : "Polish with AI"}
        </button>
      </div>
      {!consent.granted && (
        <p className="mt-2 text-xs text-slate-500">
          AI polish sends your resume to the AI service, so it needs your consent in{" "}
          <Link href="/profile" className="font-semibold text-royal">
            Profile Settings
          </Link>
          .
        </p>
      )}
      {note && <p className="mt-2 text-xs text-amber-800">{note}</p>}
      <p className="mt-2 text-xs text-slate-500">Written only from your resume. Say it aloud twice before your turn.</p>
      <div className="mt-2 border-t border-royal/10 pt-2">
        <FrameHelper kind="pitch" role={w.role} company={w.company} />
      </div>
    </div>
  );
}
