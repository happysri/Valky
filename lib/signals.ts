"use client";

import { useEffect, useSyncExternalStore } from "react";

/** A tiny shared value: any component can set it, any component can read it. */
function signal<T>(initial: T) {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set: (next: T) => {
      if (Object.is(next, value)) return;
      value = next;
      subs.forEach((f) => f());
    },
    use: () =>
      useSyncExternalStore(
        (f) => {
          subs.add(f);
          return () => subs.delete(f);
        },
        () => value,
        () => initial,
      ),
  };
}

/** Which help sheet is open, if any: the 4-step guide or the "Why Valky?" card. */
export const helpSheet = signal<null | "guide" | "why">(null);

/** A screen's own line under its title in the top bar ("3 Stops • Ameerpet to Madhapur"). */
export const headerNote = signal<string | null>(null);

/** Put a line under this screen's title in the top bar for as long as the screen is shown. */
export function useHeaderNote(text: string | null) {
  useEffect(() => {
    headerNote.set(text);
    return () => headerNote.set(null);
  }, [text]);
}

/** Buttons a screen adds to the right of the top bar (My Day: calendar and share). */
export const headerActions = signal<import("react").ReactNode>(null);
