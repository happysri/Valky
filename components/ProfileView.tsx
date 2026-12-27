"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { KEYS, useStored } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { helpSheet } from "@/lib/signals";
import { STREAMS } from "@/lib/streams";
import { OfferChecklist } from "./Ground";
import { ProfileHero } from "./ProfileHero";
import { Icon } from "./icons";
import { InstallButton } from "./InstallButton";
import { ProfileSettings } from "./ProfileParts";
import { SkillFixCards, WeeklyCard } from "./Progress";
import { Tabs, btnGhost } from "./ui";

type Tab = "account" | "progress" | "offers";

/** Profile: the account and DPDP privacy controls, then progress and the offer-safety checklist on their own tabs. */
export function ProfileView() {
  const t = useT();
  const [tab, setTab] = useState<Tab>("account");
  const [streamKey, setStreamKey] = useStored<string>(KEYS.stream, "");
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash === "progress" || hash === "offers") setTab(hash);
  }, []);

  return (
    <>
      <h1 className="sr-only">{t("Profile")}</h1>
      <ProfileHero />
      <Tabs
        label="Profile sections"
        value={tab}
        onChange={setTab}
        tabs={[
          ["account", "Account"],
          ["progress", "Progress"],
          ["offers", "Offer Safety"],
        ]}
      />
      {tab === "account" && (
        <div className="grid gap-4">
          <ProfileSettings />
          <section aria-label="Preferences" className="card grid gap-3 rounded-2xl p-4">
            <label className="flex items-center gap-2 text-sm">
              <span className="shrink-0 font-bold">My stream</span>
              <select value={streamKey} onChange={(e) => setStreamKey(e.target.value)} aria-label="My stream" className="min-h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-sm font-medium">
                <option value="">Any stream</option>
                {STREAMS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              <InstallButton />
              <button type="button" data-testid="why-open" onClick={() => helpSheet.set("why")} className={btnGhost}>
                <Icon name="sparkle" className="size-4" />
                Why Valky?
              </button>
              <button type="button" onClick={() => helpSheet.set("guide")} className={btnGhost}>
                <Icon name="help" className="size-4" />
                How it works
              </button>
              <Link href="/refer" className={btnGhost}>
                <Icon name="gift" className="size-4" />
                Refer &amp; Earn
              </Link>
              <Link href="/updates" className={btnGhost}>
                <Icon name="bell" className="size-4" />
                Notifications
              </Link>
              <Link href="/post" className={btnGhost}>
                <Icon name="briefcase" className="size-4" />
                Recruiter? Post a walk-in
              </Link>
            </div>
          </section>
          <footer aria-label="Legal disclaimer" data-testid="disclaimer" className="px-1 pb-1 text-[11px] leading-relaxed text-slate-600">
            <strong className="font-semibold text-slate-600">Legal disclaimer.</strong> Valky is an independent listing and planning tool. It is not a recruiter, a placement agency or a partner of any company listed, and it never charges candidates to attend a drive. Listings, gate alerts and attendee feedback come from public posts, recruiters and other candidates and can be wrong or out of date: confirm the date, venue and eligibility with the company before you travel. Fares, distances, pay ranges and match scores are estimates. Company names are used only to identify drives; all trademarks belong to their owners. Your data is handled under the Digital Personal Data Protection Act, 2023, and you can withdraw consent or delete it above at any time.
          </footer>
        </div>
      )}
      {tab === "progress" && (
        <div className="grid gap-4">
          <WeeklyCard />
          <SkillFixCards />
        </div>
      )}
      {tab === "offers" && (
        <div className="grid gap-4">
          <OfferChecklist />
        </div>
      )}
    </>
  );
}
