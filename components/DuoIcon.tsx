import type { ReactNode } from "react";

/**
 * Valky's own two-tone icons for the Home grid: a soft filled shape behind a crisp
 * outline, both in the tile's colour. Drawn on a 24-unit grid.
 */
const soft = { fill: "currentColor", fillOpacity: 0.16, stroke: "none" } as const;

const ICONS = {
  find: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" {...soft} />
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5M8 10.5l1.8 1.8L13.2 9" />
    </>
  ),
  route: (
    <>
      <path d="M6 3.5a3 3 0 0 1 3 3c0 2.2-3 5-3 5s-3-2.8-3-5a3 3 0 0 1 3-3Z" {...soft} />
      <path d="M6 3.5a3 3 0 0 1 3 3c0 2.2-3 5-3 5s-3-2.8-3-5a3 3 0 0 1 3-3Z" />
      <circle cx="18" cy="17.5" r="3" {...soft} />
      <circle cx="18" cy="17.5" r="3" />
      <path d="M6 14.5v1a3 3 0 0 0 3 3h6M10 6.5h5a3 3 0 0 1 3 3v2" strokeDasharray="0.1 3.2" />
    </>
  ),
  food: (
    <>
      <path d="M4 13h16a8 8 0 0 1-16 0Z" {...soft} />
      <path d="M4 13h16a8 8 0 0 1-16 0ZM9 3.5c-1 1.2 1 2.3 0 3.5m4-3.5c-1 1.2 1 2.3 0 3.5M3 13h18" />
    </>
  ),
  resume: (
    <>
      <path d="M6 3h8l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" {...soft} />
      <path d="M6 3h8l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM14 3v4h4M8.5 12h7M8.5 15.5h4.5" />
    </>
  ),
  coach: (
    <>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 4v-4h-1A1.5 1.5 0 0 1 4 14.5Z" {...soft} />
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 4v-4h-1A1.5 1.5 0 0 1 4 14.5ZM9 8.5v3m3-4.5v6m3-4.5v3" />
    </>
  ),
  pass: (
    <>
      <path d="M3 8a1.5 1.5 0 0 1 1.5-1.5h15A1.5 1.5 0 0 1 21 8v2a2 2 0 0 0 0 4v2a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16v-2a2 2 0 0 0 0-4Z" {...soft} />
      <path d="M3 8a1.5 1.5 0 0 1 1.5-1.5h15A1.5 1.5 0 0 1 21 8v2a2 2 0 0 0 0 4v2a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16v-2a2 2 0 0 0 0-4ZM9.5 10.2l1.7 1.8 3.3-3.4" />
    </>
  ),
  paste: (
    <>
      <rect x="5" y="4.5" width="14" height="16.5" rx="1.5" {...soft} />
      <rect x="5" y="4.5" width="14" height="16.5" rx="1.5" />
      <path d="M9 3h6v3.5H9zM12 10.5v6m-3-3h6" />
    </>
  ),
  refer: (
    <>
      <circle cx="8.5" cy="8" r="3.5" {...soft} />
      <circle cx="8.5" cy="8" r="3.5" />
      <path d="M2.5 20a6 6 0 0 1 12 0" />
      <path d="M18 8v6m-3-3h6" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type DuoIconName = keyof typeof ICONS;

export function DuoIcon({ name, className = "size-6" }: { name: DuoIconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}
