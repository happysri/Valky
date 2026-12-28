"use client";

import { useCallback, useRef, useSyncExternalStore } from "react";

const EVENT = "valky:store";
export const STORE_EVENT = EVENT;
const cache = new Map<string, { raw: string | null; value: unknown }>();

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

function read<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    // Storage blocked (private mode / policy): fall through to the fallback.
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value = fallback;
  if (raw !== null) {
    try {
      value = JSON.parse(raw) as T;
    } catch {
      value = fallback;
    }
  }
  cache.set(key, { raw, value });
  return value;
}

/**
 * localStorage-backed state that is safe under SSR and stays in sync across
 * components and browser tabs.
 */
export function useStored<T>(key: string, initial: T) {
  const init = useRef(initial).current;
  const value = useSyncExternalStore(
    subscribe,
    () => read(key, init),
    () => init,
  );

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const prev = read(key, init);
      const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      try {
        window.localStorage.setItem(key, JSON.stringify(resolved));
      } catch {
        // Quota or blocked storage: keep the value in memory for this session.
        cache.set(key, { raw: null, value: resolved });
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [key, init],
  );

  return [value, set] as const;
}

const noop = () => () => {};

/** False on the server and during hydration, true afterwards. */
export function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

function subscribeOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function useOnline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

export const KEYS = {
  saved: "valky.saved",
  read: "valky.read",
  packed: "valky.packed",
  morning: "valky.morning",
  resume: "valky.resume",
  crowd: "valky.crowd",
  status: "valky.status",
  areas: "valky.areas",
  consent: "valky.consent",
  history: "valky.history",
  passes: "valky.passes",
  reports: "valky.reports",
  expenses: "valky.expenses",
  feedback: "valky.feedback",
  gate: "valky.gate",
  pivot: "valky.pivot",
  external: "valky.external",
  /** Last fetched list of approved drives, kept so the feed still shows with no network. */
  feed: "valky.feed",
  /** Listings held back after student reports, as last told by the server. */
  held: "valky.held",
  home: "valky.home",
  stream: "valky.stream",
  days: "valky.days",
  reminders: "valky.reminders",
  notices: "valky.notices",
  saver: "valky.saver",
  fx: "valky.fx",
  look: "valky.look",
  onboarded: "valky.onboarded",
  arrival: "valky.arrival",
  offer: "valky.offer",
  fit: "valky.fit",
  rain: "valky.rain",
  journey: "valky.journey",
  mocks: "valky.mocks",
  fix: "valky.fix",
  city: "valky.city",
  ref: "valky.ref",
  template: "valky.template",
  lang: "valky.lang",
  /** The "Why Valky?" card on Home has been dismissed. */
  why: "valky.why",
} as const;

export const EMPTY_IDS: string[] = [];

export function toggle(list: string[], id: string) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export type Consent = { granted: boolean; at: string | null };
const NO_CONSENT: Consent = { granted: false, at: null };

/** DPDP consent to send personal data (the resume) to the AI service. Off until the user turns it on. */
export function useConsent() {
  const [consent, setConsent] = useStored<Consent>(KEYS.consent, NO_CONSENT);
  const set = useCallback(
    (granted: boolean) => setConsent({ granted, at: new Date().toISOString() }),
    [setConsent],
  );
  return [consent, set] as const;
}

/** "Delete My Data": removes everything Valky has stored on this device. */
export function clearAllData() {
  for (const key of Object.values(KEYS)) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Storage blocked: nothing was persisted in the first place.
    }
  }
  cache.clear();
  window.dispatchEvent(new Event(EVENT));
}

/** Non-hook access for code that syncs the store with the server. */
export function readStored<T>(key: string, fallback: T): T {
  return read(key, fallback);
}

export function writeStored(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    cache.set(key, { raw: null, value });
  }
  window.dispatchEvent(new Event(EVENT));
}
