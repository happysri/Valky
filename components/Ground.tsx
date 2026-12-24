"use client";

import { activeCity } from "@/lib/city";
import Link from "next/link";
import { useEffect, useState } from "react";
import { areaPoint } from "@/lib/areas";
import { calendarDay, relativeDay, time12 } from "@/lib/format";
import { FRAME_MAX, FRAME_STARTERS, type FrameKind } from "@/lib/frame";
import { formatKm } from "@/lib/geo";
import { OFFER_CHECKS, ctcLabel, ctcRange, ctcScript, expectedReturn, lateReturn, safeStatusText, statedSalary, whatsappUrl } from "@/lib/ground";
import { matchPhrases, type Phrase } from "@/lib/coach";
import { EMPTY_IDS, KEYS, readStored, toggle, useConsent, useHydrated, useOnline, useStored } from "@/lib/hooks";
import { arrivals, arrivalByKey, nearestMetro, nearestTransit } from "@/lib/hubs";
import type { Walkin } from "@/lib/types";
import { Icon } from "./icons";
import { Chip, btnGhost, btnPrimary, inputCls } from "./ui";

/* ---------- Battery saver state ---------- */

type BatteryLike = EventTarget & { level: number; charging: boolean };
type SaverPref = "auto" | "on" | "off";
export const LOW_BATTERY = 0.2;

/** Battery level (0 to 1) where the browser reports it; null elsewhere (Safari and Firefox do not). */
function useBattery() {
  const [state, setState] = useState<{ level: number; charging: boolean } | null>(null);
  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryLike> };
    if (typeof nav.getBattery !== "function") return;
    let battery: BatteryLike | null = null;
    let live = true;
    const read = () => battery && live && setState({ level: battery.level, charging: battery.charging });
    nav
      .getBattery()
      .then((b) => {
        battery = b;
        read();
        b.addEventListener("levelchange", read);
        b.addEventListener("chargingchange", read);
      })
      .catch(() => {
        // Blocked by policy: the manual toggle still works.
      });
    return () => {
      live = false;
      battery?.removeEventListener("levelchange", read);
      battery?.removeEventListener("chargingchange", read);
    };
  }, []);
  return state;
}

/**
 * Battery-saver mode: on automatically under 20% (when the browser reports the battery
 * and the phone is not charging), or whenever the user switches it on by hand.
 */
export function useSaver() {
  const battery = useBattery();
  const [pref, setPref] = useStored<SaverPref>(KEYS.saver, "auto");
  const low = battery !== null && battery.level < LOW_BATTERY && !battery.charging;
  const active = pref === "on" || (pref === "auto" && low);

  // "Off" only overrides the current low spell: once the battery recovers, automatic mode returns.
  useEffect(() => {
    if (pref === "off" && battery !== null && !low) setPref("auto");
  }, [pref, battery, low, setPref]);

  useEffect(() => {
    document.documentElement.classList.toggle("saver", active);
    return () => document.documentElement.classList.remove("saver");
  }, [active]);

  return { active, low, level: battery ? Math.round(battery.level * 100) : null, toggle: () => setPref(active ? "off" : "on") };
}

export function SaverToggle({ saver, compact = false }: { saver: ReturnType<typeof useSaver>; compact?: boolean }) {
  const label = saver.active ? "Turn off Dark / Battery Saver" : "Turn on Dark / Battery Saver";
  if (compact) {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={saver.active}
        aria-label={label}
        title="Dark / Battery Saver"
        onClick={saver.toggle}
        className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-white text-slate-600"
      >
        <Icon name="battery" />
      </button>
    );
  }
  return (
    <button type="button" role="switch" aria-checked={saver.active} onClick={saver.toggle} className={`${btnGhost} w-full`}>
      <Icon name="battery" className="size-4" />
      Dark / Battery Saver{saver.level !== null ? ` · ${saver.level}%` : ""}
    </button>
  );
}

/* ---------- "Help me frame in simple English" ---------- */

type Framed = { english: string; tip: string };

/**
 * The candidate types a thought in Telugu or Tenglish and gets it back as short,
 * easy-to-say interview English. Needs the AI service; without it the helper
 * shows sentence starters instead of pretending to translate.
 */
export function FrameHelper({
  kind,
  question,
  role,
  company,
  onUse,
}: {
  kind: FrameKind;
  question?: string;
  role: string;
  company: string;
  /** When given, a button puts the framed answer where the user is writing. */
  onUse?: (text: string) => void;
}) {
  const [consent] = useConsent();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Framed | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [starters, setStarters] = useState(false);
  const [copied, setCopied] = useState(false);
  const [phrases, setPhrases] = useState<Phrase[] | null>(null);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-10 items-center gap-1.5 text-[13px] font-semibold text-royal">
        <Icon name="sparkle" className="size-4" />
        Help me frame in simple English
      </button>
    );
  }

  /** The phrase book: works on the phone, sends nothing anywhere. */
  const lookUp = (why?: string) => {
    const found = matchPhrases(text);
    setResult(null);
    setPhrases(found);
    setStarters(found.length === 0);
    setNote(found.length ? (why ?? null) : `${why ? `${why} ` : ""}No ready sentence matches that yet. Build your answer with these starters:`);
  };

  const frame = async () => {
    setNote(null);
    setResult(null);
    setStarters(false);
    setPhrases(null);
    if (!online) return lookUp("You are offline, so these come from the phrase book on your phone.");
    setBusy(true);
    try {
      const res = await fetch("/api/frame", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim(), kind, question: question?.slice(0, 300), role, company }),
      });
      const data = (await res.json().catch(() => null)) as (Partial<Framed> & { code?: string; message?: string }) | null;
      if (res.ok && data && typeof data.english === "string") {
        if (data.english) return setResult({ english: data.english, tip: data.tip ?? "" });
        return setNote(data.tip || "Valky could not turn that into an answer. Type what you want to tell the interviewer.");
      }
      if (data?.code === "not_configured") return lookUp("These come from the phrase book on your phone.");
      setNote(data?.message ?? "Could not frame it just now. Please try again.");
    } catch {
      setNote("Could not reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.english);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNote("Could not copy. Press and hold the text to copy it.");
    }
  };

  return (
    <div className="rounded-2xl border border-royal/20 bg-white p-3">
      <label className="block">
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          <Icon name="sparkle" className="size-4 text-royal" />
          Help me frame in simple English
        </span>
        <span className="mt-0.5 block text-xs text-slate-600">Type your thought in Telugu, Tenglish or rough English. Valky gives you short, easy-to-say interview English.</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, FRAME_MAX))}
          rows={3}
          maxLength={FRAME_MAX}
          lang="te"
          placeholder={kind === "pitch" ? "e.g. Nenu B.Tech CSE 2025 lo complete chesanu, Java baaga vachu…" : "e.g. Final year lo attendance app chesanu, team lo nenu backend chusanu…"}
          className={`${inputCls} mt-2 resize-y`}
        />
      </label>

      <div className={`mt-2 grid gap-2 ${consent.granted ? "grid-cols-2" : "grid-cols-1"}`}>
        <button type="button" onClick={() => lookUp()} disabled={text.trim().length < 3} data-testid="phrase-find" className={`${consent.granted ? btnGhost : btnPrimary} w-full`}>
          Ready sentences
        </button>
        {consent.granted && (
          <button type="button" onClick={() => void frame()} disabled={busy || text.trim().length < 3} className={`${btnPrimary} w-full`}>
            {busy ? "Framing…" : "Frame it with AI"}
          </button>
        )}
      </div>
      {!consent.granted && (
        <p className="mt-2 text-xs text-slate-600">
          Ready sentences work on your phone. A full AI rewrite sends what you type to the AI service, so it needs your consent in{" "}
          <Link href="/profile" className="font-semibold text-royal">
            Profile Settings
          </Link>
          .
        </p>
      )}

      {note && (
        <p role="status" className="mt-2 text-xs text-amber-800">
          {note}
        </p>
      )}
      {phrases && phrases.length > 0 && (
        <ul data-testid="phrases" aria-live="polite" className="mt-2 grid gap-2">
          {phrases.map((p) => (
            <li key={p.when} className="rounded-2xl bg-tint p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-royal">{p.when}</p>
              <p translate="no" className="mt-1 text-[15px] leading-relaxed">{p.say}</p>
              {onUse && (
                <button type="button" onClick={() => onUse(p.say)} className="mt-1.5 inline-flex min-h-9 items-center gap-1 text-[13px] font-semibold text-royal">
                  <Icon name="check" className="size-4" />
                  Use as my answer
                </button>
              )}
            </li>
          ))}
          <li className="text-xs text-slate-600">Fill each blank with your own details, then say it aloud twice.</li>
        </ul>
      )}
      {starters && (
        <ol translate="no" className="mt-1.5 grid list-decimal gap-1 pl-5 text-sm text-slate-700">
          {FRAME_STARTERS[kind].map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      )}

      {result && (
        <div className="mt-3 rounded-2xl bg-tint p-3" aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-wide text-royal">Say it like this</p>
          <p translate="no" className="mt-1.5 text-[15px] leading-relaxed">{result.english}</p>
          {result.tip && <p className="mt-2 text-xs text-slate-600">Tip: {result.tip}</p>}
          <div className={`mt-3 grid gap-2 ${onUse ? "grid-cols-2" : "grid-cols-1"}`}>
            <button type="button" onClick={copy} className={`${btnGhost} min-h-10`}>
              <Icon name={copied ? "check" : "copy"} className="size-4" />
              {copied ? "Copied" : "Copy"}
            </button>
            {onUse && (
              <button type="button" onClick={() => onUse(result.english)} className={`${btnGhost} min-h-10`}>
                <Icon name="check" className="size-4" />
                Use as my answer
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-slate-600">Written only from what you typed. Read it aloud twice; change any word that feels hard to say.</p>
        </div>
      )}
    </div>
  );
}

/* ---------- Safety: transit distance and WhatsApp status ---------- */

/** "≈ 600 m to Hitech City Metro": how far the nearest Metro or main bus station is from the venue. */
export function HubLine({ walkin: w }: { walkin: Walkin }) {
  const near = nearestTransit(w);
  return (
    <span>
      ≈ {formatKm(near.km)} to {near.hub.name}
    </span>
  );
}

function useHomePoint() {
  const [home] = useStored<string>(KEYS.home, "");
  return areaPoint(home) ?? null;
}

export function SafeShareButton({ walkin: w, className }: { walkin: Walkin; className: string }) {
  const home = useHomePoint();
  const share = () => {
    const day = `${relativeDay(w.dayOffset)}, ${calendarDay(w.dayOffset)}`;
    window.open(whatsappUrl(safeStatusText(w, day, nearestTransit(w), home)), "_blank", "noopener,noreferrer");
  };
  return (
    <button type="button" onClick={share} className={className}>
      <Icon name="shield" className="size-4 shrink-0" />
      Share Safe Status on WhatsApp
    </button>
  );
}

/** Getting there and back safely, for the detail sheet. */
export function SafetyBlock({ walkin: w }: { walkin: Walkin }) {
  const home = useHomePoint();
  const hydrated = useHydrated();
  const late = lateReturn(w);
  return (
    <section aria-label="Safety and travel" className="mt-4 rounded-2xl bg-slate-50 p-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <Icon name="shield" className="size-4 text-slate-600" />
        Safety &amp; Travel
      </h3>
      <ul className="mt-2 grid gap-1 text-sm text-slate-700">
        <li>
          <HubLine walkin={w} /> <span className="text-slate-600">(estimate)</span>
        </li>
        <li>
          {w.cab
            ? "Cab facility: 2-way cab stated in the listing. Ask HR whether the drop is to your door."
            : late
              ? "Cab facility: none stated. Plan your trip home before you go in."
              : "Cab facility: none stated in the listing."}
        </li>
        {late && <li className="text-amber-800">Evening or shift role: ask about shift timings, cab drop times and whether women staff are dropped home first or last.</li>}
      </ul>
      <SafeShareButton walkin={w} className={`${btnGhost} mt-3 w-full`} />
      <p className="mt-2 text-xs text-slate-600">
        Sends the company, landmark and an expected return time{hydrated ? ` of about ${time12(expectedReturn(w, home))}` : ""} to a contact you choose in WhatsApp.
        {!home && " Pick your PG area on the Walk-ins screen for a closer estimate."} It is a message, not live tracking.
      </p>
    </section>
  );
}

/* ---------- Expected CTC ---------- */

export function CtcCard({ walkin: w }: { walkin: Walkin }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const range = ctcRange(w);
  const stated = statedSalary(w);
  const script = ctcScript(w);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(script);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyFailed(true);
    }
  };

  return (
    <section className="mt-4 rounded-2xl bg-slate-50">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-12 w-full items-center gap-2 px-3 text-left text-sm font-semibold">
        <Icon name="wallet" className="size-4 shrink-0 text-slate-600" />
        <span className="flex-1">Expected CTC: {ctcLabel(range)}</span>
        <Icon name="chevron" className={`size-4 shrink-0 text-slate-600 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="grid gap-2.5 px-3 pb-3">
          <p className="text-sm text-slate-700">
            Freshers in {activeCity().key === "hyd" ? "Hyderabad" : "South Indian metros"} are typically offered <strong className="font-semibold text-ink">{ctcLabel(range)}</strong> for {range.basis} roles.
            {stated && (
              <>
                {" "}
                This listing states <strong className="font-semibold text-ink">{stated}</strong>.
              </>
            )}
          </p>
          <div className="rounded-xl bg-tint p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-royal">If they ask &ldquo;What are your salary expectations?&rdquo;</p>
            <p className="mt-1.5 text-[15px] leading-relaxed">{script}</p>
            <button type="button" onClick={copy} className={`${btnGhost} mt-2.5 min-h-10 w-full`}>
              <Icon name={copied ? "check" : "copy"} className="size-4" />
              {copied ? "Copied" : "Copy answer"}
            </button>
            {copyFailed && <p className="mt-1.5 text-xs text-amber-800">Could not copy. Press and hold the text to copy it.</p>}
          </div>
          <p className="text-xs text-slate-600">
            A broad market estimate by Valky, not a figure from {w.company}. Offers vary with the company, your degree and the shift. Never pay anyone to get a
            higher package.
          </p>
        </div>
      )}
    </section>
  );
}

/* ---------- Out-of-station arrival ---------- */

/** Route Planner start point for candidates arriving by train or bus, with cloakroom and freshen-up tips. */
export function ArrivalPicker({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  const arrival = arrivalByKey(value);
  const metro = arrival ? nearestMetro(arrival) : null;
  return (
    <section aria-label="Out-of-station arrival" className="card rounded-xl p-4">
      <h2 className="text-sm font-semibold">Arriving from out of station?</h2>
      <p className="mt-0.5 text-xs text-slate-600">Start your route from the station you get down at.</p>
      <div role="group" aria-label="Arrival point" className="mt-2.5 flex flex-wrap gap-1.5">
        {arrivals().map((a) => (
          <Chip key={a.key} active={a.key === value} onClick={() => onChange(a.key === value ? "" : a.key)}>
            {a.label}
          </Chip>
        ))}
      </div>
      {arrival && metro && (
        <div className="mt-3 rounded-2xl bg-slate-50 p-3">
          <p className="text-sm font-medium">
            Route starts at {arrival.name}.{" "}
            <span className="font-normal text-slate-600">
              {metro.km < 0.5 ? `${metro.hub.name} is at the station.` : `Nearest ${metro.hub.kind === "metro" ? "Metro" : "station"}: ${metro.hub.name}, ≈ ${formatKm(metro.km)} away.`}
            </span>
          </p>
          <ul className="mt-2 grid gap-1.5 text-sm text-slate-700">
            {arrival.tips.map((tip) => {
              const [head, ...rest] = tip.split(": ");
              return (
                <li key={head}>
                  <strong className="font-semibold text-ink">{head}:</strong> {rest.join(": ")}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-slate-600">General guidance. Counters, timings and charges change, so confirm at the enquiry desk. Keep valuables and certificates with you, not in the cloakroom.</p>
        </div>
      )}
    </section>
  );
}

/* ---------- Offer safety checklist ---------- */

export function OfferChecklist({ defaultOpen = false }: { defaultOpen?: boolean }) {
  const [done, setDone] = useStored<string[]>(KEYS.offer, EMPTY_IDS);
  const [open, setOpen] = useState<boolean | null>(null);
  const shown = open ?? defaultOpen;
  return (
    <section aria-labelledby="offer-heading" className="card rounded-xl p-4">
      <button type="button" onClick={() => setOpen(!shown)} aria-expanded={shown} className="flex w-full items-center gap-3 text-left">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
          <Icon name="shield" />
        </span>
        <span className="min-w-0 flex-1">
          <span id="offer-heading" className="block font-semibold">
            Got Selected? Offer Safety Checklist
          </span>
          <span className="block text-xs text-slate-600">Seven checks before you accept or sign anything.</span>
        </span>
        <Icon name="chevron" className={`size-4 shrink-0 text-slate-600 transition ${shown ? "rotate-180" : ""}`} />
      </button>
      {shown && (
        <>
          <ul className="mt-3 grid gap-1">
            {OFFER_CHECKS.map((c) => {
              const checked = done.includes(c.key);
              return (
                <li key={c.key}>
                  <label className={`flex cursor-pointer items-start gap-3 rounded-2xl p-2.5 ${c.danger ? "bg-red-50" : "hover:bg-white"}`}>
                    <input type="checkbox" checked={checked} onChange={() => setDone((d) => toggle(d, c.key))} className="mt-0.5 size-5 shrink-0 rounded-md accent-[var(--color-royal)]" />
                    <span className="min-w-0">
                      <span className={`block text-sm font-semibold ${c.danger ? "text-red-800" : ""}`}>{c.title}</span>
                      <span className="block text-[13px] leading-snug text-slate-600">{c.detail}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-slate-600">General guidance, not legal advice. If a company asks for originals or money, walk away and report the listing.</p>
        </>
      )}
    </section>
  );
}
