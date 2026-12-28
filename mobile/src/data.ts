import { useEffect, useMemo } from "react";
import { areaPoint } from "@core/areas";
import { transitName } from "@core/city";
import { WALKINS } from "@core/data";
import { driveKey, toWalkin } from "@core/external";
import { feedToWalkin, type FeedDrive } from "@core/feed";
import { resolveDay } from "@core/multiday";
import { buildDayPlan, suggestDrives, type DayPlan } from "@core/scheduler";
import { streamOf } from "@core/streams";
import type { Walkin } from "@core/types";
import { api } from "./api";
import { useStore } from "./store";

/**
 * The built-in listings are fictional samples for demos and tests. A live build sets
 * EXPO_PUBLIC_SAMPLE_LISTINGS=off so students only ever see drives the admin approved.
 */
const SAMPLES: Walkin[] = process.env.EXPO_PUBLIC_SAMPLE_LISTINGS === "off" ? [] : WALKINS;

/** Refreshes the approved live feed when the app opens; the last copy is kept for offline use. */
export function useFeedSync() {
  const { ready, set } = useStore();
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    void api<{ drives: FeedDrive[]; held?: string[] }>("/api/walkins").then((r) => {
      if (alive && r.ok && Array.isArray(r.data.drives)) set({ feed: r.data.drives, held: Array.isArray(r.data.held) ? r.data.held : [] });
    });
    return () => {
      alive = false;
    };
  }, [ready, set]);
}

/** The student's own pasted drives, then approved live drives, then the sample listings. Same rules as the web app. */
export function useWalkins(): Walkin[] {
  const { state } = useStore();
  return useMemo(() => {
    const today = new Date();
    const approved = new Map(state.feed.map((d) => [driveKey(d), d]));
    const mine = state.external
      .map((e) => {
        const w = toWalkin(e, today);
        const live = approved.get(driveKey(e));
        if (!w || !live) return w;
        approved.delete(driveKey(e));
        return { ...w, verified: true, source: live.source, verifiedAt: live.verifiedAt, ...(live.verifyMethod ? { verifyMethod: live.verifyMethod } : {}), ...(live.gateCutoff ? { gateCutoff: live.gateCutoff } : {}), communityAdded: live.community };
      })
      .filter((w): w is Walkin => w !== null);
    const live = [...approved.values()].map((d) => feedToWalkin(d, today)).filter((w): w is Walkin => w !== null);
    // A listing held back after reports disappears, unless the student already saved it: then it stays, marked.
    const listed = [...live, ...SAMPLES].filter((w) => !state.held.includes(w.id) || state.saved.includes(w.id)).map((w) => (state.held.includes(w.id) ? { ...w, underReview: true } : w));
    return [...mine, ...listed]
      .filter((w) => w.city === "Hyderabad")
      .map((w) => resolveDay(w))
      .filter((w): w is Walkin => w !== null);
  }, [state.external, state.feed, state.held, state.saved]);
}

export type Day = { plan: DayPlan | null; mode: "saved" | "suggested" | "none"; origin: ReturnType<typeof areaPoint>; drives: Walkin[] };

/** The day plan: built from My Day, or, when nothing is saved yet, from the drives Valky would pick. */
export function useDay(): Day {
  const { state } = useStore();
  const walkins = useWalkins();
  return useMemo(() => {
    const origin = state.home ? areaPoint(state.home) : null;
    const opts = { originLabel: state.home || "your area", transit: transitName(), rain: state.rain };
    const mine = walkins.filter((w) => state.saved.includes(w.id));
    if (mine.length) {
      const first = Math.min(...mine.map((w) => w.dayOffset));
      const todays = mine.filter((w) => w.dayOffset === first);
      return { plan: buildDayPlan(todays, origin, opts), mode: "saved" as const, origin, drives: todays };
    }
    const picks = suggestDrives({ walkins, saved: [], origin, stream: streamOf(state.stream), history: {}, now: new Date() });
    if (!picks.length) return { plan: null, mode: "none" as const, origin, drives: [] };
    const drives = picks.map((p) => p.walkin);
    return { plan: buildDayPlan(drives, origin, opts), mode: "suggested" as const, origin, drives };
  }, [state.home, state.rain, state.saved, state.stream, walkins]);
}
