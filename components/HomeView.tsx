"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n";
import { HomeHero } from "./DayPlan";
import { DuoIcon, type DuoIconName } from "./DuoIcon";
import { Icon } from "./icons";
import { btnPrimary } from "./ui";

/**
 * The tools. Walk-ins, My Day and Profile live in the bottom bar and are not repeated here;
 * pasting a drive has its own card above the grid.
 */
export const ACTIONS: { href: string; label: string; icon: DuoIconName }[] = [
  { href: "/route", label: "Route & Fares", icon: "route" },
  { href: "/nearby", label: "Print & Food", icon: "food" },
  { href: "/resume", label: "Resume Studio", icon: "resume" },
  { href: "/prep", label: "Pocket Coach", icon: "coach" },
  { href: "/gatepass", label: "Gate Pass", icon: "pass" },
  { href: "/refer", label: "Refer & Earn", icon: "refer" },
];

export function HomeView() {
  const t = useT();
  return (
    <div className="grid gap-5">
      <HomeHero />

      {/* Day one: a drive forwarded on WhatsApp or Telegram becomes a plan, whatever is listed here. */}
      <section data-testid="paste-hero" aria-labelledby="paste-heading" className="card rounded-3xl p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-tint text-royal">
            <DuoIcon name="paste" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="paste-heading" className="text-base font-extrabold">
              {t("Paste a Walk-In")} <span className="block text-[13px] font-semibold text-slate-600">(WhatsApp / Telegram)</span>
            </h2>
            <p className="mt-0.5 text-[13px] leading-snug text-slate-600">{t("Got a forwarded message? Paste it and Valky reads the date, venue and time, checks it for fees, and adds it to your day.")}</p>
          </div>
        </div>
        <Link href="/analyze" data-testid="paste-cta" className={`${btnPrimary} mt-4 w-full`}>
          <Icon name="plus" className="size-4" />
          {t("Paste a message")}
        </Link>
      </section>

      <nav aria-label="Tools" className="grid grid-cols-3 gap-3">
        {ACTIONS.map((a) => (
          <Link key={a.href} href={a.href} className="card flex min-h-[5.75rem] flex-col items-center justify-center gap-2 rounded-2xl px-1.5 py-3 text-center hover:bg-slate-50">
            <span data-testid="tool-icon" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-tint text-royal">
              <DuoIcon name={a.icon} />
            </span>
            <span className="text-[12.5px] font-semibold leading-tight text-ink">{t(a.label)}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
