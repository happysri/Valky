"use client";

import Link from "next/link";
import { KEYS, useStored } from "@/lib/hooks";
import { useWalkins } from "@/lib/walkins";
import { advantage } from "./CardBits";
import { HomeHero, useDayPlan } from "./DayPlan";
import { DuoIcon, type DuoIconName } from "./DuoIcon";
import { WhyValkyCard } from "./Guide";
import { Icon } from "./icons";
import { useGatePasses } from "./WalkinExtras";

/** Every tool Home can open. Walk-ins, My Day and Profile are also in the bottom bar. */
export const ACTIONS: { href: string; label: string; icon: DuoIconName }[] = [
  { href: "/walkins", label: "Walk-ins", icon: "find" },
  { href: "/route", label: "Route & Fares", icon: "route" },
  { href: "/resume", label: "Resume & Print Pack", icon: "resume" },
  { href: "/gatepass", label: "Offline Drive Card", icon: "pass" },
];

export function HomeView() {
  const walkins = useWalkins();
  const { plan, origin } = useDayPlan();
  const { passes } = useGatePasses();
  const [saved] = useStored<string[]>(KEYS.saved, []);

  const verified = walkins.filter((w) => w.verified && w.dayOffset >= 0).length;
  const firstDrive = plan?.drives[0];
  const adv = firstDrive ? advantage(firstDrive, origin) : null;
  const pass = saved.map((id) => passes[id]).find(Boolean) ?? null;

  // The line under each tool: a live figure when there is one, a plain promise when there is not.
  const sub: Record<string, { text: string; good?: boolean }> = {
    "/walkins": verified > 0 ? { text: `${verified} Verified • ₹0 Fee`, good: true } : { text: "Zero-Fee drives today", good: true },
    "/route": adv ? { text: adv.save > 0 ? `Metro ₹${adv.transit} • Save ₹${adv.save}` : `Metro ₹${adv.transit}` } : { text: "Cheapest way to your drives" },
    "/resume": { text: "ATS Fix + ₹2/pg Shop" },
    "/gatepass": pass ? { text: `Ref: ${pass.ref} • Ready` } : { text: "Works without internet" },
  };

  return (
    <div className="grid gap-4">
      <HomeHero />

      {/* Day one: a drive forwarded on WhatsApp or Telegram becomes a plan, whatever is listed here. */}
      <section data-testid="paste-hero" aria-labelledby="paste-heading" className="flex items-center gap-3 rounded-2xl border border-dashed border-[#fde68a] bg-cream p-3.5 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/70 text-amber-700">
          <DuoIcon name="find" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="paste-heading" className="text-[15px] font-extrabold leading-snug">
            Paste WhatsApp / Telegram Forward
          </h2>
          <p className="num mt-0.5 text-[12.5px] leading-snug text-slate-700">Instant route, ₹0-fee check &amp; prep</p>
        </div>
        <Link href="/analyze" data-testid="paste-cta" className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-full bg-linear-to-r from-[#f97316] to-[#ea580c] px-4 text-sm font-bold text-white shadow-sm">
          Paste →
        </Link>
      </section>

      <nav aria-label="Tools" className="grid grid-cols-2 gap-3">
        {ACTIONS.map((a) => (
          <Link key={a.href} href={a.href} data-testid="tool-card" className="card flex min-h-[7.25rem] flex-col rounded-2xl p-4 hover:bg-slate-50">
            <span data-testid="tool-icon" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#edf2ff] text-royal">
              <DuoIcon name={a.icon} />
            </span>
            <span className="mt-3 block text-[15px] font-bold leading-tight text-ink">{a.label}</span>
            <span className={`num mt-1 block text-[12.5px] leading-snug ${sub[a.href].good ? "font-semibold text-verified-ink" : "text-slate-600"}`} suppressHydrationWarning>
              {sub[a.href].text}
            </span>
          </Link>
        ))}
      </nav>

      <Link href="/refer" data-testid="refer-strip" className="card flex min-h-12 items-center gap-3 rounded-2xl px-4 py-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#edf2ff] text-royal">
          <DuoIcon name="refer" className="size-5" />
        </span>
        <span className="min-w-0 flex-1 text-[14px] font-bold leading-snug text-ink">Refer &amp; Earn (+1 Free Print Credit)</span>
        <Icon name="chevron" className="size-4 shrink-0 -rotate-90 text-slate-500" />
      </Link>

      <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[13px] font-semibold text-royal">
        <Link href="/nearby" className="inline-flex min-h-9 items-center">
          Print &amp; Food
        </Link>
        <Link href="/prep" className="inline-flex min-h-9 items-center">
          Pocket Coach
        </Link>
      </p>

      <WhyValkyCard />
    </div>
  );
}
