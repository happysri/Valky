"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";
import { time12 } from "@/lib/format";
import { EMPTY_IDS, KEYS, toggle, useHydrated, useStored } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { MORNING_CHECKLIST } from "@/lib/places";
import type { GatePass } from "@/lib/types";
import { Monogram } from "./CardBits";
import { DrivePicker, useDrivePick } from "./DrivePicker";
import { GateView } from "./GateCard";
import { Icon } from "./icons";
import { downloadIcs } from "./MultiDay";
import { DataNote, btnAccent } from "./ui";
import { useGatePasses } from "./WalkinExtras";

const longDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

/** What the code says when the security desk scans it: the same lines that are printed on the pass. */
const qrText = (p: GatePass) => `Valky gate pass\nID: ${p.ref}\n${p.company}\n${p.role}\n${p.date} ${p.start}-${p.end}`;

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
    <svg data-testid="pass-qr" role="img" aria-label={label} viewBox={`-2 -2 ${size + 4} ${size + 4}`} shapeRendering="crispEdges" className="size-24 shrink-0 rounded-xl border border-line bg-white">
      <path d={path} fill="#0f172a" />
    </svg>
  );
}

/**
 * Offline Gate Pass: everything to show and say at the gate, kept on the phone.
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

  const packed = MORNING_CHECKLIST.filter((i) => ticked.includes(i)).length;
  const percent = Math.round((packed / MORNING_CHECKLIST.length) * 100);
  const ready = packed === MORNING_CHECKLIST.length;

  return (
    <>
      <h1 className="sr-only">{t("Offline Gate Pass")}</h1>
      {/* Full-bleed: out to the screen edges and up to the header. Large bold type keeps white readable on the emerald. */}
      <p data-testid="offline-banner" role="status" className="-mx-4 -mt-4 mb-4 flex items-center justify-center gap-2 bg-verified px-4 py-3 text-center font-[family-name:var(--font-heading)] text-[19px] font-extrabold text-white">
        <Icon name="wifiOff" className="size-5 shrink-0" />
        <span className="text-balance">Saved Offline • Works Without Internet</span>
      </p>

      <DataNote where="device" className="mb-4">The pass, your checklist and the alarm file are stored in this browser only. Opening this screen uses no internet and no AI.</DataNote>

      <DrivePicker pick={pick} />

      {w && pass && (
        <div className="grid gap-4">
          <section data-testid="pass-card" aria-label="Gate pass" className="card rounded-3xl p-4">
            <div className="flex items-start gap-3">
              <Monogram name={pass.company} className="size-12 text-base" />
              <div className="min-w-0 flex-1">
                <h2 data-testid="pass-role" className="line-clamp-2 break-words text-lg font-extrabold">
                  {pass.role}
                </h2>
                <p className="break-words text-sm text-slate-600">{pass.company}</p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-4 rounded-2xl border border-line bg-mist p-3">
              <QrBadge value={qrText(pass)} label={`QR code for walk-in ID ${pass.ref}`} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Walk-in ID</p>
                <p data-testid="pass-id" className="num break-all text-2xl font-bold tracking-wide text-ink">
                  ID: {pass.ref}
                </p>
                <p className="mt-1 text-xs text-slate-600">Show this at the security desk.</p>
              </div>
            </div>

            <dl className="mt-4 grid gap-3 text-sm">
              {(
                [
                  ["user", "HR contact", pass.hr],
                  ["pin", "Floor / landmark", [pass.floor, pass.landmark].filter(Boolean).join(" · ")],
                  ["clock", "Reporting time", `${longDate(pass.date)} · ${time12(pass.start)} – ${time12(pass.end)}`],
                ] as const
              ).map(([icon, label, value]) => (
                <div key={label} className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-tint text-royal">
                    <Icon name={icon} className="size-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <dt className="text-xs font-medium text-slate-600">{label}</dt>
                    <dd className={`line-clamp-2 break-words font-semibold text-ink ${label === "Reporting time" ? "num" : ""}`}>{value || "Not stated in the listing"}</dd>
                  </div>
                </div>
              ))}
            </dl>
            <p className="mt-3 break-words border-t border-line pt-3 text-[13px] text-slate-600">{pass.venue}</p>
          </section>

          <section aria-labelledby="morning-heading" className="card rounded-3xl p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 id="morning-heading" className="text-base font-extrabold">
                Morning Essentials Checklist
              </h2>
              <span data-testid="packed-count" className="num shrink-0 rounded-full bg-tint px-2.5 py-1 text-xs font-bold text-royal">
                {packed}/{MORNING_CHECKLIST.length}
              </span>
            </div>
            <ul className="mt-3 grid gap-2">
              {MORNING_CHECKLIST.map((item) => {
                const on = ticked.includes(item);
                return (
                  <li key={item}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => setTicked((l) => toggle(l, item))}
                      className={`flex min-h-12 w-full items-center gap-3 rounded-2xl border px-3.5 text-left text-[15px] font-semibold ${on ? "border-emerald-200 bg-emerald-50 text-verified-ink" : "border-line bg-white text-ink"}`}
                    >
                      <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-verified bg-verified text-white" : "border-slate-300"}`}>{on && <Icon name="check" className="size-4" />}</span>
                      {item}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section data-testid="ready-card" data-ready={ready} aria-live="polite" className={`rounded-3xl border p-4 ${ready ? "border-emerald-200 bg-emerald-50" : "card"}`}>
            <div className="flex items-center gap-3">
              <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${ready ? "bg-verified text-white" : "bg-tint text-royal"}`}>
                <Icon name={ready ? "check" : "clock"} className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className={`text-lg font-extrabold ${ready ? "text-verified-ink" : ""}`}>{ready ? "You're 100% Ready!" : `You're ${percent}% ready`}</h2>
                <p className="text-[13px] text-slate-600">{ready ? "Pass saved and bag packed. Put your phone on silent before you enter." : `Tick the ${MORNING_CHECKLIST.length - packed} left above before you leave.`}</p>
              </div>
            </div>
            <Link href="/route" data-testid="route-map" className={`${btnAccent} mt-4 w-full`}>
              View Offline Route Map →
            </Link>
          </section>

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
                <button type="button" aria-label={`Remove the ${p.company} gate pass`} onClick={() => remove(p.id)} className="flex size-10 items-center justify-center rounded-full text-slate-600 hover:text-red-600">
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
