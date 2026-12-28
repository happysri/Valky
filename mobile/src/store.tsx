import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ExternalDrive } from "@core/external";
import type { FeedDrive } from "@core/feed";
import { EMPTY_RESUME } from "@core/review";
import type { GatePass, Resume } from "@core/types";
import type { Application } from "./tracker";

/** Everything the app remembers, kept on the phone. */
export type Stored = {
  onboarded: boolean;
  name: string;
  /** Verified mobile number, as +91XXXXXXXXXX, once signed in by code. */
  phone: string;
  /** PG / hostel area the student travels from. */
  home: string;
  stream: string;
  /** Walk-in ids in My Day. */
  saved: string[];
  /** Drives the student pasted in. */
  external: ExternalDrive[];
  /** Approved drives from the server, kept for offline use. */
  feed: FeedDrive[];
  /** Listings held back after student reports, as last told by the server. */
  held: string[];
  /** Drives this student reported, with the reason chosen. */
  reported: Record<string, string>;
  /** Ring 15 minutes before the leave-by time. */
  alerts: boolean;
  /** Drives the student marked as attended, with the result. */
  applied: Application[];
  resume: Resume;
  passes: GatePass[];
  /** Ticked items, by drive card id. */
  ticks: Record<string, string[]>;
  rain: boolean;
  lang: "en" | "te";
  consent: { granted: boolean; at: string | null };
  user: { email: string; name: string | null; credits: number; admin: boolean } | null;
};

export const DEFAULTS: Stored = {
  onboarded: false,
  name: "",
  phone: "",
  home: "",
  stream: "",
  saved: [],
  external: [],
  feed: [],
  held: [],
  reported: {},
  alerts: true,
  applied: [],
  resume: EMPTY_RESUME,
  passes: [],
  ticks: {},
  rain: false,
  lang: "en",
  consent: { granted: false, at: null },
  user: null,
};

const KEY = "valky.mobile.v1";

type Ctx = { state: Stored; ready: boolean; set: (patch: Partial<Stored> | ((s: Stored) => Partial<Stored>)) => void; reset: () => Promise<void> };
const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Stored>(DEFAULTS);
  const [ready, setReady] = useState(false);
  const latest = useRef(state);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const saved = JSON.parse(raw) as Partial<Stored>;
        latest.current = { ...DEFAULTS, ...saved };
        setState(latest.current);
      })
      .catch(() => {})
      .finally(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, []);

  const set = useCallback<Ctx["set"]>((patch) => {
    const next = { ...latest.current, ...(typeof patch === "function" ? patch(latest.current) : patch) };
    latest.current = next;
    setState(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const reset = useCallback(async () => {
    // Back to a clean first launch: the welcome screen opens again.
    latest.current = { ...DEFAULTS };
    setState(latest.current);
    await AsyncStorage.removeItem(KEY).catch(() => {});
  }, []);

  const value = useMemo(() => ({ state, ready, set, reset }), [state, ready, set, reset]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore needs <StoreProvider>");
  return ctx;
}

/** The chosen language. English outside the provider, so shared components never fail. */
export function useLang(): Stored["lang"] {
  return useContext(StoreContext)?.state.lang ?? "en";
}
