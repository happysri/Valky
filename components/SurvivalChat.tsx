"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useWalkins } from "@/lib/walkins";
import { formatKm, mapsPlaceUrl, roadKm } from "@/lib/geo";
import { EMPTY_IDS, KEYS, toggle, useStored } from "@/lib/hooks";
import { FOOD_MAX_PRICE, MORNING_CHECKLIST, cityPlaces, PRINT_MAX_RATE } from "@/lib/places";
import type { Place, Walkin } from "@/lib/types";
import { Icon } from "./icons";
import { inputCls } from "./ui";

type Topic = "print" | "food" | "checklist";
type Message =
  | { id: number; from: "user"; text: string }
  | { id: number; from: "bot"; topic: Topic | "unknown"; venueId: string };

const PROMPTS: { topic: Topic; label: string }[] = [
  { topic: "print", label: "Nearest Print Shop (₹2/page)" },
  { topic: "food", label: "Budget Tiffin/Lunch (<₹80)" },
  { topic: "checklist", label: "Document Checklist" },
];

/** Typed questions are routed by keyword; this assistant is rule-based and works offline. */
function topicFor(text: string): Topic | "unknown" {
  const t = text.toLowerCase();
  if (/\b(print\w*|[xzj]erox\w*|photocop\w*|copy shop|copies)\b/.test(t)) return "print";
  if (/\b(food|tiffins?|lunch|meals?|eat|breakfast|hungry|mess)\b/.test(t)) return "food";
  if (/\b(checklist|documents?|carry|bring|aadhaar|aadhar)\b/.test(t)) return "checklist";
  return "unknown";
}

function nearby(kind: Place["kind"], venue: Walkin) {
  return cityPlaces().filter((p) => p.kind === kind && (kind === "print" ? p.price <= PRINT_MAX_RATE : p.price < FOOD_MAX_PRICE))
    .map((p) => ({ place: p, km: roadKm(venue, p) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 3);
}

export function SurvivalChat() {
  const [open, setOpen] = useState(false);
  const [saved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [pickedVenue, setPickedVenue] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const nextId = useRef(1);
  const logRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const WALKINS = useWalkins();
  const planned = useMemo(
    () => WALKINS.filter((w) => saved.includes(w.id)).sort((a, b) => a.dayOffset - b.dayOffset || a.start.localeCompare(b.start)),
    [WALKINS, saved],
  );
  const others = useMemo(() => WALKINS.filter((w) => !saved.includes(w.id)), [WALKINS, saved]);
  // Default to the next stop in the day plan.
  const venue = WALKINS.find((w) => w.id === pickedVenue) ?? planned[0] ?? WALKINS[0];

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTo({ top: log.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const ask = (text: string, topic: Topic | "unknown") => {
    setMessages((m) => [
      ...m,
      { id: nextId.current++, from: "user", text },
      { id: nextId.current++, from: "bot", topic, venueId: venue.id },
    ]);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    ask(text, topicFor(text));
    setDraft("");
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Survival Chat"
        className="card fixed bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5.5rem)] right-4 z-40 flex size-14 items-center justify-center rounded-full text-royal shadow-[0_12px_32px_rgb(15,23,42,0.16)] transition active:scale-95 lg:bottom-6 lg:right-6 print:hidden"
      >
        <Icon name="chat" className="size-6" />
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 print:hidden">
      <div aria-hidden="true" className="absolute inset-0 bg-slate-900/20" onClick={() => setOpen(false)} />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-title"
        className="card absolute inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] flex max-h-[86dvh] flex-col rounded-2xl bg-white! shadow-xl lg:inset-x-auto lg:bottom-6 lg:right-6 lg:max-h-[min(46rem,calc(100dvh-3rem))] lg:w-[26rem]"
      >
        <header className="flex items-center justify-between gap-3 px-4 pb-2 pt-4">
          <div>
            <h2 id="chat-title" className="text-base font-bold">
              Survival Chat
            </h2>
            <p className="text-xs text-slate-600">Prints, budget food and what to carry.</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close Survival Chat"
            className="flex size-11 items-center justify-center rounded-full bg-slate-100 text-slate-600"
          >
            <Icon name="x" />
          </button>
        </header>

        <label className="block px-4 pb-3">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">Near venue</span>
          <select value={venue.id} onChange={(e) => setPickedVenue(e.target.value)} className={`${inputCls} py-2.5`}>
            {planned.length > 0 && (
              <optgroup label="Your day plan">
                {planned.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.company} · {w.area}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label={planned.length > 0 ? "Other walk-ins" : "Walk-ins"}>
              {others.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.company} · {w.area}
                </option>
              ))}
            </optgroup>
          </select>
        </label>

        <div ref={logRef} role="log" aria-live="polite" className="flex-1 overflow-y-auto overscroll-contain px-4">
          <div className="grid gap-3 pb-3">
            <Bubble>Tap a question below and I will find what is closest to your venue.</Bubble>
            {messages.map((m) =>
              m.from === "user" ? (
                <p key={m.id} className="max-w-[85%] justify-self-end rounded-2xl rounded-br-md bg-royal px-3.5 py-2.5 text-sm font-medium text-white">
                  {m.text}
                </p>
              ) : (
                <Answer key={m.id} topic={m.topic} venueId={m.venueId} />
              ),
            )}
          </div>
        </div>

        <div className="border-t border-line px-4 pb-4 pt-3">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-3 [scrollbar-width:none]">
            {PROMPTS.map((p) => (
              <button
                key={p.topic}
                type="button"
                onClick={() => ask(p.label, p.topic)}
                className="min-h-10 shrink-0 rounded-full bg-tint px-3.5 text-sm font-semibold text-royal transition active:scale-[0.97]"
              >
                {p.label}
              </button>
            ))}
          </div>
          <form onSubmit={submit} className="flex gap-2">
            <label className="flex-1">
              <span className="sr-only">Ask about prints, food or documents</span>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask about prints, food or documents"
                className={`${inputCls} py-2.5`}
              />
            </label>
            <button
              type="submit"
              disabled={!draft.trim()}
              aria-label="Send"
              className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-royal text-white disabled:opacity-40"
            >
              <Icon name="navigate" />
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}

function Bubble({ children }: { children: React.ReactNode }) {
  return <p className="max-w-[90%] rounded-2xl rounded-bl-md bg-slate-100 px-3.5 py-2.5 text-sm text-slate-700">{children}</p>;
}

function Answer({ topic, venueId }: { topic: Topic | "unknown"; venueId: string }) {
  const WALKINS = useWalkins();
  // A pasted drive can expire or be cleared after the message was sent.
  const venue = WALKINS.find((w) => w.id === venueId);
  if (!venue) return <Bubble>That drive is no longer in your list.</Bubble>;

  if (topic === "unknown") {
    return <Bubble>I can help with three things: the nearest print shop, budget tiffin or lunch, and your document checklist.</Bubble>;
  }
  if (topic === "checklist") return <Checklist venue={venue} />;

  const results = nearby(topic, venue);
  return (
    <div className="grid gap-2">
      <Bubble>
        {topic === "print" ? "Print shops" : "Budget food"} near {venue.company}, {venue.area}:
      </Bubble>
      {results.map(({ place, km }) => (
        <article key={place.id} className="rounded-2xl border border-line bg-white p-3">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-semibold leading-snug">{place.name}</h3>
            <span className="shrink-0 rounded-full bg-tint px-2.5 py-1 text-xs font-bold text-royal">
              {topic === "print" ? `₹${place.price}/page` : `₹${place.price}`}
            </span>
          </div>
          <p translate="no" className="mt-1 text-sm text-slate-600">{place.detail}</p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-600">
            <Icon name="clock" className="size-3.5" />
            {place.hours}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600">≈ {formatKm(km)} from venue</span>
            <a
              href={mapsPlaceUrl(place)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-royal"
            >
              <Icon name="navigate" className="size-4" />
              Directions
            </a>
          </div>
        </article>
      ))}
      <p className="text-xs text-slate-600">Sample places for demonstration. Call ahead to confirm hours.</p>
    </div>
  );
}

function Checklist({ venue }: { venue: Walkin }) {
  const [packed, setPacked] = useStored<string[]>(KEYS.packed, EMPTY_IDS);
  // Add anything this venue asks for beyond the standard four.
  const extras = venue.documents.filter((d) => !/resume|photo|ID/i.test(d));
  const items = [...MORNING_CHECKLIST, ...extras];
  const done = items.filter((i) => packed.includes(i)).length;

  return (
    <article className="rounded-2xl border border-line bg-white p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold leading-snug">7:30 AM interview checklist</h3>
          <p className="text-xs text-slate-600">Before you leave for {venue.company}</p>
        </div>
        <span className="shrink-0 rounded-full bg-tint px-2.5 py-1 text-xs font-bold text-royal">
          {done}/{items.length}
        </span>
      </div>
      <ul className="mt-2 grid">
        {items.map((item) => {
          const checked = packed.includes(item);
          return (
            <li key={item}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => setPacked((p) => toggle(p, item))}
                  className="size-5 accent-[var(--color-royal)]"
                />
                <span className={`text-sm ${checked ? "text-slate-600 line-through" : ""}`}>{item}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </article>
  );
}
