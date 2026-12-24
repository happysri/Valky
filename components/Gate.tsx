"use client";

import { transitName } from "@/lib/city";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { time12 } from "@/lib/format";
import { NO_GATE_STATUS, REPORTS_NEEDED, WINDOW_MIN, alertText, clockTime, freshCheckIn, gateReportable, hhmmOf, pruneStatus, type GateStatus } from "@/lib/gate";
import { filledText } from "@/lib/feedback";
import { bikeFare, formatKm, metroFare } from "@/lib/geo";
import { dayNumber, runsOn } from "@/lib/multiday";
import { EMPTY_IDS, KEYS, useHydrated, useStored } from "@/lib/hooks";
import { NEARBY_KM, activeDrivesNear } from "@/lib/survival";
import { useWalkins } from "@/lib/walkins";
import type { CheckIn, CrowdStatus, Walkin } from "@/lib/types";
import { useAuth } from "./Auth";
import { Icon } from "./icons";

type Note = { tone: "ok" | "warn"; text: string };
/** The user's own last report per drive, kept on the device so the button can show it. */
type MyReports = Record<string, { kind: "closed" | "open"; at: string }>;
const NO_REPORTS: MyReports = {};
const NO_DISMISSED: Record<string, string> = {};
const NO_CHECKINS: Record<string, CheckIn> = {};
const POLL_MS = 60_000;

type Ctx = {
  status: GateStatus;
  /** null until the first answer; false when the server has no database. */
  live: boolean | null;
  busy: string | null;
  notes: Record<string, Note>;
  mine: MyReports;
  report: (w: Walkin) => void;
  stillOpen: (w: Walkin) => void;
};

const GateContext = createContext<Ctx | null>(null);

export function useGate() {
  const ctx = useContext(GateContext);
  if (!ctx) throw new Error("useGate must be used inside GateProvider");
  return ctx;
}

type Fix = { lat: number; lng: number; accuracy: number };

/** One location reading, or null if the browser has none or the user says no. Never rejects. */
function getFix(): Promise<Fix | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      () => resolve(null),
      // Always a fresh reading: a cached one could place the user where they were a minute ago.
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
    );
  });
}

export function GateProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [fetched, setStatus] = useState<GateStatus>(NO_GATE_STATUS);
  // Alerts lapse 60 minutes after the last report, even when the phone could not refetch (offline).
  const [clock, setClock] = useState(0);
  const status = useMemo(() => (clock ? pruneStatus(fetched, clock) : fetched), [fetched, clock]);
  const [live, setLive] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, Note>>({});
  const [mine, setMine] = useStored<MyReports>(KEYS.gate, NO_REPORTS);
  const off = useRef(false);

  const load = useCallback(async () => {
    // Battery saver stops background network use.
    if (off.current || document.visibilityState === "hidden" || document.documentElement.classList.contains("saver")) return;
    try {
      const res = await fetch("/api/gate", { cache: "no-store" });
      if (res.status === 503) {
        off.current = true;
        setLive(false);
      } else if (res.ok) {
        setStatus((await res.json()) as GateStatus);
        setLive(true);
      }
    } catch {
      // Offline: keep showing the last known state.
    }
  }, []);

  useEffect(() => {
    void load();
    setClock(Date.now());
    const timer = window.setInterval(() => {
      setClock(Date.now());
      void load();
    }, POLL_MS);
    const wake = () => void load();
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [load]);

  const send = useCallback(
    async (w: Walkin, kind: "closed" | "open") => {
      const note = (tone: Note["tone"], text: string) => setNotes((n) => ({ ...n, [w.id]: { tone, text } }));
      if (auth.status === "anon") return auth.openAuth();
      if (auth.status !== "user" || !auth.user) {
        return note("warn", "Gate reports open soon. Until then, check the company's own post before you travel.");
      }
      setBusy(w.id);
      try {
        // Asking is optional for a closed report; the browser shows its own permission prompt.
        const fix = await getFix();
        if (kind === "open" && !fix && !auth.user.isAdmin) {
          return note("warn", "Allow location to confirm you are at the venue. It is checked once and not stored.");
        }
        const res = await fetch("/api/gate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ drive: w.id, kind, ...(fix ?? {}) }),
        });
        const data = (await res.json().catch(() => null)) as
          | { ok?: boolean; message?: string; alert?: boolean; counted?: number; needed?: number; near?: boolean; status?: GateStatus }
          | null;
        if (!res.ok || !data?.ok) return note("warn", data?.message ?? "Could not send your report. Please try again.");
        if (data.status) setStatus(data.status);
        setMine((all) => ({ ...all, [w.id]: { kind, at: new Date().toISOString() } }));
        if (kind === "open") return note("ok", "Thank you. The alert has been cleared.");
        const left = Math.max(0, (data.needed ?? REPORTS_NEEDED) - (data.counted ?? 1));
        note(
          "ok",
          data.alert
            ? "Report recorded."
            : `Report recorded${data.near ? " (location checked)" : ""}. A public alert shows once ${left} more ${left === 1 ? "attendee reports" : "attendees report"} within ${WINDOW_MIN} minutes.`,
        );
      } catch {
        note("warn", "Could not reach the server. Check your connection.");
      } finally {
        setBusy(null);
      }
    },
    [auth, setMine],
  );

  const value = useMemo<Ctx>(
    () => ({ status, live, busy, notes, mine, report: (w) => void send(w, "closed"), stillOpen: (w) => void send(w, "open") }),
    [status, live, busy, notes, mine, send],
  );

  return (
    <GateContext.Provider value={value}>
      {children}
      <PivotCard status={status} />
    </GateContext.Provider>
  );
}

const amberGlass = "rounded-2xl border border-amber-300/60 bg-amber-50";

/**
 * Everything a drive shows about its gate: the candidate alert with the "still open"
 * override, the note left when an alert was cleared, and feedback on the user's own report.
 */
export function GateBanner({ walkin: w, className = "" }: { walkin: Walkin; className?: string }) {
  const gate = useGate();
  const alert = gate.status.alerts[w.id];
  const cleared = gate.status.cleared[w.id];
  const note = gate.notes[w.id];
  // An earlier day's attendees reported the positions filled: shown to anyone looking at a later day.
  const filledOn = gate.status.filled?.[w.id];
  const filled = filledOn && dayNumber(w) > filledOn.day ? filledOn : null;
  if (!alert && !cleared && !note && !filled) return null;

  return (
    <div className={`grid gap-2 ${className}`}>
      {filled && (
        <div role="status" className={`${amberGlass} p-3 text-sm text-amber-900`}>
          <p className="flex items-start gap-2">
            <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
            <span className="font-medium">{filledText(filled, dayNumber(w))}</span>
          </p>
          <p className="mt-1 pl-6 text-xs text-amber-800/80">Reported by candidates. Not confirmed by the company.</p>
        </div>
      )}
      {alert && (
        <div role="status" className={`${amberGlass} p-3 text-sm text-amber-900`}>
          <p className="flex items-start gap-2">
            <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
            <span className="font-medium">{alertText(alert)}</span>
          </p>
          <p className="mt-1 pl-6 text-xs text-amber-800/80">Reported by candidates. Not confirmed by the company.</p>
          <button
            type="button"
            onClick={() => gate.stillOpen(w)}
            disabled={gate.busy === w.id}
            className="mt-2.5 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300/70 bg-white px-3 text-[13px] font-semibold text-amber-900 transition hover:bg-white active:scale-[0.98] disabled:opacity-60"
          >
            <Icon name="locate" className="size-4" />
            {gate.busy === w.id ? "Checking…" : "I’m Here — Still Open"}
          </button>
        </div>
      )}
      {!alert && cleared && (
        <p role="status" className="flex items-start gap-2 rounded-2xl bg-emerald-50 px-3 py-2 text-[13px] text-emerald-800">
          <Icon name="check" className="mt-0.5 size-4 shrink-0" />
          <span>
            An attendee at the venue reported this drive still open at {clockTime(cleared.at)}. An earlier gate-closed alert was cleared.
          </span>
        </p>
      )}
      {note && (
        <p role={note.tone === "warn" ? "alert" : "status"} className={`px-1 text-xs ${note.tone === "warn" ? "text-amber-800" : "text-slate-600"}`}>
          {note.text}
        </p>
      )}
    </div>
  );
}

/** "Report Gate Closed / Slots Full": only while the drive is running today and no alert is already up. */
export function GateReportButton({ walkin: w, className = "" }: { walkin: Walkin; className?: string }) {
  const gate = useGate();
  const hydrated = useHydrated();
  if (!hydrated || w.community || gate.status.alerts[w.id]) return null;
  const now = new Date();
  if (!gateReportable(w, hhmmOf(now))) return null;
  const last = gate.mine[w.id];
  const sent = last?.kind === "closed" && now.getTime() - new Date(last.at).getTime() < WINDOW_MIN * 60 * 1000;

  return (
    <button type="button" onClick={() => gate.report(w)} disabled={sent || gate.busy === w.id} className={`${className} ${sent ? "text-amber-800" : "text-slate-600"}`}>
      <Icon name={sent ? "check" : "alert"} className="size-4 shrink-0" />
      {gate.busy === w.id ? "Sending…" : sent ? "Gate report sent" : "Report Gate Closed / Slots Full"}
    </button>
  );
}

/**
 * Pops up on any screen when a drive in today's route plan picks up a candidate alert:
 * the two nearest drives still taking walk-ins, with the fare to get there, and a
 * one-tap swap. Dismissed per alert, so a fresh alert shows again.
 */
function PivotCard({ status }: { status: GateStatus }) {
  const router = useRouter();
  const WALKINS = useWalkins();
  const [saved, setSaved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [dismissed, setDismissed] = useStored<Record<string, string>>(KEYS.pivot, NO_DISMISSED);
  const [checkins] = useStored<Record<string, CheckIn>>(KEYS.crowd, NO_CHECKINS);

  const hit = useMemo(() => {
    const closed = WALKINS.find((w) => w.dayOffset === 0 && runsOn(w, 0) && saved.includes(w.id) && status.alerts[w.id] && dismissed[w.id] !== status.alerts[w.id].at);
    if (!closed) return null;
    const now = new Date();
    const today = now.toDateString();
    const crowdOf = (w: Walkin): CrowdStatus => freshCheckIn(checkins[w.id], today, Date.now())?.status ?? w.crowd;
    // Still accepting: running now, not marked closed, no candidate alert of its own, and not already in the plan.
    const open = activeDrivesNear(closed, WALKINS, now, crowdOf, closed.id).filter((x) => !status.alerts[x.walkin.id] && !saved.includes(x.walkin.id));
    return { closed, alert: status.alerts[closed.id], near: open.filter((x) => x.km <= NEARBY_KM).slice(0, 2), beyond: open.find((x) => x.km > NEARBY_KM) ?? null };
  }, [WALKINS, status, saved, dismissed, checkins]);

  if (!hit) return null;
  const { closed, alert, near, beyond } = hit;
  const dismiss = () => setDismissed((d) => ({ ...d, [closed.id]: alert.at }));
  const switchTo = (id: string) => {
    setSaved((list) => [...list.filter((x) => x !== closed.id && x !== id), id]);
    dismiss();
    router.push("/plan");
  };

  return (
    <section
      role="alertdialog"
      aria-label={`Candidate alert for ${closed.company}`}
      className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-xl border border-amber-300/60 bg-amber-50 p-4 shadow-[0_16px_50px_rgb(15,23,42,0.18)] lg:inset-x-auto lg:bottom-6 lg:right-6 lg:w-[25rem] print:hidden"
    >
      <div className="flex items-start gap-2">
        <Icon name="alert" className="mt-0.5 size-5 shrink-0 text-amber-700" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-amber-950">{closed.company} is in your route plan</p>
          <p className="mt-0.5 text-[13px] leading-snug text-amber-900">{alertText(alert)}</p>
        </div>
        <button type="button" onClick={dismiss} aria-label="Dismiss alert" className="-mr-1 -mt-1 flex size-9 shrink-0 items-center justify-center rounded-full text-amber-800 hover:bg-slate-50">
          <Icon name="x" className="size-4" />
        </button>
      </div>

      {near.length > 0 ? (
        <>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-amber-800/80">Still taking walk-ins within {NEARBY_KM} km</p>
          <ul className="mt-1.5 grid gap-2">
            {near.map(({ walkin: w, km }) => (
              <li key={w.id} className="rounded-2xl bg-white p-3">
                <p className="line-clamp-2 break-words text-sm font-semibold">{w.company}</p>
                <p className="line-clamp-2 break-words text-xs text-slate-600">{w.role}</p>
                <p className="mt-1 text-xs text-slate-600">
                  <span className="font-semibold text-ink">≈ {formatKm(km)}</span> from {closed.area} · open till {time12(w.end)}
                </p>
                <p className="text-xs text-slate-600">
                  {transitName()} ≈ ₹{metroFare(km)} · Rapido bike ≈ ₹{bikeFare(km)}
                </p>
                <button
                  type="button"
                  onClick={() => switchTo(w.id)}
                  className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-royal px-3 text-[13px] font-semibold text-white transition active:scale-[0.98]"
                >
                  <Icon name="navigate" className="size-4" />
                  Switch My Route
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] leading-snug text-amber-800/80">
            Fares are estimates from the {closed.company} venue. Switching replaces that stop; you can add it back any time.
          </p>
        </>
      ) : (
        <p className="mt-3 rounded-2xl bg-white px-3 py-2.5 text-[13px] text-slate-600">
          No other drive within {NEARBY_KM} km is still taking walk-ins.
          {beyond && ` The nearest open one is ${beyond.walkin.company} in ${beyond.walkin.area}, about ${formatKm(beyond.km)} away.`}
        </p>
      )}
      <button type="button" onClick={dismiss} className="mt-2 inline-flex min-h-10 w-full items-center justify-center rounded-xl text-[13px] font-semibold text-amber-900 hover:bg-slate-50">
        Keep my plan
      </button>
    </section>
  );
}
