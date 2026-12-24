"use client";

import Link from "next/link";
import { useState } from "react";
import { EMPTY_IDS, KEYS, toggle, useHydrated, useStored } from "@/lib/hooks";
import { NO_JOURNEY, NO_MOCKS, REJECTIONS_NEEDED, skillFixes, weekLabel, weekShareText, weekStats, type Journey } from "@/lib/progress";
import { Icon } from "./icons";
import { btnGhost } from "./ui";

/** "My Weekly Job-Hunt Progress": this week's effort, counted on the device, with a share button. */
export function WeeklyCard() {
  const [journey] = useStored<Journey>(KEYS.journey, NO_JOURNEY);
  const [mocks] = useStored<string[]>(KEYS.mocks, NO_MOCKS);
  const hydrated = useHydrated();
  const [shared, setShared] = useState<"copied" | "failed" | null>(null);
  // The week depends on the clock, so it is worked out in the browser only.
  if (!hydrated) return null;
  const stats = weekStats(journey, mocks, new Date());
  const tiles = [
    { label: "Drives attended", value: stats.attended, tone: "text-royal" },
    { label: "Mock rounds completed", value: stats.mocks, tone: "text-royal" },
    { label: "Final rounds reached", value: stats.finals, tone: "text-emerald-700" },
  ];
  const quiet = stats.attended + stats.mocks + stats.finals === 0;

  const share = async () => {
    const text = weekShareText(stats);
    setShared(null);
    try {
      if (navigator.share) return void (await navigator.share({ text }));
      await navigator.clipboard.writeText(text);
      setShared("copied");
    } catch (err) {
      // Closing the share sheet is not a failure.
      if ((err as Error)?.name !== "AbortError") setShared("failed");
    }
  };

  return (
    <section aria-labelledby="week-heading" className="card rounded-xl p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="week-heading" className="font-semibold">
          My Weekly Job-Hunt Progress
        </h2>
        <span className="shrink-0 text-xs text-slate-600">{weekLabel(stats)}</span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl bg-slate-50 p-2.5 text-center">
            <dd className={`text-2xl font-bold ${t.tone}`}>{t.value}</dd>
            <dt className="mt-0.5 text-xs font-medium leading-tight text-slate-600">{t.label}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-slate-600">
        {quiet
          ? "Mark a drive Attended or finish a mock round and it counts here."
          : "Every drive and every mock round is practice the next panel will notice."}
      </p>
      <button type="button" onClick={share} className={`${btnGhost} mt-3 w-full`}>
        <Icon name="navigate" className="size-4" />
        Share my progress
      </button>
      <p role="status" className="mt-1 text-center text-xs font-medium text-slate-600">
        {shared === "copied" ? "Copied. Paste it in any chat." : shared === "failed" ? "Could not share from this browser." : ""}
      </p>
    </section>
  );
}

/** Shown once three drives in one category are marked Not Selected: what to revise over three days. */
export function SkillFixCards() {
  const [journey] = useStored<Journey>(KEYS.journey, NO_JOURNEY);
  const [done, setDone] = useStored<string[]>(KEYS.fix, EMPTY_IDS);
  const fixes = skillFixes(journey);
  if (fixes.length === 0) return null;

  return (
    <>
      {fixes.map((fix) => (
        <section key={fix.category} aria-label={`3-Day Targeted Skill Fix: ${fix.label}`} className="card rounded-xl border-amber-300/60! p-4">
          <h2 className="flex items-center gap-2 font-semibold">
            <Icon name="sparkle" className="size-5 text-amber-700" />
            3-Day Targeted Skill Fix · {fix.label}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {fix.companies.length} {fix.label} drives marked Not Selected ({fix.companies.slice(0, REJECTIONS_NEEDED).join(", ")}
            {fix.companies.length > REJECTIONS_NEEDED ? "…" : ""}). That is a pattern you can fix. Revise these before your next drive.
          </p>
          {fix.rounds.length > 0 && (
            <p className="mt-2 text-[13px] text-slate-600">
              <span className="font-semibold text-ink">Rounds these drives had: </span>
              {fix.rounds.map((r) => `${r.name} (${r.count} of ${fix.companies.length})`).join(" · ")}
            </p>
          )}
          <ol className="mt-3 grid gap-2">
            {fix.days.map((d, i) => {
              const key = `${fix.category}|${i + 1}`;
              const ticked = done.includes(key);
              return (
                <li key={key} className="rounded-2xl bg-slate-50 p-3">
                  <label className="flex cursor-pointer items-center gap-3">
                    <input type="checkbox" checked={ticked} onChange={() => setDone((list) => toggle(list, key))} className="size-5 shrink-0 rounded-md accent-[var(--color-royal)]" />
                    <span className={`text-sm font-semibold ${ticked ? "text-slate-600 line-through" : ""}`}>
                      Day {i + 1}: {d.title}
                    </span>
                  </label>
                  {!ticked && (
                    <ul className="mt-2 grid list-disc gap-1 pl-10 text-[13px] leading-snug text-slate-600">
                      {d.topics.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
          <Link href="/interview" className={`${btnGhost} mt-3 w-full`}>
            <Icon name="chat" className="size-4" />
            Practise a mock round
          </Link>
          <p className="mt-2 text-xs text-slate-600">A general revision plan for this category, not feedback from the companies.</p>
        </section>
      ))}
    </>
  );
}
