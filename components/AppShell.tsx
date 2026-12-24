"use client";

import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { LayoutRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useContext, useEffect, useRef, type ReactNode } from "react";
import { CITIES, setActiveCity, type CityKey } from "@/lib/city";
import { EMPTY_IDS, KEYS, useOnline, useStored } from "@/lib/hooks";
import { useLang, useT } from "@/lib/i18n";
import { FeedSync, useCity } from "@/lib/walkins";
import { AutoTranslate } from "./AutoTranslate";
import { AuthProvider } from "./Auth";
import { DriveDrawer } from "./Drawer";
import { GateProvider } from "./Gate";
import { SaverToggle, useSaver } from "./Ground";
import { Icon, Logo, type IconName } from "./icons";
import { Reminders } from "./MultiDay";
import { Bell } from "./Notify";
import { Onboarding } from "./Onboarding";
import { useReferralCapture } from "./Refer";
import { SaverView } from "./Saver";

/** The four top-level screens. Only these carry the bottom bar. */
const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/walkins", label: "Walk-ins", icon: "briefcase" },
  { href: "/plan", label: "My Day", icon: "route" },
  { href: "/profile", label: "Profile", icon: "user" },
];
export const isTopLevel = (pathname: string) => NAV.some((n) => n.href === pathname);

/** Pushed screens: the name in the Back header, and where Back goes when the screen was opened directly. */
const SCREENS: [prefix: string, title: string, parent: string][] = [
  ["/route", "Route & Fares", "/"],
  ["/nearby", "Print & Food", "/"],
  ["/resume", "Resume Studio", "/"],
  ["/prep", "Pocket Coach", "/"],
  ["/gatepass", "Offline Gate Pass", "/"],
  ["/analyze", "Paste Drive", "/"],
  ["/refer", "Refer & Earn", "/profile"],
  ["/interview", "Mock Interview", "/prep"],
  ["/post", "Post a Walk-in", "/profile"],
  ["/updates", "Notifications", "/"],
  ["/admin/queue", "Review Queue", "/profile"],
  ["/admin", "Admin Ingest", "/profile"],
];

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <GateProvider>
        <FeedSync />
        <AutoTranslate />
        <Shell>{children}</Shell>
        <Onboarding />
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
  const router = useRouter();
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

  // How many screens deep this visit is. Back only walks the history it made itself.
  const depth = useRef(-1);
  useEffect(() => {
    depth.current += 1;
  }, [pathname]);

  // Dark / Battery Saver replaces the whole interface with the three things that matter at the gate.
  if (saver.active) return <SaverView saver={saver} />;

  const top = isTopLevel(pathname);
  const home = pathname === "/";
  const screen = SCREENS.find(([prefix]) => pathname.startsWith(prefix));
  const title = top ? (NAV.find((n) => n.href === pathname)?.label ?? "Valky") : (screen?.[1] ?? "Valky");
  const back = () => {
    if (depth.current > 0) {
      // Stepping back also takes one step off the depth, plus the one the effect above will add.
      depth.current -= 2;
      router.back();
    } else router.replace(screen?.[2] ?? "/");
  };

  return (
    <MotionConfig reducedMotion="user">
      <div id="app-shell" className="mx-auto flex min-h-dvh w-full max-w-md flex-col print:max-w-none">
        <header className="sticky top-0 z-40 border-b border-line bg-white pt-[env(safe-area-inset-top)] print:hidden">
          {top ? (
            <div data-testid="tab-header" className="flex h-14 items-center gap-2 px-3">
              {home ? (
                <>
                  {/* Narrow phones: the city name needs the room more than the mark does. */}
                  <Logo className="size-8 shrink-0 max-[379px]:hidden" />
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
                    <Icon name="chevron" className="pointer-events-none absolute right-1 top-1/2 size-4 -translate-y-1/2 text-slate-600" />
                  </label>
                </>
              ) : (
                <p data-testid="view-title" className="min-w-0 flex-1 truncate pl-1 font-[family-name:var(--font-heading)] text-lg font-extrabold">
                  {t(title)}
                </p>
              )}
              <div className="ml-auto flex shrink-0 items-center gap-1.5">
                {home && (
                  // One button: it names the language you would switch to.
                  <button
                    type="button"
                    data-testid="lang"
                    // Always in the other language, so someone who cannot read this one can find the way back.
                    translate="no"
                    aria-label={lang === "en" ? "Switch to Telugu" : "Switch to English"}
                    onClick={() => setLang(lang === "en" ? "te" : "en")}
                    className="min-h-10 shrink-0 rounded-full border border-line bg-white px-3 text-xs font-bold text-royal"
                  >
                    {lang === "en" ? "తెలుగు" : "English"}
                  </button>
                )}
                <SaverToggle saver={saver} compact />
                <Bell />
              </div>
            </div>
          ) : (
            // A pushed screen: a way back and the name of where you are. No bottom bar.
            <div data-testid="back-header" className="flex h-14 items-center gap-1 pl-1.5 pr-3">
              <button type="button" onClick={back} data-testid="back" aria-label={t("Back")} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full pl-1.5 pr-3 text-sm font-semibold text-royal hover:bg-tint">
                <Icon name="back" className="size-5" />
                {t("Back")}
              </button>
              <p data-testid="view-title" className="min-w-0 flex-1 truncate text-right font-[family-name:var(--font-heading)] text-[15px] font-bold">
                {t(title)}
              </p>
            </div>
          )}
          {!online && (
            <p role="status" className="flex items-center justify-center gap-1.5 bg-amber-50 py-1 text-xs font-medium text-amber-800">
              <Icon name="wifiOff" className="size-3.5" />
              {t("Offline")}
            </p>
          )}
        </header>

        {/* pb-24 keeps the last row of a list clear of the bottom bar; pushed screens have no bar to clear. */}
        <main data-top={top} className={`min-w-0 flex-1 px-4 pt-4 print:p-0 ${top ? "pb-24" : "pb-8"}`}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${pathname}:${city}`}
              initial={{ opacity: 0, x: top ? 0 : 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              <FrozenRoute>{children}</FrozenRoute>
            </motion.div>
          </AnimatePresence>
        </main>

        <DriveDrawer />
        <Reminders />

        {top && (
          <nav aria-label="Main" data-testid="tabbar" className="fixed inset-x-0 bottom-0 z-40 mx-auto grid w-full max-w-md grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] print:hidden">
            {NAV.map((item) => {
              const active = pathname === item.href;
              const count = item.href === "/plan" ? saved.length : 0;
              return (
                <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold ${active ? "text-royal" : "text-slate-600"}`}>
                  <span className="relative flex h-7 w-14 items-center justify-center">
                    {/* One tint that slides to the tab you are on. */}
                    {active && <motion.span layoutId="nav-lens" data-testid="nav-lens" transition={{ type: "spring", stiffness: 380, damping: 30 }} className="absolute inset-0 rounded-full bg-tint" />}
                    <Icon name={item.icon} className="relative size-[22px]" />
                    {count > 0 && (
                      <span className="num absolute -top-1 right-1 z-10 min-w-4 rounded-full bg-royal px-1 text-center text-[10px] font-semibold leading-4 text-white">
                        {count}
                        <span className="sr-only"> saved</span>
                      </span>
                    )}
                  </span>
                  <span className="leading-none">{t(item.label)}</span>
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </MotionConfig>
  );
}
