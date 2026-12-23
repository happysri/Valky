"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { calendarDay, relativeDay } from "@/lib/format";
import { useHydrated } from "@/lib/hooks";

export const btnPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-royal px-5 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(30,64,175,0.28),inset_0_1px_0_rgba(255,255,255,0.25)] transition hover:bg-blue-900 disabled:opacity-50";

export const btnGhost =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/80 bg-white/70 px-5 text-sm font-semibold text-slate-700 shadow-[0_2px_10px_rgba(15,23,42,0.06),inset_0_1px_0_#fff] ring-1 ring-slate-900/5 transition hover:bg-white disabled:opacity-50";

export const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-[15px] text-ink placeholder:text-slate-400 outline-none transition focus:border-royal focus:ring-2 focus:ring-royal/15";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return (
    <header className="mb-3 flex items-end justify-between gap-3 print:hidden">
      <div>
        <h1 className="sr-only">{title}</h1>
        <p className="text-[13px] text-slate-500">{subtitle}</p>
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
        active ? "bg-royal text-white shadow-[0_4px_14px_rgba(30,64,175,0.28)]" : "border border-white/80 bg-white/70 text-slate-600 ring-1 ring-slate-900/5 hover:bg-white"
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
      {hydrated && <span className="text-slate-400"> · {calendarDay(offset)}</span>}
    </>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="glass rounded-xl px-6 py-12 text-center">
      <p className="text-base font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-sm text-slate-500">{body}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

/** A row of sub-tabs that keeps a window to one short panel at a time instead of one long page. */
export function Tabs<T extends string>({ label, value, onChange, tabs }: { label: string; value: T; onChange: (v: T) => void; tabs: readonly (readonly [T, string])[] }) {
  return (
    <div role="tablist" aria-label={label} className="mb-3 flex rounded-full border border-white/80 bg-slate-900/5 p-1 shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)] print:hidden">
      {tabs.map(([key, text]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={value === key}
          onClick={() => onChange(key)}
          className={`relative min-h-9 flex-1 rounded-full px-2 text-[13px] font-semibold leading-tight transition ${value === key ? "text-royal" : "text-slate-500"}`}
        >
          {value === key && <motion.span layoutId={`lens-${label}`} transition={{ type: "spring", stiffness: 380, damping: 30 }} className="absolute inset-0 rounded-full border border-white bg-white shadow-[0_2px_10px_rgba(30,64,175,0.14)]" />}
          <span className="relative">{text}</span>
        </button>
      ))}
    </div>
  );
}
