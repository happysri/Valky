"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AREAS, UPDATES, WALKINS } from "@/lib/data";
import { ago, relativeDay, time12, timeWindow } from "@/lib/format";
import { EMPTY_IDS, KEYS, toggle, useConsent, useStored } from "@/lib/hooks";
import type { CheckIn, CrowdStatus, Walkin } from "@/lib/types";
import { useAuth } from "./Auth";
import { Icon, type IconName } from "./icons";
import { Chip, ChipRow, DayLabel, PageHeader, btnGhost, btnPrimary } from "./ui";

type Status = "saved" | "attended" | "shortlisted";
type StatusMap = Record<string, Exclude<Status, "saved">>;
const NO_STATUS: StatusMap = {};
const NO_CHECKINS: Record<string, CheckIn> = {};

const STATUSES: { value: Status; label: string; tone: string }[] = [
  { value: "saved", label: "Saved", tone: "text-royal" },
  { value: "attended", label: "Attended", tone: "text-violet-700" },
  { value: "shortlisted", label: "Shortlisted", tone: "text-emerald-700" },
];

type Notice = { id: string; kind: "reminder" | "crowd" | "update"; title: string; body: string; when: string };
const NOTICE_KINDS: Record<Notice["kind"], { label: string; icon: IconName; tone: string }> = {
  reminder: { label: "Reminders", icon: "clock", tone: "bg-royal/10 text-royal" },
  crowd: { label: "Crowd alerts", icon: "alert", tone: "bg-amber-50 text-amber-700" },
  update: { label: "Drive updates", icon: "bell", tone: "bg-violet-50 text-violet-700" },
};

export function DashboardView() {
  const [saved, setSaved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [statuses, setStatuses] = useStored<StatusMap>(KEYS.status, NO_STATUS);
  const [areas, setAreas] = useStored<string[]>(KEYS.areas, EMPTY_IDS);
  const [checkins] = useStored<Record<string, CheckIn>>(KEYS.crowd, NO_CHECKINS);
  const [statusFilter, setStatusFilter] = useState<Status | "all">("all");
  const [noticeFilter, setNoticeFilter] = useState<Notice["kind"] | "all">("all");

  const inAreas = (w: Walkin) => areas.length === 0 || areas.includes(w.area);
  const statusOf = (id: string): Status => statuses[id] ?? "saved";

  const tracked = useMemo(
    () => WALKINS.filter((w) => saved.includes(w.id)).sort((a, b) => a.dayOffset - b.dayOffset || a.start.localeCompare(b.start)),
    [saved],
  );
  const counts = {
    saved: tracked.filter((w) => statusOf(w.id) === "saved").length,
    attended: tracked.filter((w) => statusOf(w.id) === "attended").length,
    shortlisted: tracked.filter((w) => statusOf(w.id) === "shortlisted").length,
  };
  const rows = tracked.filter((w) => inAreas(w) && (statusFilter === "all" || statusOf(w.id) === statusFilter));
  const suggestions = WALKINS.filter((w) => !saved.includes(w.id) && inAreas(w))
    .sort((a, b) => a.dayOffset - b.dayOffset || a.start.localeCompare(b.start))
    .slice(0, 4);

  const setStatus = (id: string, status: Status) =>
    setStatuses((s) => {
      const next = { ...s };
      if (status === "saved") delete next[id];
      else next[id] = status;
      return next;
    });

  const notices = useMemo(() => {
    const list: Notice[] = [];
    const today = typeof window === "undefined" ? "" : new Date().toDateString();
    for (const w of tracked) {
      if (w.dayOffset === 0) {
        const mine = checkins[w.id];
        const crowd: CrowdStatus = mine && mine.day === today ? mine.status : w.crowd;
        if (crowd !== "active") {
          list.push({
            id: `c-${w.id}`,
            kind: "crowd",
            title: crowd === "heavy" ? `Heavy crowd at ${w.company}` : `Gate closed at ${w.company}`,
            body: crowd === "heavy" ? `Expect a long queue in ${w.area}. Reach early or go to your next stop first.` : `${w.area}: the gate is reported closed. Check before you travel.`,
            when: "Today",
          });
        }
      }
    }
    for (const w of tracked) {
      if (w.dayOffset <= 1 && statusOf(w.id) === "saved") {
        list.push({
          id: `r-${w.id}`,
          kind: "reminder",
          title: `${relativeDay(w.dayOffset)}, ${time12(w.start)}: ${w.company}`,
          body: `${w.role} · ${w.area}, ${w.landmark}. Reach 30 minutes early with your documents.`,
          when: relativeDay(w.dayOffset),
        });
      }
    }
    for (const u of UPDATES) list.push({ id: u.id, kind: "update", title: u.title, body: u.body, when: ago(u.hoursAgo) });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracked, checkins, statuses]);
  const shownNotices = notices.filter((n) => noticeFilter === "all" || n.kind === noticeFilter);

  return (
    <>
      <PageHeader title="My Applications & Schedule" subtitle="Track every drive from saved to shortlisted." />

      <section aria-label="Preferred locations" className="mb-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Preferred locations</p>
        <ChipRow label="Preferred locations">
          <Chip active={areas.length === 0} onClick={() => setAreas([])}>
            All areas
          </Chip>
          {AREAS.map((a) => (
            <Chip key={a} active={areas.includes(a)} onClick={() => setAreas((list) => toggle(list, a))}>
              {a}
            </Chip>
          ))}
        </ChipRow>
      </section>

      <div className="grid gap-4 xl:grid-cols-[1fr_22rem] xl:items-start">
        <div className="grid gap-4">
          {/* Status tiles double as filters */}
          <div className="grid grid-cols-3 gap-3">
            {STATUSES.map((s) => {
              const active = statusFilter === s.value;
              return (
                <button
                  key={s.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(active ? "all" : s.value)}
                  className={`glass rounded-3xl p-4 text-left transition active:scale-[0.98] ${active ? "ring-2 ring-royal/40" : ""}`}
                >
                  <span className={`block text-3xl font-bold ${s.tone}`}>{counts[s.value]}</span>
                  <span className="mt-0.5 block text-sm font-medium text-slate-600">{s.label}</span>
                </button>
              );
            })}
          </div>

          <section aria-labelledby="apps-heading" className="glass rounded-3xl p-4">
            <h2 id="apps-heading" className="mb-3 font-semibold">
              Applications & schedule
            </h2>
            {tracked.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm text-slate-500">Nothing tracked yet. Add a walk-in to your day plan to see it here.</p>
                <Link href="/" className={`${btnPrimary} mt-4`}>
                  Browse walk-ins
                </Link>
              </div>
            ) : rows.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No tracked drives match these filters.</p>
            ) : (
              <ul className="grid gap-2">
                {rows.map((w) => (
                  <li key={w.id} className="grid gap-3 rounded-2xl bg-white/60 p-3 md:grid-cols-[1fr_auto] md:items-center">
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">{w.company}</p>
                      <p className="text-sm text-slate-500">{w.role}</p>
                      <p className="mt-1 text-sm text-slate-600">
                        <span className="font-medium text-ink">
                          <DayLabel offset={w.dayOffset} />
                        </span>
                        <span className="text-slate-400"> · </span>
                        {timeWindow(w)}
                        <span className="text-slate-400"> · </span>
                        {w.area}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div role="group" aria-label={`Status for ${w.company}`} className="inline-flex rounded-xl bg-slate-100/90 p-1">
                        {STATUSES.map((s) => {
                          const on = statusOf(w.id) === s.value;
                          return (
                            <button
                              key={s.value}
                              type="button"
                              aria-pressed={on}
                              onClick={() => setStatus(w.id, s.value)}
                              className={`min-h-9 rounded-lg px-2.5 text-[13px] font-semibold transition ${on ? `bg-white shadow-sm ${s.tone}` : "text-slate-500"}`}
                            >
                              {s.label}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${w.company}`}
                        onClick={() => {
                          setSaved((list) => list.filter((id) => id !== w.id));
                          setStatus(w.id, "saved");
                        }}
                        className="flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-red-600"
                      >
                        <Icon name="x" className="size-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {suggestions.length > 0 && (
            <section aria-labelledby="suggest-heading" className="glass rounded-3xl p-4">
              <h2 id="suggest-heading" className="mb-3 font-semibold">
                {areas.length ? "More drives in your areas" : "More drives this week"}
              </h2>
              <ul className="grid gap-2 md:grid-cols-2">
                {suggestions.map((w) => (
                  <li key={w.id} className="flex items-center justify-between gap-3 rounded-2xl bg-white/60 p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{w.company}</p>
                      <p className="truncate text-xs text-slate-500">
                        {relativeDay(w.dayOffset)} · {time12(w.start)} · {w.area}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Add ${w.company} to day plan`}
                      onClick={() => setSaved((list) => toggle(list, w.id))}
                      className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-royal/10 text-royal"
                    >
                      <Icon name="plus" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="grid gap-4">
          <section aria-labelledby="notice-heading" className="glass rounded-3xl p-4">
            <h2 id="notice-heading" className="mb-3 font-semibold">
              Notifications
            </h2>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {(["all", "reminder", "crowd", "update"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={noticeFilter === k}
                  onClick={() => setNoticeFilter(k)}
                  className={`min-h-9 rounded-full px-3 text-[13px] font-medium transition ${
                    noticeFilter === k ? "bg-ink text-white" : "bg-white/70 text-slate-600"
                  }`}
                >
                  {k === "all" ? "All" : NOTICE_KINDS[k].label}
                </button>
              ))}
            </div>
            {shownNotices.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">Nothing here right now.</p>
            ) : (
              <ul className="grid gap-2">
                {shownNotices.map((n) => (
                  <li key={n.id} className="flex items-start gap-3 rounded-2xl bg-white/60 p-3">
                    <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${NOTICE_KINDS[n.kind].tone}`}>
                      <Icon name={NOTICE_KINDS[n.kind].icon} className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold leading-snug">{n.title}</p>
                      <p className="mt-0.5 text-[13px] text-slate-600">{n.body}</p>
                      <p className="mt-1 text-xs text-slate-400">{n.when}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <ProfileSettings />
        </div>
      </div>
    </>
  );
}

function ProfileSettings() {
  const [consent, setConsent] = useConsent();
  const [confirming, setConfirming] = useState(false);
  const [deleted, setDeleted] = useState<"done" | "failed" | null>(null);
  const auth = useAuth();

  return (
    <section aria-labelledby="settings-heading" className="glass rounded-3xl p-4">
      <h2 id="settings-heading" className="font-semibold">
        Profile Settings
      </h2>

      {auth.status === "user" && auth.user ? (
        <div className="mt-3 rounded-2xl bg-white/60 p-3">
          <p className="truncate text-sm font-semibold">{auth.user.name || auth.user.email}</p>
          <p className="truncate text-xs text-slate-500">{auth.user.email}</p>
          <p className="mt-2 text-sm text-slate-600">
            <strong className="font-semibold text-ink">{auth.credits}</strong> resume download {auth.credits === 1 ? "credit" : "credits"}
            {auth.user.pass ? " · Placement Pass active" : ""}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={auth.openUpgrade} className={btnPrimary}>
              Upgrade
            </button>
            <button type="button" onClick={() => void auth.signOut()} className={btnGhost}>
              Sign out
            </button>
          </div>
        </div>
      ) : (
        auth.status === "anon" && (
          <div className="mt-3 rounded-2xl bg-white/60 p-3">
            <p className="text-sm text-slate-600">Sign in to back up your resume and day plan, and to get 1 free resume download.</p>
            <button type="button" onClick={auth.openAuth} className={`${btnPrimary} mt-3 w-full`}>
              Sign in or create account
            </button>
          </div>
        )
      )}

      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <p id="consent-label" className="text-sm font-semibold">
            Privacy consent (DPDP Act 2023)
          </p>
          <p id="consent-help" className="mt-1 text-[13px] leading-relaxed text-slate-600">
            I agree that Valky may send my resume and mock-interview answers to its AI service to review them. Nothing is sent
            unless this is on. You can withdraw consent at any time.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={consent.granted}
          aria-labelledby="consent-label"
          aria-describedby="consent-help"
          onClick={() => setConsent(!consent.granted)}
          className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition ${consent.granted ? "bg-royal" : "bg-slate-300"}`}
        >
          <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${consent.granted ? "left-[22px]" : "left-0.5"}`} />
        </button>
      </div>
      {consent.at && (
        <p className="mt-2 text-xs text-slate-400" suppressHydrationWarning>
          Consent {consent.granted ? "given" : "withdrawn"} on {new Date(consent.at).toLocaleString()}
        </p>
      )}

      <div className="mt-4 border-t border-slate-200/70 pt-4">
        <p className="text-sm font-semibold">Delete My Data</p>
        <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
          Removes your resume, day plan, application statuses, check-ins, preferences and consent record from this device
          {auth.status === "user" ? ", and permanently deletes your Valky account, credits and submissions" : ""}. This cannot be
          undone.
        </p>
        {confirming ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setConfirming(false)} className={btnGhost}>
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                const ok = await auth.deleteEverything();
                setConfirming(false);
                setDeleted(ok ? "done" : "failed");
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-red-600 px-4 text-sm font-semibold text-white active:scale-[0.98]"
            >
              Yes, delete everything
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDeleted(null);
              setConfirming(true);
            }}
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-2xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700"
          >
            Delete My Data
          </button>
        )}
        <p role="status" className={`mt-2 text-sm font-medium ${deleted === "failed" ? "text-red-700" : "text-emerald-700"}`}>
          {deleted === "done" ? "Your data has been deleted." : deleted === "failed" ? "Could not delete your account. Nothing was removed; please try again." : ""}
        </p>
      </div>
    </section>
  );
}
