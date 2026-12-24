"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

/* The Web Speech API is not in TypeScript's DOM types. Only what is used here. */
type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
type SpeechEvent = { resultIndex: number; results: { length: number; [i: number]: SpeechResult } };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionCtor = new () => Recognition;

const ctor = (): RecognitionCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/**
 * Voice to text with the browser's own speech recognition (Chrome and most Android
 * browsers have it; some others do not). The browser, not Valky, turns the audio into
 * text, and Valky keeps only the text, on this device.
 */
export function useDictation() {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [finalText, setFinalText] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const want = useRef(false);
  const heardAt = useRef<number | null>(null);
  const longestGap = useRef(0);
  const startedAt = useRef<number | null>(null);

  useEffect(() => setSupported(ctor() !== null), []);

  const stop = useCallback(() => {
    want.current = false;
    try {
      rec.current?.stop();
    } catch {
      // Already stopped.
    }
    setListening(false);
    setInterim("");
  }, []);

  const start = useCallback(() => {
    const C = ctor();
    if (!C) return false;
    setError(null);
    setFinalText("");
    setInterim("");
    heardAt.current = null;
    longestGap.current = 0;
    startedAt.current = Date.now();
    want.current = true;
    const r = new C();
    r.lang = "en-IN";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      const now = Date.now();
      if (heardAt.current !== null) longestGap.current = Math.max(longestGap.current, now - heardAt.current);
      heardAt.current = now;
      let live = "";
      let done = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) done += `${e.results[i][0].transcript.trim()} `;
        else live += e.results[i][0].transcript;
      }
      if (done) setFinalText((t) => t + done);
      setInterim(live);
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      want.current = false;
      setListening(false);
      setError(e.error === "not-allowed" || e.error === "service-not-allowed" ? "Microphone access is blocked. Allow it for Valky in your browser's site settings." : "Could not hear you. Check the microphone and try again.");
    };
    // Browsers end a session after a silence; keep going until the user stops.
    r.onend = () => {
      if (!want.current) return setListening(false);
      try {
        r.start();
      } catch {
        setListening(false);
      }
    };
    rec.current = r;
    try {
      r.start();
      setListening(true);
      return true;
    } catch {
      setError("Could not start the microphone.");
      return false;
    }
  }, []);

  useEffect(
    () => () => {
      want.current = false;
      try {
        rec.current?.abort();
      } catch {
        // Nothing running.
      }
    },
    [],
  );

  return {
    supported,
    listening,
    text: `${finalText}${interim}`.trim(),
    error,
    start,
    stop,
    /** Longest silence between words in the session so far, in ms; null before two results. */
    longestPauseMs: () => (heardAt.current === null ? null : Math.max(longestGap.current, 0)),
    /** Seconds from start to the last word heard. */
    spokenSeconds: () => (startedAt.current === null || heardAt.current === null ? 0 : (heardAt.current - startedAt.current) / 1000),
  };
}

/** A mic button that dictates into a text box. Renders nothing where the browser cannot do it. */
export function MicButton({ value, onText, disabled }: { value: string; onText: (text: string) => void; disabled?: boolean }) {
  const d = useDictation();
  const push = useRef(onText);
  push.current = onText;
  const base = useRef("");

  useEffect(() => {
    if (d.listening && d.text) push.current(`${base.current}${base.current && !base.current.endsWith(" ") ? " " : ""}${d.text}`);
  }, [d.listening, d.text]);

  if (!d.supported) return null;
  return (
    <span className="inline-flex flex-col items-start">
      <button
        type="button"
        disabled={disabled}
        data-testid="mic"
        aria-pressed={d.listening}
        onClick={() => {
          if (d.listening) return d.stop();
          base.current = value;
          d.start();
        }}
        className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold ${d.listening ? "bg-red-600 text-white" : "bg-tint text-royal"}`}
      >
        <Icon name="mic" className="size-4" />
        {d.listening ? "Listening… tap to stop" : "Speak your answer"}
      </button>
      {d.error && (
        <span role="alert" className="mt-1 text-xs text-red-700">
          {d.error}
        </span>
      )}
    </span>
  );
}
