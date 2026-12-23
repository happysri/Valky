"use client";

import { useState } from "react";
import { KEYS, useStored } from "@/lib/hooks";
import { NO_JOURNEY, type Journey } from "@/lib/progress";
import type { AttendedHistory, Walkin } from "@/lib/types";
import { FeedbackModal, canGiveFeedback, useMyFeedback } from "./Feedback";
import { Icon } from "./icons";
import { NO_HISTORY } from "./WalkinExtras";

export type Status = "saved" | "attended" | "shortlisted";
type StatusMap = Record<string, Exclude<Status, "saved">>;
const NO_STATUS: StatusMap = {};

const STATUSES: { value: Status; label: string; tone: string }[] = [
  { value: "saved", label: "Saved", tone: "text-royal" },
  { value: "attended", label: "Attended", tone: "text-violet-700" },
  { value: "shortlisted", label: "Shortlisted", tone: "text-emerald-700" },
];

/**
 * How far each saved drive got. Saved / Attended / Shortlisted syncs with the account;
 * "Reached final round" and "Not Selected" stay on this device only.
 */
export function useTracker() {
  const [statuses, setStatuses] = useStored<StatusMap>(KEYS.status, NO_STATUS);
  const [, setHistory] = useStored<AttendedHistory>(KEYS.history, NO_HISTORY);
  const [journey, setJourney] = useStored<Journey>(KEYS.journey, NO_JOURNEY);
  const statusOf = (id: string): Status => statuses[id] ?? "saved";

  const setStatus = (w: Walkin, status: Status) => {
    setStatuses((s) => {
      const next = { ...s };
      if (status === "saved") delete next[w.id];
      else next[w.id] = status;
      return next;
    });
    setJourney((j) => {
      const next = { ...j };
      if (status === "saved") delete next[w.id];
      else {
        const entry = next[w.id] ?? { company: w.company, category: w.roleType, rounds: w.rounds, attendedAt: new Date().toISOString() };
        // Shortlisted and Not Selected cannot both be true.
        next[w.id] = status === "shortlisted" ? { ...entry, rejectedAt: undefined } : entry;
      }
      return next;
    });
    // Attendance history drives the 90-day cooldown warning on later drives by the same company.
    setHistory((h) => {
      const next = { ...h };
      if (status === "saved") {
        if (next[w.company]?.walkinId === w.id) delete next[w.company];
      } else if (next[w.company]?.walkinId !== w.id) {
        next[w.company] = { walkinId: w.id, at: new Date().toISOString() };
      }
      return next;
    });
  };

  const markResult = (w: Walkin, mark: "final" | "rejected") => {
    const now = new Date().toISOString();
    // A drive marked Attended before this device kept results (or on another device) gets its record now.
    const entry = journey[w.id] ?? { company: w.company, category: w.roleType, rounds: w.rounds, attendedAt: now };
    if (mark === "final") return setJourney((j) => ({ ...j, [w.id]: { ...entry, finalAt: entry.finalAt ? undefined : now } }));
    const rejecting = !entry.rejectedAt;
    setJourney((j) => ({ ...j, [w.id]: { ...entry, rejectedAt: rejecting ? now : undefined } }));
    // A drive marked Not Selected goes back from Shortlisted to Attended.
    if (rejecting && statuses[w.id] === "shortlisted") setStatuses((s) => ({ ...s, [w.id]: "attended" }));
  };

  /** Forget everything about a drive that is removed from My Day (the cooldown history is kept on purpose). */
  const forget = (id: string) =>
    setStatuses((s) => {
      const next = { ...s };
      delete next[id];
      return next;
    });

  return { statusOf, setStatus, markResult, forget, journey };
}

/** Status switch for one drive, with the result marks and the feedback prompt once it is attended. */
export function StatusControl({ walkin: w }: { walkin: Walkin }) {
  const { statusOf, setStatus, markResult, journey } = useTracker();
  const [myFeedback] = useMyFeedback();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const status = statusOf(w.id);

  return (
    <div className="grid gap-2">
      <div role="group" aria-label={`Status for ${w.company}`} className="inline-flex w-fit rounded-full bg-slate-100 p-1">
        {STATUSES.map((s) => {
          const on = status === s.value;
          return (
            <button
              key={s.value}
              type="button"
              aria-pressed={on}
              onClick={() => setStatus(w, s.value)}
              className={`min-h-8 rounded-full px-3 text-[13px] font-semibold transition ${on ? `bg-white shadow-sm ${s.tone}` : "text-slate-500"}`}
            >
              {s.label}
            </button>
          );
        })}
      </div>
      {status !== "saved" && (
        <div role="group" aria-label={`Result at ${w.company}`} className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["final", "Reached final round", Boolean(journey[w.id]?.finalAt), "border-emerald-600 bg-emerald-600 text-white"],
              ["rejected", "Not Selected", Boolean(journey[w.id]?.rejectedAt), "border-slate-700 bg-slate-700 text-white"],
            ] as const
          ).map(([mark, label, on, tone]) => (
            <button
              key={mark}
              type="button"
              aria-pressed={on}
              onClick={() => markResult(w, mark)}
              className={`min-h-8 rounded-full border px-3 text-[13px] font-medium transition ${on ? tone : "border-slate-300 bg-white text-slate-600"}`}
            >
              {label}
            </button>
          ))}
          {myFeedback[w.id] ? (
            <span className="inline-flex items-center gap-1 text-[13px] font-medium text-emerald-700">
              <Icon name="check" className="size-4" />
              Experience shared
            </span>
          ) : (
            canGiveFeedback(w, new Date()) && (
              <button type="button" onClick={() => setFeedbackOpen(true)} className="inline-flex min-h-8 items-center gap-1 text-[13px] font-semibold text-royal">
                <Icon name="chat" className="size-4" />
                Share experience · +1 credit
              </button>
            )
          )}
        </div>
      )}
      {feedbackOpen && <FeedbackModal walkin={w} onClose={() => setFeedbackOpen(false)} />}
    </div>
  );
}
