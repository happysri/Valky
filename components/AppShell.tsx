"use client";

import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { LayoutRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useContext, useRef, type ReactNode } from "react";
import { CITIES, setActiveCity, type CityKey } from "@/lib/city";
import { EMPTY_IDS, KEYS, useOnline, useStored } from "@/lib/hooks";
import { useLang, useT } from "@/lib/i18n";
import { useCity } from "@/lib/walkins";
import { AuthProvider } from "./Auth";
import { DriveDrawer } from "./Drawer";
import { GateProvider } from "./Gate";
import { SaverToggle, useSaver } from "./Ground";
import { Icon, Logo, type IconName } from "./icons";
import { Reminders } from "./MultiDay";
import { useReferralCapture } from "./Refer";
import { SaverView } from "./Saver";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/walkins", label: "Walk-ins", icon: "briefcase" },
  { href: "/plan", label: "My Day", icon: "route" },
  { href: "/profile", label: "Profile", icon: "user" },
];

/** The name shown in the Back bar for each workspace. */
const TITLES: [prefix: string, title: string][] = [
  ["/walkins", "Walk-ins"],
  ["/plan", "My Day"],
  ["/profile", "Profile"],
  ["/route", "Route & Fares"],
  ["/nearby", "Print & Food"],
  ["/resume", "Resume Studio"],
  ["/prep", "Pocket Coach"],
  ["/gatepass", "Gate Pass"],
  ["/analyze", "Paste Drive"],
  ["/refer", "Refer & Earn"],
  ["/interview", "Mock Interview"],
  ["/post", "Post a Walk-in"],
  ["/updates", "Updates"],
  ["/admin", "Admin Ingest"],
];

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <GateProvider>
        <Shell>{children}</Shell>
      </GateProvider>
    </AuthProvider>
  );
}

/**
 * Holds the outgoing screen still while it animates out. Without this the App Router
 * would already be drawing the next page inside the element that is fading away.
 */
function FrozenRoute({ children }: { children: ReactNode }) {
  const frozen = useRef(useContext(LayoutRouterContext)).current;
  return <LayoutRouterContext.Provider value={frozen}>{children}</LayoutRouterContext.Provider>;
}

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const online = useOnline();
  const [saved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const saver = useSaver();
  const t = useT();
  const [lang, setLang] = useLang();
  // The chosen city drives area lists, fares and stations everywhere below. Set while rendering, so
  // every screen reads the same city; the key remounts the page when the city changes.
  const [city, setCity] = useCity();
  setActiveCity(city);
  useReferralCapture();

  // Battery saver replaces the whole interface with the three things that matter at the gate.
  if (saver.active) return <SaverView saver={saver} />;

  const home = pathname === "/";
  const title = TITLES.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? "Valky";
  // Screens opened from a Home tile belong to Home in the bottom bar.
  const tab = NAV.slice(1).find((n) => pathname.startsWith(n.href))?.href ?? "/";

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col print:max-w-none">
        <header className="sticky top-0 z-40 px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] print:hidden">
          <div className="glass-bar overflow-hidden rounded-[1.75rem]">
          <AnimatePresence mode="wait" initial={false}>
            {home ? (
              <motion.div key="hub" className="flex h-14 items-center gap-2 px-3" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.14 }}>
                <Logo className="size-8 shrink-0" />
                <label className="relative min-w-0">
                  <span className="sr-only">{t("City")}</span>
                  <select
                    aria-label="City"
                    value={city}
                    onChange={(e) => setCity(e.target.value as CityKey)}
                    className="min-h-10 max-w-full cursor-pointer appearance-none truncate rounded-full bg-transparent py-1 pl-1 pr-6 font-[family-name:var(--font-heading)] text-[15px] font-bold text-ink"
                  >
                    {CITIES.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <Icon name="chevron" className="pointer-events-none absolute right-1 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
                </label>
                <div className="ml-auto flex shrink-0 items-center gap-1.5">
                  <div role="group" aria-label="Language" className="flex rounded-full border border-white/80 bg-slate-900/5 p-0.5 text-xs font-semibold">
                    {(
                      [
                        ["en", "EN"],
                        ["te", "తెలుగు"],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={lang === key}
                        onClick={() => setLang(key)}
                        className={`min-h-8 rounded-full px-2.5 ${lang === key ? "bg-white text-royal shadow-sm" : "text-slate-500"}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <SaverToggle saver={saver} compact />
                </div>
              </motion.div>
            ) : (
              // Inside a workspace the header is only a way back and the name of where you are.
              <motion.div key="back" className="flex h-14 items-center gap-2 pl-2 pr-4" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.14 }}>
                <Link href="/" aria-label="Back to Home" className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-2 text-sm font-semibold text-royal hover:bg-royal/5">
                  <Icon name="back" className="size-5" />
                  {t("Back to Home")}
                </Link>
                <p data-testid="view-title" className="min-w-0 flex-1 truncate text-right font-[family-name:var(--font-heading)] text-[15px] font-bold">
                  {t(title)}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
          {!online && (
            <p role="status" className="flex items-center justify-center gap-1.5 bg-amber-50/90 py-1 text-xs font-medium text-amber-800">
              <Icon name="wifiOff" className="size-3.5" />
              {t("Offline")}
            </p>
          )}
          </div>
        </header>

        <main className="min-w-0 flex-1 px-3 pb-[5.5rem] pt-3 print:p-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${pathname}:${city}`}
              initial={{ opacity: 0, x: home ? -12 : 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: home ? 12 : -12 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <FrozenRoute>{children}</FrozenRoute>
            </motion.div>
          </AnimatePresence>
        </main>

        <DriveDrawer />
        <Reminders />

        <nav aria-label="Main" className="glass-bar fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-40 mx-auto grid w-[calc(100%-1.5rem)] max-w-[26.5rem] grid-cols-4 rounded-full p-1 print:hidden">
          {NAV.map((item) => {
            const active = tab === item.href;
            const count = item.href === "/plan" ? saved.length : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold ${active ? "text-royal" : "text-slate-500"}`}
              >
                {/* The lens: one glass highlight that glides to the tab you are on. */}
                {active && (
                  <motion.span
                    layoutId="nav-lens"
                    data-testid="nav-lens"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full border border-white bg-white/90 shadow-[0_4px_16px_rgba(30,64,175,0.16),inset_0_1px_0_#fff]"
                  />
                )}
                <Icon name={item.icon} className="relative size-[22px]" />
                <span className="relative leading-none">{t(item.label)}</span>
                {count > 0 && (
                  <span className="absolute left-1/2 top-1.5 z-10 ml-2 min-w-4 rounded-full bg-royal px-1 text-center text-[10px] font-semibold leading-4 text-white">
                    {count}
                    <span className="sr-only"> saved</span>
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </MotionConfig>
  );
}
