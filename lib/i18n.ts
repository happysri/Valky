"use client";

import { useEffect } from "react";
import { KEYS, useStored } from "./hooks";
import { TE, TE_PATTERNS } from "./te";

export type Lang = "en" | "te";

/** One of these shows on Home each day. */
export const SURVIVAL_TIPS = [
  "Never pay to attend. Genuine walk-ins do not charge registration, training or deposit fees.",
  "Carry 2 resume copies, a photo ID copy and 2 photos.",
  "In rain, leave 25 minutes early and take the Metro first.",
  "Never hand over original certificates or pay a processing fee, even after selection.",
  "Put your phone on silent before you enter.",
  "Save the Drive Card before you leave: it opens with no network.",
];

export function useLang() {
  const [stored, setLang] = useStored<string>(KEYS.lang, "en");
  const lang: Lang = stored === "te" ? "te" : "en";
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return [lang, setLang as (l: Lang) => void] as const;
}

const squash = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, " ");

/**
 * The Telugu for a piece of interface text, or null when there is none (a name, a number,
 * listing data, something already in Telugu). Outer spaces are kept as they were.
 * English text is the key; curly and straight quotes count as the same.
 */
export function translate(text: string): string | null {
  // Leading and trailing spaces and dot separators ("· Over") are kept as they are.
  const m = /^([\s·•]*)([\s\S]*?)([\s·•]*)$/.exec(text)!;
  const core = squash(m[2]);
  if (core.length < 2 || !/[A-Za-z]/.test(core)) return null;
  const hit = lookup(core);
  if (hit !== undefined) return m[1] + hit + m[3];
  // "Stop 1 · Today · Drive card": a row of pieces. Each piece is translated on its own;
  // pieces with no entry (a company, a time) are kept.
  for (const sep of [" · ", " • ", " | "]) {
    if (!core.includes(sep)) continue;
    const parts = core.split(sep);
    const done = parts.map((p) => lookup(p.trim()));
    if (done.some((d) => d !== undefined)) return m[1] + parts.map((p, i) => done[i] ?? p).join(sep) + m[3];
  }
  return null;
}

/** A captured piece is translated the same way as a whole label; a name or a number comes back as it is. */
function piece(part: string): string {
  const core = squash(part.trim());
  return TE[core] ?? lookup(core) ?? part;
}

function lookup(core: string): string | undefined {
  if (core.length < 2 || !/[A-Za-z]/.test(core)) return undefined;
  let hit: string | undefined = TE[core];
  if (hit === undefined && core.includes(", ")) {
    // A plain list of labels, every one of them known.
    const items = core.split(", ").map((p) => TE[p.trim()]);
    if (items.every((i) => i !== undefined)) return items.join(", ");
  }
  if (hit === undefined) {
    for (const [re, to] of TE_PATTERNS) {
      const found = re.exec(core);
      if (!found) continue;
      // A captured piece that is itself a label ("Metro", "Today") is translated too.
      hit = to.replace(/\$(\d)/g, (_, d: string) => piece(found[Number(d)] ?? ""));
      break;
    }
  }
  return hit;
}

/**
 * t("Home") marks a label in a screen. The Telugu itself is put in by <AutoTranslate />, which
 * reads whole sentences off the page; translating here as well would hand it half-Telugu text.
 */
export function useT() {
  return sameText;
}
const sameText = (text: string) => text;
