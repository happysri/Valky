"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { sampleBrief } from "@/lib/data";
import { filledText, summarise, type Insights } from "@/lib/feedback";
import { calendarDay, relativeDay, time12 } from "@/lib/format";
import { EMPTY_IDS, KEYS, readStored, useHydrated, useStored, writeStored } from "@/lib/hooks";
import { crowdTips, dayCount, dayNumber, driveKind, earlierDays, firstOffset, isMultiDay, megaLabel } from "@/lib/multiday";
import {
  NO_NOTICES,
  NO_PREFS,
  REMINDERS,
  REMINDER_KINDS,
  addNotices,
  buildIcs,
  dueNotices,
  icsFileName,
  leaveNotice,
  reminderUsable,
  type Notice,
  type ReminderKind,
  type ReminderPrefs,
} from "@/lib/reminders";
import { NO_PICKS, useWalkins, type DayPicks } from "@/lib/walkins";
import { NO_JOURNEY, followupNotices, type Journey } from "@/lib/progress";
import type { Walkin } from "@/lib/types";
import { areaPoint } from "@/lib/areas";
import { transitName } from "@/lib/city";
import { arrivalByKey } from "@/lib/hubs";
import { buildDayPlan } from "@/lib/scheduler";
import { Modal } from "./Auth";
import { useGate } from "./Gate";
import { Icon } from "./icons";
import { notifyPermission, systemNotify, type NotifyPermission } from "./Notify";
import { btnGhost, btnPrimary } from "./ui";

/* ---------- Small pieces ---------- */

/** "3-Day Mega Drive • Day 2 of 3". Nothing for a one-day drive. */
export function MegaPill({ walkin: w }: { walkin: Walkin }) {
  if (!isMultiDay(w)) return null;
  return <span className="inline-flex shrink-0 items-center rounded-full bg-tint px-2.5 py-1 text-xs font-semibold text-royal">{megaLabel(w)}</span>;
}

/** The same drive pointed at another of its days. */
const onDay = (w: Walkin, day: number): Walkin => ({ ...w, startOffset: firstOffset(w), dayOffset: firstOffset(w) + day - 1 });

const weekday = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString(undefined, { weekday: "short" });
};

/** Every drive of the day as one calendar file, so a single tap sets all the alarms. Made on the phone. */
export function downloadDayIcs(ws: Walkin[]) {
  if (ws.length === 0) return;
  if (ws.length === 1) return downloadIcs(ws[0]!);
  const cals = ws.map((w) => buildIcs(w, new Date(), window.location.origin));
  const head = cals[0]!.slice(0, cals[0]!.indexOf("BEGIN:VEVENT"));
  const events = cals.flatMap((c) => c.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) ?? []);
  saveCalendar(`${head}${events.join("\r\n")}\r\nEND:VCALENDAR\r\n`, "valky-my-day.ics");
}

export function downloadIcs(w: Walkin) {
  saveCalendar(buildIcs(w, new Date(), window.location.origin), icsFileName(w));
}

function saveCalendar(text: string, fileName: string) {
  const blob = new Blob([text], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a moment to start the download before the link is released.
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

type Permission = NotifyPermission;
const permission = notifyPermission;

/* ---------- Day picker + reminders sheet ---------- */

/**
 * Opens when a multi-day drive is added to the plan, and from any stop's "Reminders" button.
 * Picks the day to attend, switches the two reminders on or off, and exports the calendar file.
 */
export function DaySheet({ walkin: w, saved, onSave, onClose }: { walkin: Walkin; saved: boolean; onSave: () => void; onClose: () => void }) {
  const gate = useGate();
  const [picks, setPicks] = useStored<DayPicks>(KEYS.days, NO_PICKS);
  const [prefs, setPrefs] = useStored<ReminderPrefs>(KEYS.reminders, NO_PREFS);
  const multi = isMultiDay(w);
  const total = dayCount(w);
  const [day, setDay] = useState(dayNumber(w));
  // New to the plan: both reminders start on. Already in it: show what was chosen.
  const [on, setOn] = useState<Record<ReminderKind, boolean>>({
    night: prefs[w.id]?.night !== false,
    morning: prefs[w.id]?.morning !== false,
  });
  const [perm, setPerm] = useState<Permission>(permission);
  const [exported, setExported] = useState(false);

  const chosen = onDay(w, day);
  const now = new Date();
  const tips = crowdTips(total);
  const filled = gate.status.filled?.[w.id];
  const warnFilled = filled && day > filled.day ? filled : null;

  const confirm = async () => {
    const usable = (k: ReminderKind) => on[k] && reminderUsable(chosen, k, new Date());
    if (multi) setPicks({ ...picks, [w.id]: day });
    setPrefs({ ...prefs, [w.id]: { night: usable("night"), morning: usable("morning") } });
    if (!saved) onSave();
    // Asked here, on the user's tap, and only when a reminder is actually on.
    if ((usable("night") || usable("morning")) && permission() === "default") {
      try {
        setPerm(await Notification.requestPermission());
      } catch {
        // Older browsers: reminders still show inside the app.
      }
    }
    onClose();
  };

  return (
    <Modal title={multi ? "Pick your day" : "Reminders"} onClose={onClose}>
      <p className="-mt-3 text-sm text-slate-600">
        {w.company} · {multi ? driveKind(total) : `${relativeDay(w.dayOffset)}, ${time12(w.start)}`}
      </p>

      {multi && (
        <fieldset className="mt-4">
          <legend className="text-sm font-semibold">Which day will you attend?</legend>
          <div className="mt-2 grid gap-2">
            {tips.map((tip, i) => {
              const n = i + 1;
              const offset = firstOffset(w) + i;
              const past = offset < 0;
              const active = n === day;
              return (
                <button
                  key={n}
                  type="button"
                  disabled={past}
                  aria-pressed={active}
                  onClick={() => setDay(n)}
                  className={`flex min-h-14 items-center gap-3 rounded-2xl border px-3.5 text-left transition active:scale-[0.99] disabled:opacity-45 ${
                    active ? "border-royal bg-tint" : "border-line bg-white"
                  }`}
                >
                  <span className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${active ? "border-royal bg-royal text-white" : "border-slate-300"}`}>
                    {active && <Icon name="check" className="size-3.5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">
                      Attend Day {n} – {weekday(offset)}
                      <span className="font-normal text-slate-600"> · {past ? "Over" : offset <= 1 ? relativeDay(offset) : calendarDay(offset)}</span>
                    </span>
                    <span className="block text-xs text-slate-600">{tip}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 rounded-2xl bg-tint px-3 py-2 text-xs font-medium text-royal">
            <span className="font-semibold">Crowd Tip:</span> {tips.map((t, i) => `Day ${i + 1}: ${t}`).join(" • ")}
            <span className="mt-0.5 block font-normal text-royal/80">The usual pattern at multi-day drives, not a live count.</span>
          </p>
          {warnFilled && (
            <p role="status" className="mt-2 rounded-2xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
              {filledText(warnFilled, day)} Reported by candidates, not confirmed by the company.
            </p>
          )}
        </fieldset>
      )}

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold">Remind me</legend>
        <div className="mt-2 grid gap-2">
          {REMINDER_KINDS.map((kind) => {
            const usable = reminderUsable(chosen, kind, now);
            const active = on[kind] && usable;
            return (
              <button
                key={kind}
                type="button"
                role="switch"
                aria-checked={active}
                disabled={!usable}
                onClick={() => setOn((o) => ({ ...o, [kind]: !o[kind] }))}
                className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-white px-3.5 text-left disabled:opacity-50"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{REMINDERS[kind].label}</span>
                  <span className="block text-xs text-slate-600">{usable ? REMINDERS[kind].hint : "This time has already passed"}</span>
                </span>
                <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${active ? "bg-royal" : "bg-slate-300"}`}>
                  <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${active ? "left-[22px]" : "left-0.5"}`} />
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-slate-600">
          Reminders appear in Valky{perm === "granted" ? " and as a phone notification" : ""}. Add to Phone Calendar (.ics) for offline alerts.
        </p>
      </fieldset>

      <div className="mt-5 grid gap-2">
        <button type="button" onClick={() => void confirm()} className={btnPrimary}>
          <Icon name="check" className="size-4" />
          {saved ? "Save" : multi ? `Add Day ${day} to Day Plan` : "Add to Day Plan"}
        </button>
        <button
          type="button"
          onClick={() => {
            downloadIcs(chosen);
            setExported(true);
          }}
          className={btnGhost}
        >
          <Icon name="download" className="size-4" />
          Add to Phone Calendar (.ics)
        </button>
        {exported && (
          <p role="status" className="text-center text-xs text-slate-600">
            Calendar file downloaded. Open it to add the event with both alerts. Made on this phone; nothing was sent anywhere.
          </p>
        )}
      </div>
    </Modal>
  );
}

/* ---------- Day 1 Insider Brief ---------- */

type Brief = { status: "loading" } | { status: "none" } | { status: "ready"; insights: Insights; sample: boolean };

/**
 * What attendees of the earlier days reported, for someone going on Day 2 or Day 3.
 * Shared totals come from the server; where no accounts backend is connected, the
 * sample listing shows a clearly labelled sample instead.
 */
export function InsiderBrief({ walkin: w, compact = false, className = "" }: { walkin: Walkin; compact?: boolean; className?: string }) {
  const day = dayNumber(w);
  const show = isMultiDay(w) && day > 1 && !w.community;
  const [brief, setBrief] = useState<Brief>({ status: "loading" });

  useEffect(() => {
    if (!show) return;
    let live = true;
    fetch(`/api/feedback?drive=${encodeURIComponent(w.id)}&before=${day}`, { cache: "no-store" })
      .then(async (res) => {
        if (!live) return;
        if (res.ok) return setBrief({ status: "ready", insights: (await res.json()) as Insights, sample: false });
        const sample = res.status === 503 ? sampleBrief(w.id) : null;
        setBrief(sample ? { status: "ready", insights: sample, sample: true } : { status: "none" });
      })
      .catch(() => live && setBrief({ status: "none" }));
    return () => {
      live = false;
    };
  }, [show, w.id, day]);

  if (!show || brief.status !== "ready") return null;
  const { insights, sample } = brief;
  const n = insights.attendees;
  const summary = summarise(insights);
  const questions = insights.questions.slice(0, compact ? 3 : 5);
  const title = `${earlierDays(day)} Insider Brief`;

  return (
    <section aria-label={title} className={`rounded-2xl border border-royal/25 bg-gradient-to-br from-royal/10 to-indigo-50/80 p-3.5 ${className}`}>
      <h3 className="flex items-center gap-2 text-sm font-bold text-royal">
        <Icon name="sparkle" className="size-4 shrink-0" />
        {title}
        {sample && <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600">Sample</span>}
      </h3>
      {n === 0 ? (
        <p className="mt-1.5 text-sm text-slate-600">
          No one from {earlierDays(day)} has shared yet. Check again the evening before you go.
        </p>
      ) : (
        <>
          <p className="mt-1 text-xs text-slate-600">
            You are going on Day {day}. {n} {n === 1 ? "attendee" : "attendees"} from {earlierDays(day)} reported:
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {summary.reality.map((b) => (
              <span key={b.key} className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-royal">
                {b.text}
              </span>
            ))}
            {summary.rounds && <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">{summary.rounds}</span>}
          </div>
          {questions.length > 0 && (
            <>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-600">Exact questions asked</p>
              <ul className="mt-1.5 grid gap-1.5">
                {questions.map((q, i) => (
                  <li key={i} translate="no" className="rounded-xl bg-white px-3 py-2 text-sm">
                    {q.text}
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link href={`/interview?drive=${w.id}`} className={`${btnGhost} min-h-10 px-2 text-[13px]`}>
              <Icon name="chat" className="size-4" />
              Practise these
            </Link>
            <Link href={`/resume?drive=${w.id}`} className={`${btnGhost} min-h-10 px-2 text-[13px]`}>
              <Icon name="file" className="size-4" />
              Tailor resume
            </Link>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            {sample
              ? "Sample brief for this demo listing. Real reports appear here once accounts are connected."
              : "Reported by attendees, not checked by Valky. Your day may differ."}
          </p>
        </>
      )}
    </section>
  );
}

/* ---------- Reminder scheduler ---------- */

const CHECK_MS = 30_000;

/** Fired when a link to /?drive=<id> is followed while the walk-ins screen is already open. */
export const OPEN_DRIVE_EVENT = "valky:open-drive";
function followLink(href: string) {
  const id = href.startsWith("/?drive=") ? href.slice("/?drive=".length) : null;
  if (id) window.dispatchEvent(new CustomEvent(OPEN_DRIVE_EVENT, { detail: id }));
}

export function useNotices() {
  const [notices, setNotices] = useStored<Notice[]>(KEYS.notices, NO_NOTICES);
  const markRead = useCallback((key?: string) => setNotices((list) => list.map((n) => (!key || n.key === key ? { ...n, read: true } : n))), [setNotices]);
  return { notices, unread: notices.filter((n) => !n.read).length, markRead };
}

/**
 * Runs while the app is open: delivers the reminders that have come due for drives in
 * the plan, and warns when an earlier day's attendees reported the positions filled.
 * A reminder missed while the app was closed is delivered on the next open, as long as
 * it is still useful. Mounted once, inside the gate provider.
 */
export function Reminders() {
  // Every city: a reminder for a saved drive must not depend on which city is on screen.
  const walkins = useWalkins("all");
  const gate = useGate();
  const hydrated = useHydrated();
  const [saved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [prefs] = useStored<ReminderPrefs>(KEYS.reminders, NO_PREFS);
  const { notices, markRead } = useNotices();
  const filled = gate.status.filled;
  const [journey] = useStored<Journey>(KEYS.journey, NO_JOURNEY);

  useEffect(() => {
    const check = () => {
      const now = new Date();
      const plan = walkins.filter((w) => saved.includes(w.id));
      const delivered = readStored<Notice[]>(KEYS.notices, NO_NOTICES);
      const fresh = dueNotices(plan, prefs, delivered, now);
      // Three hours after a drive is marked Attended: next-round mails often land in Spam.
      fresh.push(...followupNotices(journey, delivered, now));
      for (const w of plan) {
        const alert = filled?.[w.id];
        if (!alert || dayNumber(w) <= alert.day) continue;
        const key = `${w.id}|filled|${alert.day}`;
        if (delivered.some((n) => n.key === key)) continue;
        fresh.push({
          key,
          walkinId: w.id,
          kind: "filled",
          title: `Positions Filled Early: ${w.company}`,
          // The title already says "Positions Filled Early".
          body: `${filledText(alert, dayNumber(w)).replace(/^[^:]+: /, "")} Reported by candidates, not confirmed by the company.`,
          links: [{ label: "Open my plan", href: "/plan" }],
          at: now.toISOString(),
          read: false,
        });
      }
      // Time to leave for today's first drive, from the same schedule Home and My Day show.
      const today = plan.filter((w) => w.dayOffset === 0);
      const arrival = arrivalByKey(readStored<string>(KEYS.arrival, ""));
      const homeName = readStored<string>(KEYS.home, "");
      const origin = arrival ?? areaPoint(homeName);
      const dayPlan = origin ? buildDayPlan(today, origin, { originLabel: arrival ? arrival.name : homeName, transit: transitName(), rain: readStored<boolean>(KEYS.rain, false) }) : null;
      const leaveStep = dayPlan?.items.find((i) => i.kind === "leave");
      if (dayPlan && dayPlan.leaveMin !== null && leaveStep) {
        const leave = leaveNotice(dayPlan.drives[0], dayPlan.leaveMin, leaveStep.detail, delivered, now);
        if (leave) fresh.push(leave);
      }
      if (fresh.length === 0) return;
      writeStored(KEYS.notices, addNotices(delivered, fresh, now));
      fresh.forEach((n) => void systemNotify(n));
    };
    check();
    const timer = window.setInterval(check, CHECK_MS);
    const wake = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
    };
  }, [walkins, saved, prefs, filled, journey]);

  const pending = notices.filter((n) => !n.read);
  const top = pending[0];
  if (!hydrated || !top) return null;

  return (
    <div className="pointer-events-none fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-50 mx-auto max-w-md lg:left-auto lg:right-6 lg:mx-0 print:hidden">
      <div role="alert" className={`card pointer-events-auto rounded-xl p-4 shadow-lg ${top.kind === "filled" ? "border-amber-300/70! bg-amber-50!" : "bg-white!"}`}>
        <div className="flex items-start gap-3">
          <span className={`flex size-9 shrink-0 items-center justify-center rounded-2xl ${top.kind === "filled" ? "bg-amber-100 text-amber-800" : "bg-tint text-royal"}`}>
            <Icon name={top.kind === "filled" ? "alert" : top.kind === "leave" ? "navigate" : "bell"} className="size-[18px]" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-snug">{top.title}</p>
            <p className="mt-0.5 text-[13px] leading-snug text-slate-600">{top.body}</p>
          </div>
          <button type="button" onClick={() => markRead(top.key)} aria-label="Dismiss reminder" className="-mr-1 -mt-1 flex size-9 shrink-0 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100">
            <Icon name="x" className="size-4" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {top.links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => {
                markRead(top.key);
                followLink(l.href);
              }}
              className="inline-flex min-h-10 items-center rounded-xl bg-royal px-3 text-[13px] font-semibold text-white">
              {l.label}
            </Link>
          ))}
          {pending.length > 1 && (
            <Link href="/updates" className="ml-auto text-xs font-semibold text-royal">
              +{pending.length - 1} more
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
