"use client";

import type { ReactNode } from "react";
import { calendarDay, relativeDay } from "@/lib/format";
import { useHydrated } from "@/lib/hooks";

export const btnPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-royal px-4 text-sm font-semibold text-white shadow-[0_6px_18px_rgb(29,78,216,0.22)] transition active:scale-[0.98] hover:bg-blue-800 disabled:opacity-50 disabled:active:scale-100";

export const btnGhost =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white/70 px-4 text-sm font-semibold text-ink transition active:scale-[0.98] hover:bg-white disabled:opacity-50";

export const inputCls =
  "w-full rounded-2xl border border-slate-200/80 bg-white/80 px-4 py-3 text-[15px] text-ink placeholder:text-slate-400 outline-none transition focus:border-royal focus:ring-2 focus:ring-royal/15";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return (
    <header className="mb-5 flex items-end justify-between gap-3 print:hidden">
      <div>
        <h1 className="text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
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
      className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-medium transition active:scale-[0.97] ${
        active ? "bg-ink text-white" : "border border-white/60 bg-white/70 text-slate-600 hover:bg-white"
      }`}
    >
      {children}
    </button>
  );
}

export function ChipRow({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div role="group" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:px-0">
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
    <div className="glass rounded-3xl px-6 py-10 text-center">
      <p className="text-base font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-sm text-slate-500">{body}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
