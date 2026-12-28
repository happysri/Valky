"use client";

import { useEffect } from "react";
import { KEYS, useStored } from "./hooks";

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

export { translate } from "./translate";

/**
 * t("Home") marks a label in a screen. The Telugu itself is put in by <AutoTranslate />, which
 * reads whole sentences off the page; translating here as well would hand it half-Telugu text.
 */
export function useT() {
  return sameText;
}
const sameText = (text: string) => text;
