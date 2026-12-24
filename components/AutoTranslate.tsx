"use client";

import { useEffect } from "react";
import { translate, useLang } from "@/lib/i18n";

/** Attributes that carry words a person reads or hears. */
const ATTRS = ["placeholder", "aria-label", "title", "alt", "label"] as const;
/** Never touched: code, what the user typed, and anything marked translate="no" (the resume sheet, admin pages, listing data). */
const SKIP = 'script, style, textarea, code, [translate="no"], [contenteditable="true"]';

type Rec = { en: string; te: string };

/**
 * Puts the whole interface into Telugu when the EN | తెలుగు toggle is on.
 *
 * Every label in the app is written once, in English. This reads the page as it is drawn,
 * looks each label up in the Telugu dictionary (lib/te.ts) and swaps it in, and keeps doing
 * so as screens change. Switching back restores the English exactly. Listings, names,
 * numbers and anything the user typed have no dictionary entry, so they are left alone.
 *
 * It only ever changes the text of nodes React already made (never adds or removes one),
 * so React's own updates keep working.
 */
export function AutoTranslate() {
  const [lang] = useLang();

  useEffect(() => {
    if (lang !== "te") return;
    const texts = new WeakMap<Text, Rec>();
    const attrs = new WeakMap<Element, Partial<Record<string, Rec>>>();

    /** The English a text node stands for: our record while our Telugu is still in place, else what is there now. */
    const english = (n: Text) => {
      const rec = texts.get(n);
      return rec && n.nodeValue === rec.te ? rec.en : (n.nodeValue ?? "");
    };
    const put = (n: Text, en: string, te: string) => {
      texts.set(n, { en, te });
      if (n.nodeValue !== te) n.nodeValue = te;
    };

    const doText = (n: Text) => {
      const parent = n.parentElement;
      if (!parent || parent.closest(SKIP)) return;
      const kids = parent.childNodes;
      // "You're {n}% ready" is drawn as several pieces. When an element holds nothing but text,
      // the pieces are read as one sentence, so the Telugu can put the words in its own order.
      if (kids.length > 1 && Array.prototype.every.call(kids, (k: Node) => k.nodeType === Node.TEXT_NODE)) {
        const parts = Array.prototype.map.call(kids, (k: Text) => english(k)) as string[];
        const whole = translate(parts.join(""));
        if (whole !== null) {
          (kids as NodeListOf<Text>).forEach((k, i) => put(k, parts[i], i === 0 ? whole : ""));
          return;
        }
        // No sentence-level entry: fall through and translate piece by piece.
        (kids as NodeListOf<Text>).forEach((k, i) => {
          const te = translate(parts[i]);
          if (te !== null) put(k, parts[i], te);
          else if (k.nodeValue !== parts[i]) k.nodeValue = parts[i];
        });
        return;
      }
      const en = english(n);
      const te = translate(en);
      if (te !== null) put(n, en, te);
    };

    const doAttrs = (el: Element) => {
      if (el.closest(SKIP)) return;
      for (const name of ATTRS) {
        const now = el.getAttribute(name);
        if (now === null) continue;
        const map = attrs.get(el) ?? {};
        const rec = map[name];
        const en = rec && now === rec.te ? rec.en : now;
        const te = translate(en);
        if (te === null) continue;
        map[name] = { en, te };
        attrs.set(el, map);
        if (now !== te) el.setAttribute(name, te);
      }
    };

    const walk = (root: Node) => {
      if (root.nodeType === Node.TEXT_NODE) return doText(root as Text);
      if (root.nodeType !== Node.ELEMENT_NODE) return;
      const el = root as Element;
      if (el.closest(SKIP)) return;
      doAttrs(el);
      el.querySelectorAll("[placeholder], [aria-label], [title], [alt], optgroup[label]").forEach(doAttrs);
      const it = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const found: Text[] = [];
      for (let n = it.nextNode(); n; n = it.nextNode()) found.push(n as Text);
      found.forEach(doText);
    };

    const observer = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "characterData") {
          const n = m.target as Text;
          // Our own write coming back round.
          if (texts.get(n)?.te === n.nodeValue) continue;
          doText(n);
        } else if (m.type === "attributes") {
          doAttrs(m.target as Element);
        } else {
          m.addedNodes.forEach(walk);
          // A sentence that lost or gained a piece is read again as a whole.
          if (m.target.nodeType === Node.ELEMENT_NODE && m.target.firstChild?.nodeType === Node.TEXT_NODE) doText(m.target.firstChild as Text);
        }
      }
    });
    walk(document.body);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });

    return () => {
      observer.disconnect();
      // Back to English: undo only what is still ours.
      const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = it.nextNode(); n; n = it.nextNode()) {
        const rec = texts.get(n as Text);
        if (rec && n.nodeValue === rec.te) n.nodeValue = rec.en;
      }
      document.body.querySelectorAll("[placeholder], [aria-label], [title], [alt]").forEach((el) => {
        const map = attrs.get(el);
        if (!map) return;
        for (const [name, rec] of Object.entries(map)) if (rec && el.getAttribute(name) === rec.te) el.setAttribute(name, rec.en);
      });
    };
  }, [lang]);

  return null;
}
