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
  const [practice, setPractice] = useState(false);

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
          ["queue", "JAM · 60 sec"],
          ["mock", "Mock Round"],
        ]}
      />

      {!w ? (
        <p className="card rounded-2xl p-4 text-sm text-slate-600">No drives listed in this city yet.</p>
      ) : (
        <>
          {tab === "pitch" && (
            <section aria-label="30-second gate pitch" className="card rounded-2xl p-3.5">
              <h2 className="text-sm font-bold">30-Sec Gate Pitch · {w.company}</h2>
              <div className="mt-2">
                <Pitch walkin={w} />
              </div>
            </section>
          )}

          {tab === "english" && (
            <section aria-label="Tenglish to English coach" className="card rounded-2xl p-3.5">
              <h2 className="text-sm font-bold">Telugu / Tenglish → confident English</h2>
              <p className="mt-1 text-[13px] text-slate-600">Type what you want to say the way you think it. You get ready, easy-to-say interview sentences for it.</p>
              <div className="mt-2 grid gap-1">
                <FrameHelper kind="pitch" role={w.role} company={w.company} />
              </div>
            </section>
          )}

          {tab === "queue" && (
            <div className="grid gap-2">
              {(
                [
                  ["jam", "mic", "JAM Practice", "Speak for 60 seconds. Valky scores your pace, pauses and fillers."],
                ] as const
              ).map(([key, icon, label, hint]) => (
                <button key={key} type="button" onClick={() => setPractice(true)} className="card flex min-h-16 items-center gap-3 rounded-2xl p-3 text-left">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tint text-royal">
                    <Icon name={icon} className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{label}</span>
                    <span className="block text-xs text-slate-600">{hint}</span>
                  </span>
                  <Icon name="chevron" className="size-4 -rotate-90 text-slate-600" />
                </button>
              ))}
            </div>
          )}

          {tab === "mock" && (
            <section aria-label="AI mock interview" className="card rounded-2xl p-3.5">
              <h2 className="text-sm font-bold">Mock Interview · {w.role}</h2>
              <p className="mt-1 text-[13px] text-slate-600">Flashcards for this role, then a five-question round. Type or speak each answer and get a score, the points you missed and how a strong answer is built.</p>
              <Link href={`/interview?drive=${encodeURIComponent(w.id)}`} className={`${btnPrimary} mt-3 w-full`}>
                <Icon name="chat" className="size-4" />
                Start mock interview
              </Link>
            </section>
          )}
        </>
      )}
      {practice && <QueuePractice onClose={() => setPractice(false)} />}
    </>
  );
}
