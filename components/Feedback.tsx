"use client";

import { useEffect, useState } from "react";
import {
  EXCLUSIVE,
  QUESTION_MAX,
  REALITY,
  ROUNDS,
  checkChips,
  checkQuestion,
  localInsights,
  summarise,
  type Insights,
  type LocalFeedback,
  type RealityKey,
  type RoundKey,
} from "@/lib/feedback";
import { KEYS, useStored } from "@/lib/hooks";
import type { Walkin } from "@/lib/types";
import { Modal, useAuth } from "./Auth";
import { Icon } from "./icons";
import { btnGhost, btnPrimary, inputCls } from "./ui";

const NO_FEEDBACK: Record<string, LocalFeedback> = {};

/** The user's own feedback, kept on the device (also how the app knows a drive is already reviewed). */
export function useMyFeedback() {
  return useStored<Record<string, LocalFeedback>>(KEYS.feedback, NO_FEEDBACK);
}

/** Feedback opens once a drive is under way: it is for today's drives that have started. */
export function canGiveFeedback(w: Pick<Walkin, "dayOffset" | "start">, now: Date) {
  // Pasted drives are not in Valky's shared listings, so there is nothing to attach feedback to.
  if ("community" in w && w.community) return false;
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return w.dayOffset === 0 && hhmm >= w.start;
}

/**
 * Ground insights for one drive: shared totals from the server when it is
 * connected, otherwise only what this user said, from the device.
 */
export function useInsights(driveId: string) {
  const [mine] = useMyFeedback();
  const own = mine[driveId];
  const [remote, setRemote] = useState<{ id: string; data: Insights } | null>(null);

  useEffect(() => {
    let live = true;
    fetch(`/api/feedback?drive=${encodeURIComponent(driveId)}`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<Insights>) : null))
      .then((data) => live && setRemote(data ? { id: driveId, data } : null))
      .catch(() => live && setRemote(null));
    return () => {
      live = false;
    };
    // Reload after the user submits their own feedback.
  }, [driveId, own?.at]);

  const shared = remote?.id === driveId;
  return { insights: shared ? remote.data : localInsights(own), shared, mine: own };
}

/* ---------- Chips ---------- */

function ChipGroup<K extends string>({
  label,
  hint,
  options,
  value,
  onToggle,
}: {
  label: string;
  hint: string;
  options: readonly { key: K; label: string }[];
  value: K[];
  onToggle: (key: K) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{label}</legend>
      <p className="text-xs text-slate-500">{hint}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = value.includes(o.key);
          return (
            <button
              key={o.key}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(o.key)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition active:scale-[0.97] ${
                on ? "bg-royal text-white" : "border border-line bg-white text-slate-700"
              }`}
            >
              {on && <Icon name="check" className="size-4" />}
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/* ---------- Modal ---------- */

export function FeedbackModal({ walkin: w, onClose }: { walkin: Walkin; onClose: () => void }) {
  const auth = useAuth();
  const [mine, setMine] = useMyFeedback();
  const [reality, setReality] = useState<RealityKey[]>([]);
  const [rounds, setRounds] = useState<RoundKey[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const already = mine[w.id];
  const questionCheck = checkQuestion(question);

  const toggleReality = (key: RealityKey) => {
    setError(null);
    setReality((list) => {
      if (list.includes(key)) return list.filter((k) => k !== key);
      // Picking one side of the salary pair clears the other.
      const other = EXCLUSIVE.includes(key) ? EXCLUSIVE.find((k) => k !== key) : undefined;
      return [...list.filter((k) => k !== other), key];
    });
  };

  const keep = (shared: boolean) =>
    setMine((all) => ({ ...all, [w.id]: { reality, rounds, question: questionCheck.ok ? questionCheck.value : null, at: new Date().toISOString(), shared } }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const chips = checkChips(reality, rounds);
    if (!chips.ok) return setError(chips.reason);
    if (!questionCheck.ok) return setError(questionCheck.reason);
    if (auth.status === "anon") return auth.openAuth();
    if (auth.status === "off") {
      keep(false);
      return setDone("Saved on this phone. Sharing with other students and the free credit need accounts, which are not connected on this server yet.");
    }

    setBusy(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ drive: w.id, reality, rounds, question: questionCheck.value }),
      });
      const data = (await res.json().catch(() => null)) as { rewarded?: boolean; code?: string; message?: string } | null;
      if (res.ok) {
        keep(true);
        await auth.refresh();
        return setDone(
          data?.rewarded
            ? "Thank you. +1 free resume download credit added."
            : "Thank you. Your feedback is shared. You have reached today's limit for feedback credits.",
        );
      }
      if (data?.code === "already_submitted") {
        keep(true);
        return setDone("You have already shared feedback for this drive.");
      }
      setError(data?.message ?? "Could not send your feedback. Please try again.");
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  };

  if (done || already) {
    return (
      <Modal title="Share Today's Drive Experience" onClose={onClose}>
        <div className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800" role="status">
          <p className="flex items-start gap-2 font-medium">
            <Icon name="check" className="mt-0.5 size-5 shrink-0" />
            {done ?? "You have already shared feedback for this drive. Thank you."}
          </p>
        </div>
        <button type="button" onClick={onClose} className={`${btnPrimary} mt-4 w-full`}>
          Done
        </button>
      </Modal>
    );
  }

  return (
    <Modal title="Share Today's Drive Experience" onClose={onClose}>
      <p className="-mt-3 text-sm text-slate-500">
        {w.company} · {w.role}
      </p>
      <form onSubmit={submit} className="mt-4 grid gap-5">
        <ChipGroup label="Reality Check" hint="Tap what was true for you." options={REALITY} value={reality} onToggle={toggleReality} />
        <ChipGroup
          label="Actual Rounds Faced"
          hint="Tap every round you sat."
          options={ROUNDS}
          value={rounds}
          onToggle={(key) => (setError(null), setRounds((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key])))}
        />
        <label className="block">
          <span className="text-sm font-semibold">1 Question Asked Today</span>
          <span className="block text-xs text-slate-500">Optional. Only the interview question: no names, links or numbers.</span>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value.slice(0, QUESTION_MAX))}
            maxLength={QUESTION_MAX}
            placeholder="e.g. Difference between SQL DELETE and TRUNCATE"
            aria-invalid={!questionCheck.ok}
            className={`${inputCls} mt-2`}
          />
          <span className="mt-1 flex justify-between gap-3 text-xs">
            <span className="text-red-700">{questionCheck.ok ? "" : questionCheck.reason}</span>
            <span className="shrink-0 tabular-nums text-slate-400">
              {question.length}/{QUESTION_MAX}
            </span>
          </span>
        </label>

        {error && (
          <p role="alert" className="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <div>
          <button type="submit" disabled={busy || auth.status === "loading" || !questionCheck.ok} className={`${btnPrimary} w-full`}>
            {busy ? "Sending…" : auth.status === "anon" ? "Sign in to share" : "Share feedback"}
          </button>
          <p className="mt-2 text-center text-xs text-slate-500">
            {auth.status === "off"
              ? "Stays on this phone until accounts are connected."
              : "Shared without your name. Earns +1 free resume download, once per drive."}
          </p>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- Ground insights (inside the walk-in detail sheet) ---------- */

const ago = (iso: string) => {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
};

export function GroundInsights({ walkin: w, onShare }: { walkin: Walkin; onShare: () => void }) {
  const { insights, shared, mine } = useInsights(w.id);
  const [open, setOpen] = useState(false);
  const summary = summarise(insights);
  const n = insights.attendees;
  const eligible = canGiveFeedback(w, new Date());

  return (
    <section className="mt-4 rounded-2xl bg-slate-50">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-12 w-full items-center gap-2 px-3 text-left text-sm font-semibold"
      >
        <Icon name="chat" className="size-4 shrink-0 text-slate-400" />
        <span className="flex-1">
          Ground Feedback ({n} {n === 1 ? "attendee" : "attendees"})
        </span>
        <Icon name="chevron" className={`size-4 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="grid gap-3 px-3 pb-3">
          {n === 0 ? (
            <p className="text-sm text-slate-500">No feedback yet. The first attendee to share helps everyone after them.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5">
                {summary.reality.map((b) => (
                  <span key={b.key} className="rounded-full bg-royal/10 px-2.5 py-1 text-xs font-semibold text-royal">
                    {b.text}
                  </span>
                ))}
                {summary.rounds && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{summary.rounds}</span>}
              </div>
              {insights.questions.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Questions asked today</p>
                  <ul className="mt-1.5 grid gap-1.5">
                    {insights.questions.map((q, i) => (
                      <li key={i} className="rounded-xl bg-white px-3 py-2 text-sm">
                        {q.text}
                        <span className="block text-xs text-slate-400">{ago(q.at)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="text-xs text-slate-500">
                {shared
                  ? "Reported by attendees, not checked by Valky. Experiences differ from person to person."
                  : "Only your own feedback, saved on this phone."}
              </p>
            </>
          )}
          {mine ? (
            <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
              <Icon name="check" className="size-4" />
              You shared your experience
            </p>
          ) : eligible ? (
            <button type="button" onClick={onShare} className={btnGhost}>
              Share Today&rsquo;s Drive Experience
            </button>
          ) : (
            <p className="text-xs text-slate-500">You can share your experience once this drive has started.</p>
          )}
        </div>
      )}
    </section>
  );
}
