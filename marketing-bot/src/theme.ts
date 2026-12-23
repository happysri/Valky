/** Valky's "Calm Mobility" palette, the same tokens the app uses. */
export const C = {
  canvas: "#F9FAFB",
  card: "#FFFFFF",
  line: "#E5E7EB",
  ink: "#0F172A",
  body: "#334155",
  muted: "#64748B",
  faint: "#94A3B8",
  royal: "#1E40AF",
  royalSoft: "#DBEAFE",
  transit: "#0284C7",
  transitSoft: "#E0F2FE",
  emerald: "#059669",
  emeraldSoft: "#D1FAE5",
  amber: "#D97706",
  amberSoft: "#FEF3C7",
  red: "#DC2626",
  redSoft: "#FEE2E2",
  sun: "#FDE047",
} as const;

export const FONT_HEAD = '"Plus Jakarta Sans", "Inter", "Segoe UI", "Noto Sans", "DejaVu Sans", Arial, sans-serif';
export const FONT_BODY = '"Inter", "Segoe UI", "Noto Sans", "DejaVu Sans", Arial, sans-serif';

export const WIDTH = 1080;
export const HEIGHT = 1920;
export const FPS = 30;

/** Where characters stand, and how tall they are drawn, on the 1080x1920 stage. */
export const GROUND_Y = 1340;
export const CHARACTER_SCALE = 0.9;

/* ---------- Small colour helpers ---------- */

const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
const parse = (hex: string) => {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
};
/** amount > 0 lightens towards white, < 0 darkens towards black; 0.2 is a clear step. */
export function shade(hex: string, amount: number) {
  const [r, g, b] = parse(hex);
  const to = amount >= 0 ? 255 : 0;
  const t = Math.abs(amount);
  return `#${[r, g, b].map((c) => clamp(c + (to - c) * t).toString(16).padStart(2, "0")).join("")}`;
}
/** Dark text on light colours, white on dark ones. */
export function inkOn(hex: string) {
  const [r, g, b] = parse(hex);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? C.ink : "#FFFFFF";
}

/** Deterministic 0..1 noise from an integer, for placing windows, rain and crowds without Math.random. */
export function rand(seed: number) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}
