"use client";

import { useEffect, useRef, useState } from "react";
import { JAM_TOPICS } from "@/lib/survival";
import { reviewSpeech, wordCount, type SpeechReview } from "@/lib/coach";
import { Modal } from "./Auth";
import { useDictation } from "./Dictation";
import { Icon } from "./icons";
import { btnGhost, btnPrimary, inputCls } from "./ui";

const SECONDS = 60;
const pick = <T,>(items: T[], not?: T) => {
  const pool = items.length > 1 ? items.filter((x) => x !== not) : items;
  return pool[Math.floor(Math.random() * pool.length)];
};

/** Counts down from 60 once started. Returns seconds left and controls. */
function useCountdown(onDone: () => void) {
  const [left, setLeft] = useState(SECONDS);
  const [running, setRunning] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!running) return;
    const endsAt = Date.now() + left * 1000;
    const id = setInterval(() => {
      // Measured against the clock, so a throttled background tab cannot stretch the minute.
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) {
        setRunning(false);
        done.current();
      }
    }, 200);
    return () => clearInterval(id);
    // `left` is read once when the countdown starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  return {
    left,
    running,
    start: () => setRunning(true),
    stop: () => setRunning(false),
    reset: () => {
      setRunning(false);
      setLeft(SECONDS);
    },
  };
}

function Dial({ left }: { left: number }) {
  return (
    <div className="relative mx-auto size-28" role="timer" aria-label={`${left} seconds left`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r="44" fill="none" strokeWidth="8" className="stroke-slate-200" />
        <circle
          cx="50"
          cy="50"
          r="44"
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={2 * Math.PI * 44}
          strokeDashoffset={2 * Math.PI * 44 * (1 - left / SECONDS)}
          className={`transition-[stroke-dashoffset] duration-200 ${left <= 10 ? "stroke-amber-500" : "stroke-royal"}`}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-3xl font-bold tabular-nums">{left}</span>
    </div>
  );
}

export function QueuePractice({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="JAM Practice · 60 sec" onClose={onClose}>
      <Jam />
    </Modal>
  );
}

/* ---------- JAM (Just A Minute) ---------- */

const SELF_CHECKS = [
  ["Spoke for the full minute", "Keep going to the end: when stuck, add an example from your own life."],
  ["No pause longer than 3 seconds", "Fill a pause with “for example…” and a small story instead of stopping."],
  ["Opened and closed with a clear line", "Start with one line on what the topic is and end with one line that sums it up."],
  ["Stayed on the topic", "Say the topic in your first line and come back to it at the end."],
] as const;

function Jam() {
  const [topic, setTopic] = useState(() => pick(JAM_TOPICS));
  const [finished, setFinished] = useState(false);
  const [review, setReview] = useState<SpeechReview | null>(null);
  const [checks, setChecks] = useState<boolean[]>(SELF_CHECKS.map(() => false));
  const d = useDictation();

  const finish = () => {
    d.stop();
    setFinished(true);
    // With a transcript the feedback is measured; without one the student rates the minute.
    setReview(wordCount(d.text) >= 5 ? reviewSpeech(topic, d.text, d.spokenSeconds(), d.longestPauseMs()) : null);
  };
  const timer = useCountdown(finish);

  const clear = () => {
    d.stop();
    setFinished(false);
    setReview(null);
    setChecks(SELF_CHECKS.map(() => false));
    timer.reset();
  };
  const next = () => {
    setTopic((t) => pick(JAM_TOPICS, t));
    clear();
  };
  const selfScore = 2 + checks.filter(Boolean).length * 2;
  const firstMiss = checks.findIndex((c) => !c);

  return (
    <div className="grid gap-3 text-center">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Your topic</p>
        <p translate="no" className="mt-1 text-xl font-semibold leading-snug">{topic}</p>
      </div>
      <Dial left={timer.left} />

      {timer.running && d.listening && (
        <p data-testid="jam-live" aria-live="off" className="max-h-20 overflow-y-auto rounded-2xl bg-white p-2.5 text-left text-[13px] text-slate-600">
          <span className="mr-1.5 inline-block size-2 animate-pulse rounded-full bg-red-600 align-middle" />
          {d.text || "Listening… start speaking."}
        </p>
      )}

      {!finished && (
        <p className="min-h-10 text-sm text-slate-600" aria-live="polite">
          {timer.running
            ? "Keep talking. No long pauses, no repeating yourself, stay on the topic."
            : d.supported
              ? "Tap start and speak aloud for one minute. Valky listens and scores your pace, pauses and fillers."
              : "Speak aloud for one minute without stopping, then rate yourself."}
        </p>
      )}
      {d.error && (
        <p role="alert" className="rounded-2xl bg-amber-50 px-3 py-2 text-left text-xs text-amber-800">
          {d.error} You can still speak for the minute and rate yourself.
        </p>
      )}

      {finished && review && (
        <div data-testid="jam-review" className="rounded-2xl bg-tint p-3 text-left" aria-live="polite">
          <div className="flex items-center gap-3">
            <span className="flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-royal text-xl font-bold leading-none text-white">
              {review.score}
              <span className="text-[10px] font-semibold opacity-80">/10</span>
            </span>
            <dl className="grid flex-1 grid-cols-3 gap-1.5 text-center">
              {[
                ["Words/min", String(review.wpm)],
                ["Fillers", String(review.fillers)],
                ["Longest pause", review.longestPause === null ? "–" : `${review.longestPause}s`],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-white p-1.5">
                  <dt className="text-[10px] font-medium leading-tight text-slate-600">{label}</dt>
                  <dd className="text-base font-bold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <ul className="mt-2.5 grid gap-1 text-[13px]">
            {review.good.map((g) => (
              <li key={g} className="flex gap-1.5 text-emerald-800">
                <Icon name="check" className="mt-0.5 size-4 shrink-0" />
                {g}
              </li>
            ))}
            {review.fix.map((f) => (
              <li key={f} className="flex gap-1.5 text-slate-700">
                <Icon name="sparkle" className="mt-0.5 size-4 shrink-0 text-royal" />
                {f}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-600">Measured from your browser&apos;s transcript of what you said ({review.words} words). It checks delivery, not whether your points were right.</p>
        </div>
      )}

      {finished && !review && (
        <div data-testid="jam-self" className="rounded-2xl bg-tint p-3 text-left">
          <p className="text-sm font-semibold">Time. Rate your minute honestly:</p>
          <ul className="mt-1.5 grid gap-0.5">
            {SELF_CHECKS.map(([label], i) => (
              <li key={label}>
                <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm">
                  <input type="checkbox" checked={checks[i]} onChange={() => setChecks((c) => c.map((v, k) => (k === i ? !v : v)))} className="size-5 accent-[var(--color-royal)]" />
                  {label}
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-sm" aria-live="polite">
            <strong className="font-bold text-royal">{selfScore}/10.</strong> {firstMiss === -1 ? "A clean minute. Try a harder topic next." : SELF_CHECKS[firstMiss][1]}
          </p>
          {!d.supported && <p className="mt-1 text-xs text-slate-600">This browser cannot listen, so the score is your own rating. Chrome on Android can score your pace and pauses.</p>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={next} className={btnGhost}>
          New topic
        </button>
        {timer.running ? (
          <button
            type="button"
            onClick={() => {
              timer.stop();
              finish();
            }}
            className={btnGhost}
          >
            Stop and score
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              clear();
              timer.start();
              if (d.supported) d.start();
            }}
            className={btnPrimary}
          >
            <Icon name="mic" className="size-4" />
            {finished ? "Go again" : "Start 60 seconds"}
          </button>
        )}
      </div>
      <p className="text-xs text-slate-600">
        Structure that works: one line on what it is, two examples from your life, one line to close.
        {d.supported && " Your voice is turned into text by your browser's speech service; Valky keeps nothing."}
      </p>
    </div>
  );
}
