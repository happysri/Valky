"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { UPDATES } from "@/lib/data";
import { EMPTY_IDS, KEYS, useOnline, useStored } from "@/lib/hooks";
import { AuthProvider, useAuth } from "./Auth";
import { Icon, Logo, type IconName } from "./icons";
import { InstallButton } from "./InstallButton";
import { SurvivalChat } from "./SurvivalChat";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Walk-ins", icon: "briefcase" },
  { href: "/plan", label: "Route Plan", icon: "route" },
  { href: "/resume", label: "Resume & AI", icon: "file" },
  { href: "/updates", label: "Updates", icon: "bell" },
];

/** Extra destinations: in the sidebar on laptops, behind the profile button on phones. */
const MORE: typeof NAV = [
  { href: "/interview", label: "Mock Interview", icon: "chat" },
  { href: "/dashboard", label: "My Applications", icon: "grid" },
];

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <Shell>{children}</Shell>
    </AuthProvider>
  );
}

const sideLink = (active: boolean) =>
  `flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm font-medium transition ${
    active ? "bg-royal text-white shadow-[0_6px_18px_rgb(29,78,216,0.22)]" : "text-slate-600 hover:bg-white/80"
  }`;

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const online = useOnline();
  const auth = useAuth();
  const [read] = useStored<string[]>(KEYS.read, EMPTY_IDS);
  const [saved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const unread = UPDATES.filter((u) => !read.includes(u.id)).length;

  const badge = (href: string) => (href === "/updates" ? unread : href === "/plan" ? saved.length : 0);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const more = auth.user?.isAdmin ? [...MORE, { href: "/admin/ingest", label: "Admin Ingest", icon: "shield" as IconName }] : MORE;

  return (
    <>
      {/* Soft colour behind the glass so the blur has something to refract. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden">
        <div className="absolute -left-24 -top-32 size-[28rem] rounded-full bg-blue-300/25 blur-3xl" />
        <div className="absolute -right-24 top-1/3 size-[24rem] rounded-full bg-sky-200/40 blur-3xl" />
        <div className="absolute -bottom-40 left-1/3 size-[26rem] rounded-full bg-indigo-200/30 blur-3xl" />
      </div>

      {/* Desktop sidebar */}
      <aside className="glass fixed inset-y-4 left-4 z-30 hidden w-60 flex-col overflow-y-auto rounded-3xl p-4 lg:flex print:hidden">
        <Link href="/" className="flex items-center gap-3 rounded-2xl p-2">
          <Logo />
          <span>
            <span className="block text-lg font-bold leading-none tracking-tight">Valky</span>
            <span className="mt-1 block text-[11px] text-slate-500">Walk • Verify • Print • Travel</span>
          </span>
        </Link>
        <nav aria-label="Main" className="mt-6 flex flex-col gap-1">
          {NAV.map((item) => {
            const active = isActive(item.href);
            const count = badge(item.href);
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={sideLink(active)}>
                <Icon name={item.icon} />
                <span className="flex-1">{item.label}</span>
                {count > 0 && (
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${active ? "bg-white/20" : "bg-royal/10 text-royal"}`}>
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <Link
          href="/post"
          aria-current={isActive("/post") ? "page" : undefined}
          className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-royal/30 bg-royal/10 px-4 text-sm font-semibold text-royal transition hover:bg-royal/15"
        >
          <Icon name="plus" className="size-4" />
          Post Walk-in
        </Link>
        <nav aria-label="More" className="mt-4 flex flex-col gap-1 border-t border-slate-200/70 pt-4">
          {more.map((item) => {
            const active = isActive(item.href);
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={sideLink(active)}>
                <Icon name={item.icon} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-3 pt-4">
          {!online && <OfflinePill />}
          <InstallButton />
          {auth.status === "user" && auth.user ? (
            <div className="rounded-2xl bg-white/60 p-3">
              <p className="truncate text-sm font-semibold">{auth.user.name || auth.user.email}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {auth.credits} {auth.credits === 1 ? "credit" : "credits"}
                {auth.user.pass ? " · Placement Pass" : ""}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button type="button" onClick={auth.openUpgrade} className="min-h-9 rounded-xl bg-royal text-xs font-semibold text-white">
                  Upgrade
                </button>
                <button type="button" onClick={() => void auth.signOut()} className="min-h-9 rounded-xl bg-slate-100 text-xs font-semibold text-slate-600">
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            auth.status !== "loading" && (
              <button type="button" onClick={auth.openAuth} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-ink px-4 text-sm font-semibold text-white">
                <Icon name="user" className="size-4" />
                Sign in
              </button>
            )
          )}
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="flex items-center justify-between gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))] lg:hidden print:hidden">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo className="size-8" />
          <span className="text-lg font-bold tracking-tight">Valky</span>
        </Link>
        <div className="flex items-center gap-2">
          {!online && <OfflinePill />}
          <InstallButton compact />
          <Link
            href="/post"
            className="inline-flex min-h-10 items-center gap-1 rounded-full border border-royal/30 bg-royal/10 px-3 text-xs font-semibold text-royal"
          >
            <Icon name="plus" className="size-4" />
            Post
          </Link>
          <Link
            href="/dashboard"
            aria-label="My applications and settings"
            className="flex size-10 items-center justify-center rounded-full border border-white/60 bg-white/70 text-slate-600"
          >
            <Icon name="user" />
          </Link>
        </div>
      </div>

      <main className="px-4 pb-32 pt-5 lg:pb-12 lg:pl-[17.5rem] lg:pr-8 lg:pt-10 print:p-0">
        <div className="mx-auto w-full max-w-5xl print:max-w-none">{children}</div>
      </main>

      <SurvivalChat />

      {/* Mobile floating dock */}
      <nav
        aria-label="Main"
        className="glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto grid max-w-md grid-cols-4 gap-1 rounded-[28px] p-1.5 shadow-[0_12px_40px_rgb(15,23,42,0.12)] lg:hidden print:hidden"
      >
        {NAV.map((item) => {
          const active = isActive(item.href);
          const count = badge(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-[22px] text-[11px] font-medium transition active:scale-95 ${
                active ? "bg-royal text-white shadow-[0_6px_18px_rgb(29,78,216,0.25)]" : "text-slate-500"
              }`}
            >
              <Icon name={item.icon} className="size-[22px]" />
              <span className="leading-none">{item.label}</span>
              {count > 0 && !active && (
                <span className="absolute right-3 top-1.5 min-w-4 rounded-full bg-royal px-1 text-center text-[10px] font-semibold leading-4 text-white">
                  {count}
                  <span className="sr-only"> items</span>
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

function OfflinePill() {
  return (
    <span role="status" className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-800">
      <Icon name="wifiOff" className="size-3.5" />
      Offline
    </span>
  );
}
