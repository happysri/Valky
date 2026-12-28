"use client";

import { useEffect, useMemo } from "react";
import { DEFAULT_CITY, cityInfo, isCityKey, type CityKey } from "./city";
import { WALKINS } from "./data";
import { NO_EXTERNALS, driveKey, toWalkin, type ExternalDrive } from "./external";
import { NO_FEED, feedToWalkin, type FeedDrive } from "./feed";
import { KEYS, useStored } from "./hooks";
import { resolveDay } from "./multiday";
import type { Walkin } from "./types";

/** The day of each multi-day drive this user plans to attend: walk-in id -> day number. */
export type DayPicks = Record<string, number>;
export const NO_PICKS: DayPicks = {};

/**
 * The built-in listings are fictional samples for demos and tests. A live deployment sets
 * NEXT_PUBLIC_SAMPLE_LISTINGS=off so students only ever see drives the admin approved.
 */
const SAMPLES: Walkin[] = process.env.NEXT_PUBLIC_SAMPLE_LISTINGS === "off" ? [] : WALKINS;

const NO_HELD: string[] = [];
const FEED_REFRESH_MS = 5 * 60 * 1000;

/**
 * Keeps the approved drives on this phone up to date. Mounted once, in the app shell.
 * The last good answer stays in storage, so the feed still shows with no network.
 */
export function FeedSync() {
  const [, setFeed] = useStored<FeedDrive[]>(KEYS.feed, NO_FEED);
  const [, setHeld] = useStored<string[]>(KEYS.held, NO_HELD);
  useEffect(() => {
    let off = false;
    const load = async () => {
      // Battery saver stops background network use.
      if (off || document.visibilityState === "hidden" || document.documentElement.classList.contains("saver")) return;
      try {
        const res = await fetch("/api/walkins", { cache: "no-store" });
        if (res.status === 503) off = true;
        else if (res.ok) {
          const data = (await res.json()) as { drives?: FeedDrive[]; held?: string[] };
          if (Array.isArray(data.drives)) setFeed(data.drives);
          if (Array.isArray(data.held)) setHeld(data.held);
        }
      } catch {
        // Offline: keep the stored list.
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), FEED_REFRESH_MS);
    const wake = () => void load();
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      off = true;
      window.clearInterval(timer);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [setFeed, setHeld]);
  return null;
}

/**
 * Valky's listings plus the drives this user pasted in themselves (newest first, expired
 * ones dropped). Multi-day drives come back pointed at the day the user picked, or at
 * the next day still open. Only the chosen city's drives, unless "all" is asked for
 * (reminders and the applications tracker follow a drive whatever city is on screen).
 */
export function useWalkins(scope: "city" | "all" = "city"): Walkin[] {
  const [externals] = useStored<ExternalDrive[]>(KEYS.external, NO_EXTERNALS);
  const [picks] = useStored<DayPicks>(KEYS.days, NO_PICKS);
  const [feed] = useStored<FeedDrive[]>(KEYS.feed, NO_FEED);
  const [held] = useStored<string[]>(KEYS.held, NO_HELD);
  const [saved] = useStored<string[]>(KEYS.saved, NO_HELD);
  const [city] = useCity();
  return useMemo(() => {
    const today = new Date();
    const names = cityInfo(city).names;
    const approved = new Map(feed.map((d) => [driveKey(d), d]));
    // A drive this user pasted that the admin has since approved keeps its place (and its id, so
    // a saved plan still points at it) and takes on the verified stamp and gate cutoff.
    const mine = externals
      .map((e) => {
        const w = toWalkin(e, today);
        const live = approved.get(driveKey(e));
        if (!w || !live) return w;
        approved.delete(driveKey(e));
        return { ...w, verified: true, source: live.source, verifiedAt: live.verifiedAt, ...(live.verifyMethod ? { verifyMethod: live.verifyMethod } : {}), ...(live.gateCutoff ? { gateCutoff: live.gateCutoff } : {}), communityAdded: live.community };
      })
      .filter((w): w is Walkin => w !== null);
    const live = [...approved.values()].map((d) => feedToWalkin(d, today)).filter((w): w is Walkin => w !== null);
    // A listing held back after reports disappears, unless this user already saved it: then it stays, marked.
    const listed = [...live, ...SAMPLES].filter((w) => !held.includes(w.id) || saved.includes(w.id)).map((w) => (held.includes(w.id) ? { ...w, underReview: true } : w));
    return [...mine, ...listed]
      .filter((w) => scope === "all" || names.includes(w.city))
      .map((w) => resolveDay(w, picks[w.id]))
      .filter((w): w is Walkin => w !== null);
  }, [externals, feed, held, saved, picks, city, scope]);
}

/** The chosen city hub. Hyderabad until the saved choice has been read in the browser. */
export function useCity() {
  const [stored, setStored] = useStored<string>(KEYS.city, DEFAULT_CITY);
  const key: CityKey = isCityKey(stored) ? stored : DEFAULT_CITY;
  return [key, setStored as (key: CityKey) => void] as const;
}
