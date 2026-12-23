"use client";

import Link from "next/link";
import { useState } from "react";
import { EMPTY_IDS, KEYS, useHydrated, useStored } from "@/lib/hooks";
import { useWalkins } from "@/lib/walkins";
import type { Walkin } from "@/lib/types";
import { FeedbackModal, canGiveFeedback, useMyFeedback } from "./Feedback";
import { Icon } from "./icons";
import { btnGhost } from "./ui";

/** The other two things the header button covers: feedback on a drive attended today, and a recruiter's own post. */
export function PasteExtras() {
  const walkins = useWalkins("all");
  const [saved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [mine] = useMyFeedback();
  const hydrated = useHydrated();
  const [open, setOpen] = useState<Walkin | null>(null);
  const eligible = hydrated ? walkins.filter((w) => saved.includes(w.id) && !mine[w.id] && canGiveFeedback(w, new Date())) : [];

  return (
    <>
      <section aria-labelledby="pe-feedback" className="glass mt-4 rounded-xl p-4">
        <h2 id="pe-feedback" className="text-base font-semibold">
          Attended a drive? Share feedback
        </h2>
        <p className="mt-0.5 text-sm text-slate-500">Six quick taps help the next candidate, and earn +1 resume download credit.</p>
        {eligible.length === 0 ? (
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-600">Feedback opens on the day of a drive saved in My Day, from its reporting time.</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {eligible.map((w) => (
              <li key={w.id} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{w.company}</span>
                  <span className="block truncate text-xs text-slate-500">{w.role}</span>
                </span>
                <button type="button" onClick={() => setOpen(w)} className={`${btnGhost} min-h-9 shrink-0`}>
                  <Icon name="chat" className="size-4" />
                  Give feedback
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="mt-4 text-center text-sm text-slate-500">
        Recruiter or HR?{" "}
        <Link href="/post" className="font-semibold text-royal">
          Post a verified walk-in
        </Link>
      </p>
      {open && <FeedbackModal walkin={open} onClose={() => setOpen(null)} />}
    </>
  );
}
