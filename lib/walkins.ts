"use client";

import { useMemo } from "react";
import { DEFAULT_CITY, cityInfo, isCityKey, type CityKey } from "./city";
import { WALKINS } from "./data";
import { NO_EXTERNALS, toWalkin, type ExternalDrive } from "./external";
import { KEYS, useStored } from "./hooks";
import { resolveDay } from "./multiday";
import type { Walkin } from "./types";

/** The day of each multi-day drive this user plans to attend: walk-in id -> day number. */
export type DayPicks = Record<string, number>;
export const NO_PICKS: DayPicks = {};

/**
 * Valky's listings plus the drives this user pasted in themselves (newest first, expired
 * ones dropped). Multi-day drives come back pointed at the day the user picked, or at
 * the next day still open. Only the chosen city's drives, unless "all" is asked for
 * (reminders and the applications tracker follow a drive whatever city is on screen).
 */
export function useWalkins(scope: "city" | "all" = "city"): Walkin[] {
  const [externals] = useStored<ExternalDrive[]>(KEYS.external, NO_EXTERNALS);
  const [picks] = useStored<DayPicks>(KEYS.days, NO_PICKS);
  const [city] = useCity();
  return useMemo(() => {
    const today = new Date();
    const names = cityInfo(city).names;
    const mine = externals.map((e) => toWalkin(e, today)).filter((w): w is Walkin => w !== null);
    return [...mine, ...WALKINS]
      .filter((w) => scope === "all" || names.includes(w.city))
      .map((w) => resolveDay(w, picks[w.id]))
      .filter((w): w is Walkin => w !== null);
  }, [externals, picks, city, scope]);
}

/** The chosen city hub. Hyderabad until the saved choice has been read in the browser. */
export function useCity() {
  const [stored, setStored] = useStored<string>(KEYS.city, DEFAULT_CITY);
  const key: CityKey = isCityKey(stored) ? stored : DEFAULT_CITY;
  return [key, setStored as (key: CityKey) => void] as const;
}
