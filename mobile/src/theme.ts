/** One palette, the same as the web app: 60% mist/white, 30% ink and royal, 10% orange action. */
export const C = {
  mist: "#f5f7fb",
  white: "#ffffff",
  line: "#e3e8f1",
  ink: "#0f172a",
  body: "#475569",
  mute: "#64748b",
  royal: "#3b5bdb",
  royalDark: "#2f49b5",
  tint: "#edf2ff",
  action: "#ea580c",
  actionSoft: "#fff1e6",
  verified: "#059669",
  verifiedInk: "#047857",
  verifiedSoft: "#e7f8f0",
  amber: "#f59e0b",
  amberSoft: "#fff7df",
  amberInk: "#92400e",
  red: "#dc2626",
  redSoft: "#fef2f2",
  teal: "#0d9488",
  skin: "#c98a5b",
  hair: "#2b2118",
} as const;

export const R = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 } as const;

export const shadow = {
  shadowColor: "#0f172a",
  shadowOpacity: 0.07,
  shadowRadius: 10,
  shadowOffset: { width: 0, height: 3 },
  elevation: 2,
} as const;
