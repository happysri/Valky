"use client";

import { useEffect, useRef, useState } from "react";
import { JAM_TOPICS, TYPING_PASSAGES, typingStats } from "@/lib/survival";
import { Modal } from "./Auth";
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

export function QueuePractice({ onClose, startWith = "jam" }: { onClose: () => void; startWith?: "jam" | "typing" }) {
  const [tab, setTab] = useState<"jam" | "typing">(startWith);
  return (
    <Modal title="Queue Practice" onClose={onClose}>
      <div className="mb-4 grid grid-cols-2 rounded-2xl bg-slate-200/60 p-1" role="tablist" aria-label="Practice type">
        {(
          [
            ["jam", "JAM · 60 sec"],
            ["typing", "Typing · 60 sec"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={`min-h-10 rounded-xl text-sm font-medium transition ${tab === value ? "bg-white text-ink shadow-sm" : "text-slate-500"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "jam" ? <Jam /> : <Typing />}
    </Modal>
  );
}

/* ---------- JAM (Just A Minute) ---------- */

function Jam() {
  const [topic, setTopic] = useState(() => pick(JAM_TOPICS));
  const [finished, setFinished] = useState(false);
  const timer = useCountdown(() => setFinished(true));

  const next = () => {
    setTopic((t) => pick(JAM_TOPICS, t));
    setFinished(false);
    timer.reset();
  };

  return (
    <div className="grid gap-4 text-center">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Your topic</p>
        <p className="mt-1 text-xl font-semibold leading-snug">{topic}</p>
      </div>
      <Dial left={timer.left} />
      <p className="min-h-10 text-sm text-slate-600" aria-live="polite">
        {finished
          ? "Time. Did you keep going without long pauses? Try the same topic again, or take a new one."
          : timer.running
            ? "Keep talking. No long pauses, no repeating yourself, stay on the topic."
            : "Speak quietly or in your head for one minute without stopping."}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={next} className={btnGhost}>
          New topic
        </button>
        {timer.running ? (
          <button type="button" onClick={timer.reset} className={btnGhost}>
            Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setFinished(false);
              timer.reset();
              timer.start();
            }}
            className={btnPrimary}
          >
            <Icon name="mic" className="size-4" />
            {finished ? "Go again" : "Start 60 seconds"}
          </button>
        )}
      </div>
      <p className="text-xs text-slate-500">Structure that works: one line on what it is, two examples from your life, one line to close.</p>
    </div>
  );
}

/* ---------- Typing speed ---------- */

function Typing() {
  const [passage, setPassage] = useState(() => pick(TYPING_PASSAGES));
  const [typed, setTyped] = useState("");
  const [finished, setFinished] = useState(false);
  const timer = useCountdown(() => setFinished(true));
  const elapsed = SECONDS - timer.left;
  const stats = typingStats(passage, typed, elapsed);

  const restart = (fresh: boolean) => {
    if (fresh) setPassage((p) => pick(TYPING_PASSAGES, p));
    setTyped("");
    setFinished(false);
    timer.reset();
  };

  return (
    <div className="grid gap-3">
      {/* The passage, coloured as you go: correct, wrong, not yet typed. */}
      <p aria-label="Text to type" className="max-h-40 overflow-y-auto rounded-2xl bg-white p-3 text-[15px] leading-relaxed text-slate-400 select-none">
        {[...passage].map((ch, i) => (
          <span key={i} className={i >= typed.length ? "" : typed[i] === ch ? "text-ink" : "rounded-sm bg-red-100 text-red-700"}>
            {ch}
          </span>
        ))}
      </p>
      <label>
        <span className="sr-only">Type the text here</span>
        <textarea
          value={typed}
          rows={3}
          disabled={finished}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          placeholder="Start typing. The clock starts on your first key."
          onPaste={(e) => e.preventDefault()}
          onDrop={(e) => e.preventDefault()}
          onChange={(e) => {
            if (finished) return;
            if (!timer.running) timer.start();
            const value = e.target.value.slice(0, passage.length);
            setTyped(value);
            // Finishing the whole passage early ends the test at the time taken.
            if (value.length === passage.length) {
              timer.stop();
              setFinished(true);
            }
          }}
          className={`${inputCls} resize-none`}
        />
      </label>

      <dl className="grid grid-cols-3 gap-2 text-center" aria-live={finished ? "polite" : "off"}>
        {[
          ["WPM", String(stats.wpm)],
          ["Accuracy", `${stats.accuracy}%`],
          ["Time left", `${timer.left}s`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-slate-50 p-2.5">
            <dt className="text-xs font-medium text-slate-500">{label}</dt>
            <dd className="text-xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {finished && (
        <p className="rounded-2xl bg-royal/5 p-3 text-sm text-slate-700">
          <strong className="font-semibold text-ink">
            {stats.wpm} WPM at {stats.accuracy}% accuracy.
          </strong>{" "}
          {stats.accuracy < 90
            ? "Slow down a little: panels reject for errors before they reject for speed."
            : stats.wpm < 25
              ? "Accurate. Now build speed with one test a day."
              : "That is a solid score for a chat-process typing round."}{" "}
          Requirements differ by company, so check the cut-off for your drive.
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => restart(true)} className={btnGhost}>
          New text
        </button>
        <button type="button" onClick={() => restart(false)} className={finished ? btnPrimary : btnGhost}>
          {finished ? "Try again" : "Restart"}
        </button>
      </div>
    </div>
  );
}
