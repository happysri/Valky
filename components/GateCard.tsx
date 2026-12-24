"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { offDayOf } from "@/lib/city";
import { ROLE_TYPES } from "@/lib/data";
import { ctcLabel, ctcRange, statedSalary } from "@/lib/ground";
import { KEYS, useHydrated, useStored } from "@/lib/hooks";
import { EMPTY_RESUME } from "@/lib/review";
import { localPitch } from "@/lib/survival";
import type { Resume, Walkin } from "@/lib/types";
import { Icon } from "./icons";

/** One factual line about who is hiring, built only from the listing. */
export function companyLine(w: Walkin) {
  const host = w.source === "direct" ? "hiring directly" : w.source === "drive" ? "running a hiring drive" : "listed (not verified by Valky)";
  return `${w.company} is ${host} for ${w.role} (${ROLE_TYPES[w.roleType]}) in ${w.area}.`;
}

/** The three role keywords to say aloud: the ones the candidate's resume also has come first. */
export function topKeywords(w: Pick<Walkin, "skills">, resume: Resume) {
  const mine = resume.skills.toLowerCase();
  return [...w.skills].sort((a, b) => Number(mine.includes(b.toLowerCase())) - Number(mine.includes(a.toLowerCase()))).slice(0, 3);
}

/**
 * "60-Sec Gate View": one calm screen to read in the queue, then put the phone away.
 * Company line, intro hook, three keywords and the pay range; nothing else.
 */
export function GateView({ walkin: w, onClose }: { walkin: Walkin; onClose: () => void }) {
  const [stored] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  const resume = { ...EMPTY_RESUME, ...stored };
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const pitch = localPitch(resume, w);
  const keywords = topKeywords(w, resume);
  const range = ctcRange(w);
  const stated = statedSalary(w);
  const label = "text-xs font-semibold uppercase tracking-wide text-royal";

  // Rendered on the page itself, not inside the card: a frosted card would trap a full-screen layer inside it.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`60-second gate view: ${w.company}`} className="fixed inset-0 z-[70] overflow-y-auto bg-mist print:hidden">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">60-Sec Gate View</p>
        <h2 className="mt-1 text-2xl font-bold leading-tight tracking-tight">{w.company}</h2>

        <dl className="mt-5 grid gap-5">
          <div>
            <dt className={label}>Company</dt>
            <dd className="mt-1 text-[17px] leading-snug">{companyLine(w)}</dd>
          </div>
          <div>
            <dt className={label}>Your 30-second intro</dt>
            <dd className="mt-1 text-[17px] leading-relaxed">
              {pitch ?? (
                <>
                  Good morning, I am [your name], a [degree] graduate. I am here for the {w.role} role at {w.company}.{" "}
                  <Link href="/resume" className="font-semibold text-royal underline">
                    Add your resume
                  </Link>{" "}
                  and this becomes your own intro.
                </>
              )}
            </dd>
          </div>
          <div>
            <dt className={label}>Say these 3 keywords</dt>
            <dd className="mt-1.5 flex flex-wrap gap-2">
              {keywords.length ? (
                keywords.map((k) => (
                  <span key={k} className="rounded-full bg-ink px-3.5 py-1.5 text-[15px] font-semibold text-white">
                    {k}
                  </span>
                ))
              ) : (
                <span className="text-[15px] text-slate-600">The post lists no skills. Lead with your degree and one project.</span>
              )}
            </dd>
          </div>
          <div>
            <dt className={label}>Expected CTC</dt>
            <dd className="mt-1 text-[17px] leading-snug">
              <strong className="text-xl font-bold">{ctcLabel(range)}</strong>
              <span className="block text-sm text-slate-600">
                {stated ? `Listing states ${stated}. ` : ""}Typical for {range.basis} freshers; an estimate.
              </span>
            </dd>
          </div>
        </dl>

        <div className="mt-auto pt-6">
          <button ref={closeRef} type="button" onClick={onClose} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-royal px-4 text-[15px] font-semibold text-white active:scale-[0.98]">
            <Icon name="check" className="size-4" />
            Got it. Phone on silent
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Amber tag on a drive dated on a Saturday, Sunday or fixed public holiday: offices are often shut. */
export function OffDayBadge({ walkin: w }: { walkin: Pick<Walkin, "dayOffset"> }) {
  // The date depends on today's clock, so it is worked out in the browser only.
  const hydrated = useHydrated();
  if (!hydrated) return null;
  const now = new Date();
  const off = offDayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() + w.dayOffset));
  if (!off) return null;
  return (
    <span title={off.label} className="inline-flex max-w-full items-center gap-1 rounded-2xl bg-amber-100 px-2.5 py-1 text-left text-xs font-semibold leading-snug text-amber-900">
      <Icon name="alert" className="size-3.5 shrink-0" />
      {off.kind === "holiday" ? "Holiday Drive" : "Weekend Drive"} — Verify Before Traveling
    </span>
  );
}
