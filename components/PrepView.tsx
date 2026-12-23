"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { DrivePicker, useDrivePick } from "./DrivePicker";
import { FrameHelper } from "./Ground";
import { Icon } from "./icons";
import { QueuePractice } from "./QueuePractice";
import { PageHeader, Tabs, btnPrimary } from "./ui";
import { Pitch } from "./WalkinExtras";

type Tab = "pitch" | "english" | "queue" | "mock";

/** AI Mock Prep: the four things to rehearse, one at a time, for the drive picked at the top. */
export function PrepView() {
  const t = useT();
  const pick = useDrivePick();
  const w = pick.walkin;
  const [tab, setTab] = useState<Tab>("pitch");
  const [practice, setPractice] = useState<"jam" | "typing" | null>(null);

  return (
    <>
      <PageHeader title={t("Pocket Coach")} subtitle="Rehearse for the exact company and role." />
      <DrivePicker pick={pick} label="Preparing for" />
      <Tabs
        label="Prep tools"
        value={tab}
        onChange={setTab}
        tabs={[
          ["pitch", "30-Sec Pitch"],
          ["english", "English Coach"],
          ["queue", "JAM / Typing"],
          ["mock", "AI Mock"],
        ]}
      />

      {!w ? (
        <p className="glass rounded-2xl p-4 text-sm text-slate-600">No drives listed in this city yet.</p>
      ) : (
        <>
          {tab === "pitch" && (
            <section aria-label="30-second gate pitch" className="glass rounded-2xl p-3.5">
              <h2 className="text-sm font-bold">30-Sec Gate Pitch · {w.company}</h2>
              <div className="mt-2">
                <Pitch walkin={w} />
              </div>
            </section>
          )}

          {tab === "english" && (
            <section aria-label="Tenglish to English coach" className="glass rounded-2xl p-3.5">
              <h2 className="text-sm font-bold">Telugu / Tenglish → confident English</h2>
              <p className="mt-1 text-[13px] text-slate-600">Type what you want to say the way you think it. You get it back as short, easy-to-say interview English.</p>
              <div className="mt-2 grid gap-1">
                <FrameHelper kind="pitch" role={w.role} company={w.company} />
              </div>
            </section>
          )}

          {tab === "queue" && (
            <div className="grid gap-2">
              {(
                [
                  ["jam", "mic", "JAM Practice", "Speak on a random topic for 60 seconds."],
                  ["typing", "grid", "Typing Practice", w.rounds.some((r) => /typing/i.test(r)) ? "This drive lists a typing round." : "60-second speed and accuracy test."],
                ] as const
              ).map(([key, icon, label, hint]) => (
                <button key={key} type="button" onClick={() => setPractice(key)} className="glass flex min-h-16 items-center gap-3 rounded-2xl p-3 text-left">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                    <Icon name={icon} className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{label}</span>
                    <span className="block text-xs text-slate-500">{hint}</span>
                  </span>
                  <Icon name="chevron" className="size-4 -rotate-90 text-slate-400" />
                </button>
              ))}
            </div>
          )}

          {tab === "mock" && (
            <section aria-label="AI mock interview" className="glass rounded-2xl p-3.5">
              <h2 className="text-sm font-bold">AI Mock Interview · {w.role}</h2>
              <p className="mt-1 text-[13px] text-slate-600">Flashcards for this role, then a five-question round with feedback on each answer. Without the AI service you get an offline practice round.</p>
              <Link href={`/interview?drive=${encodeURIComponent(w.id)}`} className={`${btnPrimary} mt-3 w-full`}>
                <Icon name="chat" className="size-4" />
                Start mock interview
              </Link>
            </section>
          )}
        </>
      )}
      {practice && <QueuePractice startWith={practice} onClose={() => setPractice(null)} />}
    </>
  );
}
