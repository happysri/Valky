"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { calendarDay, relativeDay } from "@/lib/format";
import { useHydrated } from "@/lib/hooks";

/** The primary action: Warm Tangerine, white bold label, as in the design. */
export const btnPrimary =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-linear-to-r from-[#ea580c] to-[#f97316] px-5 text-[15px] font-bold text-white shadow-[0_2px_6px_rgba(234,88,12,0.25)] transition hover:brightness-95 disabled:opacity-50";

/** A secondary call to action in the accent colour. */
export const btnAccent =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-royal px-5 text-sm font-bold text-white transition hover:brightness-95 disabled:opacity-50";

export const btnGhost =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50";

export const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-[15px] text-ink placeholder:text-slate-500 outline-none transition focus:border-royal focus:ring-2 focus:ring-royal/15";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return (
    <header className="mb-3 flex items-end justify-between gap-3 print:hidden">
      <div>
        <h1 className="sr-only">{title}</h1>
        <p className="text-[13px] text-slate-600">{subtitle}</p>
      </div>
      {action}
    </header>
  );
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-medium ${
        active ? "bg-royal text-white" : "border border-line bg-white text-slate-600 hover:bg-slate-50"
      }`}
    >
      {children}
    </button>
  );
}

export function ChipRow({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div role="group" aria-label={label} className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
      {children}
    </div>
  );
}

/** "Tomorrow · Wed 23 Dec". The calendar part appears after hydration so it is always the device's date. */
export function DayLabel({ offset }: { offset: number }) {
  const hydrated = useHydrated();
  return (
    <>
      {relativeDay(offset)}
      {hydrated && <span className="text-slate-600"> · {calendarDay(offset)}</span>}
    </>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="card rounded-xl px-6 py-12 text-center">
      <p className="text-base font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-sm text-slate-600">{body}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

/** A row of sub-tabs that keeps a window to one short panel at a time instead of one long page. */
export function Tabs<T extends string>({ label, value, onChange, tabs, pills = false }: { label: string; value: T; onChange: (v: T) => void; tabs: readonly (readonly [T, string])[]; pills?: boolean }) {
  if (pills)
    return (
      <div role="tablist" aria-label={label} className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] print:hidden">
        {tabs.map(([key, text]) => (
          <button key={key} type="button" role="tab" aria-selected={value === key} onClick={() => onChange(key)} className={`min-h-9 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold transition ${value === key ? "border-royal bg-royal text-white shadow-sm" : "border-line bg-white text-slate-700"}`}>
            {text}
          </button>
        ))}
      </div>
    );
  return (
    <div role="tablist" aria-label={label} className="mb-4 flex rounded-full border border-line bg-slate-100 p-1 print:hidden">
      {tabs.map(([key, text]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={value === key}
          onClick={() => onChange(key)}
          className={`relative min-h-9 flex-1 whitespace-nowrap rounded-full px-1 text-[12.5px] font-semibold leading-tight transition ${value === key ? "text-white" : "text-slate-600"}`}
        >
          {value === key && <motion.span layoutId={`lens-${label}`} transition={{ type: "spring", stiffness: 380, damping: 30 }} className="absolute inset-0 rounded-full bg-royal shadow-sm" />}
          <span className="relative">{text}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Says plainly where a feature does its work. "device": nothing leaves the phone.
 * "cloud": the text named in `children` is sent to an AI service on the internet.
 * The two look different on purpose, so a student never has to guess.
 */
export function DataNote({ where, children, className = "" }: { where: "device" | "cloud"; children: ReactNode; className?: string }) {
  const device = where === "device";
  return (
    <p data-testid="data-note" data-where={where} className={`flex items-start gap-2 text-xs leading-relaxed text-slate-600 ${className}`}>
      <span className={`mt-px inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${device ? "border border-emerald-200 bg-emerald-50 text-verified-ink" : "bg-tint text-royal"}`}>
        {device ? "On this phone" : "Cloud AI"}
      </span>
      <span>{children}</span>
    </p>
  );
}
