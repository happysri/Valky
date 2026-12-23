import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/700.css";
import "@fontsource/inter/800.css";
import { continueRender, delayRender } from "remotion";

let started = false;

/**
 * The fonts are bundled with the studio (no network at render time). Rendering waits until
 * the faces a frame can need are ready, including the subset that holds the rupee sign.
 */
export function ensureFonts() {
  if (started || typeof document === "undefined") return;
  started = true;
  const handle = delayRender("Loading bundled fonts");
  const sample = "Valky ₹180 • Walk – Verify";
  const faces = ['600 40px "Plus Jakarta Sans"', '700 40px "Plus Jakarta Sans"', '800 40px "Plus Jakarta Sans"', '500 40px "Inter"', '700 40px "Inter"', '800 40px "Inter"'];
  Promise.all(faces.map((f) => document.fonts.load(f, sample)))
    .then(() => document.fonts.ready)
    .catch(() => undefined)
    .finally(() => continueRender(handle));
}
