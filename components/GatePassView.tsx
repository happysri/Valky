"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";
import { time12 } from "@/lib/format";
import { EMPTY_IDS, KEYS, toggle, useHydrated, useStored } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { checklistFor } from "@/lib/places";
import { EMPTY_RESUME } from "@/lib/review";
import type { GatePass, Resume } from "@/lib/types";
import { useHeaderNote } from "@/lib/signals";
import { DocThumb } from "./art";
import { Monogram } from "./CardBits";
import { EditorialIllustration } from "./EditorialIllustration";
import { DrivePicker, useDrivePick } from "./DrivePicker";
import { GateView } from "./GateCard";
import { Icon } from "./icons";
import { downloadIcs } from "./MultiDay";
import { DataNote } from "./ui";
import { useGatePasses } from "./WalkinExtras";

/** Picture, wording and one line of advice for each item of the morning checklist, in order. */
const ESSENTIALS: { thumb: "resume" | "id" | "photo" | "attire"; sub: string; label?: string }[] = [
  { thumb: "resume", sub: "Printed & signed" },
  { thumb: "id", sub: "Original + copy", label: "Photo ID" },
  { thumb: "photo", sub: "Recent, white background" },
  { thumb: "attire", sub: "Ironed the night before" },
];

/** Battery level in percent where the browser reports it (Chrome on Android), otherwise null. */
function useBattery() {
  const [level, setLevel] = useState<number | null>(null);
  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number }> };
    void nav.getBattery?.().then((b) => setLevel(Math.round(b.level * 100))).catch(() => {});
  }, []);
  return level;
}

const longDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

/** What the code says when the security desk scans it: the same lines that are printed on the pass. */
const qrText = (p: GatePass) => `Valky drive card (personal reference, not an entry permit)\nRef: ${p.ref}\n${p.company}\n${p.role}\n${p.date} ${p.start}-${p.end}`;

/** The pass ID as a QR code, drawn as one SVG path in the page itself: no image to fetch, so it shows with no network. */
function QrBadge({ value, label }: { value: string; label: string }) {
  const { size, path } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
    const n = qr.modules.size;
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.modules.get(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return { size: n, path: d };
  }, [value]);
  return (
    <svg data-testid="pass-qr" role="img" aria-label={label} viewBox={`-2 -2 ${size + 4} ${size + 4}`} shapeRendering="crispEdges" className="size-[4.5rem] shrink-0 rounded-lg bg-white">
      <path d={path} fill="#0f172a" />
    </svg>
  );
}

/**
 * Offline Drive Card: everything to show and say at the gate, kept on the phone.
 * Opening the screen saves the pass, so it is there when the venue has no signal.
 */
export function GatePassView() {
  const t = useT();
  const pick = useDrivePick();
  const w = pick.walkin;
  const hydrated = useHydrated();
  const { passes, save, remove } = useGatePasses();
  const [ticked, setTicked] = useStored<string[]>(KEYS.morning, EMPTY_IDS);
  const [cheat, setCheat] = useState(false);
  const [calendar, setCalendar] = useState(false);
  const pass = hydrated && w ? passes[w.id] : undefined;
  // The pass on screen is re-saved as long as it is open, so only the others can be removed here.
  const stored = hydrated ? Object.values(passes).filter((p) => p.id !== w?.id) : [];

  // Saved the moment the pass is opened, while there is still a network to have loaded the drive with.
  useEffect(() => {
    if (hydrated && w && !passes[w.id]) save(w);
    // save() is recreated every render; the pass list and the drive are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, w?.id, passes]);

  const battery = useBattery();
  const [resume] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  const firstName = resume.name.trim().split(/\s+/)[0] ?? "";
  useHeaderNote(battery !== null ? `Battery Saver Active • ${battery}%` : "Battery Saver Active");
  const MORNING_CHECKLIST = checklistFor(pass?.documents);
  const packed = MORNING_CHECKLIST.filter((i) => ticked.includes(i)).length;
  const percent = Math.round((packed / MORNING_CHECKLIST.length) * 100);
  const ready = packed === MORNING_CHECKLIST.length;

  return (
    <>
      <h1 className="sr-only">{t("Offline Drive Card")}</h1>
      {!(w && pass) && <DrivePicker pick={pick} />}

      {w && pass && (
        <div className="grid gap-4">
          <section data-testid="pass-card" aria-label="Drive card" className="card rounded-2xl border-dashed border-slate-300 p-4">
            <div className="flex items-center gap-3">
              <Monogram name={pass.company} className="size-11 text-sm" />
              <div className="min-w-0 flex-1">
                <h2 className="line-clamp-2 break-words text-base font-bold leading-snug">{pass.company}</h2>
                <p data-testid="pass-role" className="line-clamp-2 break-words text-[13px] text-slate-600">
                  {pass.role} Walk-In
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-3 border-y border-dashed border-slate-300 py-3">
              <p data-testid="pass-id" className="num min-w-0 flex-1 break-all text-[26px] font-extrabold leading-none tracking-tight text-ink">
                Ref: {pass.ref}
              </p>
              <QrBadge value={qrText(pass)} label={`QR code for walk-in ID ${pass.ref}`} />
            </div>

            <dl className="mt-3 grid gap-1 text-[13px] text-slate-700">
              <div className="flex gap-1.5">
                <dt className="shrink-0">Ask for:</dt>
                <dd className="min-w-0 break-words font-medium text-ink">{[pass.hr, pass.floor].filter(Boolean).join(" • ") || "Not stated in the listing"}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="shrink-0">Reporting:</dt>
                <dd className="num min-w-0 break-words font-medium text-ink">
                  {longDate(pass.date)} · {time12(pass.start)} - {time12(pass.end)}
                </dd>
              </div>
              <div className="break-words text-slate-600">{[pass.venue, pass.landmark].filter(Boolean).join(" · ")}</div>
            </dl>
            <p className="mt-2 text-[13px] font-semibold text-ink">Show this at the gate for entry</p>
          </section>

          <section aria-labelledby="morning-heading">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 id="morning-heading" className="text-base font-bold tracking-tight">
                Morning Essentials Checklist
              </h2>
              <span data-testid="packed-count" className="sr-only">
                {packed}/{MORNING_CHECKLIST.length}
              </span>
            </div>
            <ul className="card divide-y divide-line overflow-hidden rounded-2xl">
              {MORNING_CHECKLIST.map((item, n) => {
                const on = ticked.includes(item);
                const meta = ESSENTIALS[n] ?? ESSENTIALS[0];
                return (
                  <li key={item}>
                    <button type="button" role="checkbox" aria-checked={on} onClick={() => setTicked((l) => toggle(l, item))} className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left">
                      <span className={`flex size-6 shrink-0 items-center justify-center rounded-md border-2 ${on ? "border-verified bg-verified text-white" : "border-slate-300 bg-white"}`}>{on && <Icon name="check" className="size-4" />}</span>
                      <span aria-hidden="true" className="shrink-0 overflow-hidden rounded-lg">
                        <DocThumb kind={meta.thumb} size={40} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold leading-tight text-ink">{meta.label ?? item}</span>
                        <span className="block text-xs text-slate-600">{meta.sub}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section data-testid="ready-card" data-ready={ready} aria-live="polite" className="flex items-end gap-3 rounded-2xl border border-amber-200 bg-cream/60 p-3 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
            <EditorialIllustration name="ready-graduate" width={72} />
            <div className="grid min-w-0 flex-1 gap-2">
              <div className="rounded-xl bg-white px-3 py-2 shadow-sm">
                <h2 className="flex items-center gap-1.5 text-[15px] font-bold leading-snug">
                  {ready ? (firstName ? `You're 100% Ready, ${firstName}!` : "You're 100% Ready!") : `You're ${percent}% ready`}
                  {ready && (
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-verified text-white">
                      <Icon name="check" className="size-3.5" />
                    </span>
                  )}
                </h2>
                <p className="text-xs text-slate-600">{ready ? "Pass saved and bag packed. Put your phone on silent before you enter." : `Tick the ${MORNING_CHECKLIST.length - packed} left above before you leave.`}</p>
              </div>
              <Link href="/route" data-testid="route-map" className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm font-bold text-ink">
                View Offline Route Map
                <Icon name="navigate" className="size-4" />
              </Link>
            </div>
          </section>
          <DrivePicker pick={pick} />

          <DataNote where="device">The pass, your checklist and the alarm file are stored in this browser only. Opening this screen uses no internet and no AI.</DataNote>

          <div className="grid gap-2">
            <button type="button" onClick={() => setCheat(true)} className="card flex min-h-16 items-center gap-3 rounded-2xl p-3 text-left">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tint text-royal">
                <Icon name="clock" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">60-Sec Pre-Lock Cheat Card</span>
                <span className="block text-xs text-slate-600">Company line, your intro, 3 keywords and the pay range on one screen.</span>
              </span>
              <Icon name="chevron" className="size-4 shrink-0 -rotate-90 text-slate-600" />
            </button>
            <button
              type="button"
              onClick={() => {
                downloadIcs(w);
                setCalendar(true);
              }}
              className="card flex min-h-16 items-center gap-3 rounded-2xl p-3 text-left"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tint text-royal">
                <Icon name="bell" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">Add to Phone Calendar (.ics)</span>
                <span className="num block text-xs text-slate-600">{calendar ? "Calendar file downloaded. Made on this phone." : `An alarm for the ${time12(w.start)} drive that rings offline.`}</span>
              </span>
              <Icon name="download" className="size-4 shrink-0 text-slate-600" />
            </button>
          </div>
        </div>
      )}

      {stored.length > 0 && (
        <section aria-label="Saved passes" className="mt-4">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">Other saved passes · {stored.length}</h2>
          <ul className="flex flex-wrap gap-2">
            {stored.map((p) => (
              <li key={p.id} className="inline-flex min-h-10 items-center rounded-full border border-line bg-white text-[13px] font-semibold">
                <button type="button" onClick={() => pick.pick(p.id)} className="inline-flex min-h-10 items-center gap-1.5 pl-3 pr-1">
                  <Icon name="ticket" className="size-4 text-verified-ink" />
                  {p.company}
                </button>
                <button type="button" aria-label={`Remove the ${p.company} drive card`} onClick={() => remove(p.id)} className="flex size-10 items-center justify-center rounded-full text-slate-600 hover:text-red-600">
                  <Icon name="x" className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {cheat && w && <GateView walkin={w} onClose={() => setCheat(false)} />}
    </>
  );
}
