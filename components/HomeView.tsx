"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { DayProgressTracker } from "./DayProgressTracker";
import { DuoIcon, type DuoIconName } from "./DuoIcon";

/** The command hub: eight two-word actions, each opening its own full-height workspace. */
export const ACTIONS: { href: string; label: string; icon: DuoIconName; tone: string }[] = [
  { href: "/walkins", label: "Walk-ins", icon: "find", tone: "bg-royal/10 text-royal" },
  { href: "/route", label: "Route & Fares", icon: "route", tone: "bg-sky-50 text-transit" },
  { href: "/nearby", label: "Print & Food", icon: "food", tone: "bg-amber-50 text-amber-700" },
  { href: "/resume", label: "Resume Studio", icon: "resume", tone: "bg-violet-50 text-violet-700" },
  { href: "/prep", label: "Pocket Coach", icon: "coach", tone: "bg-rose-50 text-rose-700" },
  { href: "/gatepass", label: "Gate Pass", icon: "pass", tone: "bg-emerald-50 text-verified" },
  { href: "/analyze", label: "Paste Drive", icon: "paste", tone: "bg-slate-100 text-slate-700" },
  { href: "/refer", label: "Refer & Earn", icon: "refer", tone: "bg-teal-50 text-teal-700" },
];

export function HomeView() {
  const t = useT();
  return (
    // Fills the space between the header and the bottom bar exactly, so Home never scrolls.
    <div className="flex h-[calc(100dvh-10.25rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-[27rem] flex-col gap-3">
      <DayProgressTracker />
      <nav aria-label="Actions" className="grid min-h-0 flex-1 grid-cols-2 grid-rows-4 gap-2.5">
        {ACTIONS.map((a, i) => (
          <motion.div key={a.href} className="min-h-0" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.025, duration: 0.2 }} whileTap={{ scale: 0.96 }}>
            <Link
              href={a.href}
              className="glass flex h-full max-h-28 flex-col items-start justify-center gap-2 rounded-3xl px-3.5 hover:bg-white/90 [@media(max-height:700px)]:flex-row [@media(max-height:700px)]:items-center [@media(max-height:700px)]:justify-start"
            >
              <span className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${a.tone}`}>
                <DuoIcon name={a.icon} />
              </span>
              <span className="font-[family-name:var(--font-heading)] text-sm font-bold leading-tight">{t(a.label)}</span>
            </Link>
          </motion.div>
        ))}
      </nav>
    </div>
  );
}
