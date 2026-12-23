"use client";

import { useState } from "react";
import { MORNING_CHECKLIST } from "@/lib/places";
import { time12 } from "@/lib/format";
import { useHydrated } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { DrivePicker, useDrivePick } from "./DrivePicker";
import { GateView } from "./GateCard";
import { downloadIcs } from "./MultiDay";
import { Icon } from "./icons";
import { PageHeader } from "./ui";
import { GatePassModal, useGatePasses } from "./WalkinExtras";

/** Gate Pass: the two things to open at the gate. Both are kept on the phone and need no network. */
export function GatePassView() {
  const t = useT();
  const pick = useDrivePick();
  const w = pick.walkin;
  const hydrated = useHydrated();
  const { passes, save, remove } = useGatePasses();
  const [openId, setOpenId] = useState<string | null>(null);
  const [cheat, setCheat] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const [calendar, setCalendar] = useState(false);
  const open = openId ? passes[openId] : undefined;
  const has = Boolean(hydrated && w && passes[w.id]);
  const stored = hydrated ? Object.values(passes) : [];

  return (
    <>
      <PageHeader title={t("Gate Pass")} subtitle="Saved on this phone. Opens with no network." />
      <DrivePicker pick={pick} />
      {w && (
        <div className="grid gap-2">
          <button
            type="button"
            onClick={() => {
              if (!passes[w.id]) save(w);
              setOpenId(w.id);
            }}
            className="glass flex min-h-16 items-center gap-3 rounded-2xl p-3 text-left"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-verified">
              <Icon name="ticket" className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">{has ? "View Offline Gate Pass" : "Save Offline Gate Pass"}</span>
              <span className="block text-xs text-slate-500">Reference, HR name, floor and landmark for {w.company}.</span>
            </span>
            {has && <Icon name="check" className="size-5 shrink-0 text-verified" />}
          </button>
          <button type="button" onClick={() => setCheat(true)} className="glass flex min-h-16 items-center gap-3 rounded-2xl p-3 text-left">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-royal">
              <Icon name="clock" className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">60-Sec Pre-Lock Cheat Card</span>
              <span className="block text-xs text-slate-500">Company line, your intro, 3 keywords and the pay range on one screen.</span>
            </span>
            <Icon name="chevron" className="size-4 shrink-0 -rotate-90 text-slate-400" />
          </button>
          <section aria-label="7:30 AM checklist" className="glass rounded-2xl p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold">7:30 AM checklist</h2>
              <span className="text-xs font-semibold tabular-nums text-slate-500">
                {ticked.length}/{MORNING_CHECKLIST.length} packed
              </span>
            </div>
            <ul className="mt-2 grid grid-cols-2 gap-1.5">
              {MORNING_CHECKLIST.map((item) => {
                const on = ticked.includes(item);
                return (
                  <li key={item}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => setTicked((l) => (on ? l.filter((x) => x !== item) : [...l, item]))}
                      className={`flex min-h-10 w-full items-center gap-2 rounded-xl border px-2.5 text-left text-[13px] font-semibold ${on ? "border-emerald-200 bg-emerald-50 text-verified" : "border-white/80 bg-white/70 text-slate-700"}`}
                    >
                      <span className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${on ? "border-verified bg-verified text-white" : "border-slate-300"}`}>{on && <Icon name="check" className="size-3.5" />}</span>
                      {item}
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => {
                downloadIcs(w);
                setCalendar(true);
              }}
              className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-white/80 bg-white/70 text-[13px] font-semibold text-royal ring-1 ring-slate-900/5"
            >
              <Icon name="bell" className="size-4" />
              Add {time12(w.start)} drive to Calendar (.ics)
            </button>
            {calendar && (
              <p role="status" className="mt-1.5 text-xs text-slate-500">
                Calendar file downloaded. Made on this phone; nothing was sent anywhere.
              </p>
            )}
          </section>
        </div>
      )}

      {stored.length > 0 && (
        <section aria-label="Saved passes" className="mt-3">
          <h2 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Saved passes · {stored.length}</h2>
          <ul className="flex flex-wrap gap-1.5">
            {stored.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => setOpenId(p.id)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-[13px] font-semibold">
                  <Icon name="ticket" className="size-4 text-verified" />
                  {p.company}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-3 text-xs text-slate-500">{t("Put your phone on silent before you enter.")}</p>

      {open && (
        <GatePassModal
          pass={open}
          onClose={() => setOpenId(null)}
          onRemove={() => {
            remove(open.id);
            setOpenId(null);
          }}
        />
      )}
      {cheat && w && <GateView walkin={w} onClose={() => setCheat(false)} />}
    </>
  );
}
