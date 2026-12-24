"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { reviewAnswer, roundSummary, type Review } from "@/lib/coach";
import { flashcardsFor, practiceQuestions } from "@/lib/flashcards";
import { EMPTY_IDS, KEYS, readStored, useConsent, useOnline, useStored, writeStored } from "@/lib/hooks";
import { MAX_MOCKS, NO_MOCKS } from "@/lib/progress";
import { EMPTY_RESUME } from "@/lib/review";
import { inStream, streamOf } from "@/lib/streams";
import { useWalkins } from "@/lib/walkins";
import type { Resume, Walkin } from "@/lib/types";
import { MicButton } from "./Dictation";
import { useInsights } from "./Feedback";
import { FrameHelper } from "./Ground";
import { Icon } from "./icons";
import { QueuePractice } from "./QueuePractice";
import { PageHeader, btnGhost, btnPrimary, inputCls } from "./ui";

type Mode = "cards" | "live";
const TOTAL = 5;

export function InterviewView() {
  const [saved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [picked, setPicked] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("cards");
  const [queueOpen, setQueueOpen] = useState(false);

  const WALKINS = useWalkins();
  const [streamKey] = useStored<string>(KEYS.stream, "");
  const stream = streamOf(streamKey);
  // A link such as /interview?drive=w3 opens on that drive. Read after the first render: the address bar is browser-only.
  useEffect(() => {
    const drive = new URLSearchParams(window.location.search).get("drive");
    if (drive) setPicked(drive);
  }, []);

  const planned = useMemo(() => WALKINS.filter((w) => saved.includes(w.id)), [WALKINS, saved]);
  // With a stream chosen, its drives come first, so the default practice matches the student's field.
  const others = useMemo(() => {
    const rest = WALKINS.filter((w) => !saved.includes(w.id));
    return stream ? [...rest.filter((w) => inStream(w, stream)), ...rest.filter((w) => !inStream(w, stream))] : rest;
  }, [WALKINS, saved, stream]);
  const walkin = WALKINS.find((w) => w.id === picked) ?? planned[0] ?? others[0] ?? WALKINS[0];

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Mock Interview" subtitle="Practise for the exact company and role." />

      <label className="mb-3 block">
        <span className="mb-1.5 block text-sm font-medium text-slate-600">Company and role</span>
        <select value={walkin.id} onChange={(e) => setPicked(e.target.value)} className={`${inputCls} card`}>
          {planned.length > 0 && (
            <optgroup label="Your day plan">
              {planned.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.company} · {w.role}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label={planned.length > 0 ? "Other walk-ins" : "Walk-ins"}>
            {others.map((w) => (
              <option key={w.id} value={w.id}>
                {w.company} · {w.role}
              </option>
            ))}
          </optgroup>
        </select>
      </label>

      <div className="mb-4 grid grid-cols-2 rounded-2xl bg-slate-200/50 p-1" role="tablist" aria-label="Practice mode">
        {(
          [
            ["cards", "Quick Flashcards", "Instant · Offline"],
            ["live", "Mock Round", "5 questions · Scored"],
          ] as const
        ).map(([value, label, hint]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className={`min-h-14 rounded-xl px-2 transition ${mode === value ? "bg-white text-ink shadow-sm" : "text-slate-600"}`}
          >
            <span className="block text-sm font-semibold">{label}</span>
            <span className="block text-[11px]">{hint}</span>
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setQueueOpen(true)}
        className="card mb-4 flex min-h-14 w-full items-center gap-3 rounded-xl px-4 text-left transition active:scale-[0.99]"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-tint text-royal">
          <Icon name="clock" className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Queue Practice</span>
          <span className="line-clamp-2 break-words text-xs text-slate-600">
            60-second JAM topics, scored for pace and fillers{walkin.rounds.length > 0 && ` · ${walkin.rounds.join(" • ")}`}
          </span>
        </span>
        <Icon name="chevron" className="size-4 shrink-0 -rotate-90 text-slate-600" />
      </button>
      {queueOpen && <QueuePractice onClose={() => setQueueOpen(false)} />}

      {/* Keyed by walk-in so switching company starts fresh. */}
      {mode === "cards" ? <Flashcards key={walkin.id} walkin={walkin} /> : <LiveRound key={walkin.id} walkin={walkin} />}
    </div>
  );
}

/* ---------- Flashcards ---------- */

function Flashcards({ walkin }: { walkin: Walkin }) {
  const cards = useMemo(() => flashcardsFor(walkin), [walkin]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const card = cards[index];

  const go = (delta: number) => {
    setIndex((i) => Math.max(0, Math.min(cards.length - 1, i + delta)));
    setRevealed(false);
  };

  return (
    <section aria-label="Flashcards" className="card rounded-xl p-5">
      <div className="flex items-center justify-between gap-3">
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${card.tag === "HR" ? "bg-tint text-royal" : "bg-tint text-royal"}`}>
          {card.tag === "HR" ? "HR" : "Role-specific"}
        </span>
        <span className="text-sm font-medium text-slate-600" aria-live="polite">
          {index + 1} / {cards.length}
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200/70">
        <div className="h-full rounded-full bg-royal transition-all" style={{ width: `${((index + 1) / cards.length) * 100}%` }} />
      </div>

      <h2 translate="no" className="mt-5 text-xl font-semibold leading-snug">{card.question}</h2>

      <div className="mt-4 min-h-32" aria-live="polite">
        {revealed ? (
          <p translate="no" className="rounded-2xl bg-white p-4 text-[15px] leading-relaxed text-slate-700">{card.answer}</p>
        ) : (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="flex min-h-32 w-full items-center justify-center rounded-2xl border border-dashed border-slate-300 text-sm font-semibold text-royal"
          >
            Answer it aloud, then tap to see how
          </button>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => go(-1)} disabled={index === 0} className={btnGhost}>
          Previous
        </button>
        <button type="button" onClick={() => go(1)} disabled={index === cards.length - 1} className={btnPrimary}>
          Next
        </button>
      </div>
    </section>
  );
}

/* ---------- Live round ---------- */

type Turn = { question: string; answer: string; score: number; tip: string; review?: Review };
type Round =
  | { status: "idle" }
  | { status: "loading"; turns: Turn[]; question: string | null }
  | { status: "asking"; turns: Turn[]; question: string }
  | { status: "done"; turns: Turn[]; summary: string };

/** Counts a finished round for the weekly progress card. Only the time is kept, on this device. */
function logMockRound() {
  writeStored(KEYS.mocks, [...readStored<string[]>(KEYS.mocks, NO_MOCKS), new Date().toISOString()].slice(-MAX_MOCKS));
}

type ApiReply = { feedback: { score: number; tip: string } | null; nextQuestion: string | null; summary: string | null };

function LiveRound({ walkin }: { walkin: Walkin }) {
  const [storedResume] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  const [consent] = useConsent();
  const online = useOnline();
  const [round, setRound] = useState<Round>({ status: "idle" });
  /** null = live AI. Otherwise the reason this round is running as offline practice. */
  const [practiceReason, setPracticeReason] = useState<string | null>(null);
  /** Whether this server has the AI interviewer connected. null until the check returns. */
  const [live, setLive] = useState<boolean | null>(null);
  useEffect(() => {
    let on = true;
    fetch("/api/interview")
      .then((r) => (r.ok ? r.json() : { live: false }))
      .then((d: { live?: boolean }) => on && setLive(Boolean(d.live)))
      .catch(() => on && setLive(false));
    return () => {
      on = false;
    };
  }, []);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [round]);

  const resume = { ...EMPTY_RESUME, ...storedResume };
  const target = { role: walkin.role, company: walkin.company, skills: walkin.skills };
  // Questions attendees reported from this drive today: used by the live AI and the offline round alike.
  const groundQuestions = useInsights(walkin.id).insights.questions.map((q) => q.text).slice(0, 5);
  const offlineQuestions = practiceQuestions(walkin);
  groundQuestions.slice(0, 2).forEach((q, i) => (offlineQuestions[i + 1] = q));

  const callApi = async (turns: { question: string; answer: string }[]) => {
    const res = await fetch("/api/interview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resume, target, turns, groundQuestions }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => null)) as { code?: string; message?: string } | null;
      throw Object.assign(new Error(err?.message ?? "The AI is unavailable."), { code: err?.code });
    }
    return (await res.json()) as ApiReply;
  };

  const startPractice = (reason: string) => {
    setPracticeReason(reason);
    setRound({ status: "asking", turns: [], question: offlineQuestions[0] });
  };

  const start = async () => {
    setError(null);
    setDraft("");
    if (!online) return startPractice("You are offline, so this round runs on your phone.");
    if (!live) return startPractice("");
    if (!consent.granted) return startPractice("The AI interviewer needs your privacy consent (Profile > Account & Privacy), so this round runs on your phone.");
    setPracticeReason(null);
    setRound({ status: "loading", turns: [], question: null });
    try {
      const reply = await callApi([]);
      if (!reply.nextQuestion) throw new Error("No question returned.");
      setRound({ status: "asking", turns: [], question: reply.nextQuestion });
    } catch (e) {
      const code = (e as { code?: string }).code;
      startPractice(code === "not_configured" ? "" : "Could not reach the AI interviewer, so this round runs on your phone.");
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (round.status !== "asking") return;
    const answer = draft.trim();
    if (!answer) return;
    const { turns, question } = round;
    setError(null);

    if (practiceReason !== null) {
      const review = reviewAnswer(question, answer, walkin);
      const next: Turn[] = [...turns, { question, answer, score: review.score, tip: review.tip, review }];
      setDraft("");
      if (next.length >= TOTAL) logMockRound();
      setRound(
        next.length >= TOTAL
          ? { status: "done", turns: next, summary: roundSummary(next.flatMap((t) => (t.review ? [t.review] : []))) }
          : { status: "asking", turns: next, question: offlineQuestions[next.length] },
      );
      return;
    }

    setRound({ status: "loading", turns, question });
    try {
      const reply = await callApi([...turns.map(({ question: q, answer: a }) => ({ question: q, answer: a })), { question, answer }]);
      if (!reply.feedback) throw new Error("No feedback returned.");
      const next = [...turns, { question, answer, ...reply.feedback }];
      setDraft("");
      if (next.length >= TOTAL || !reply.nextQuestion) {
        logMockRound();
        setRound({ status: "done", turns: next, summary: reply.summary ?? "" });
      }
      else setRound({ status: "asking", turns: next, question: reply.nextQuestion });
    } catch (err) {
      // Keep the answer in the box so nothing is lost; the user can retry.
      setRound({ status: "asking", turns, question });
      setError(err instanceof Error ? `${err.message} Your answer is still here; try again.` : "Something went wrong. Try again.");
    }
  };

  if (round.status === "idle") {
    return (
      <section className="card rounded-xl p-5 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-tint text-royal">
          <Icon name="sparkle" className="size-7" />
        </span>
        <h2 className="mt-3 text-lg font-semibold">Five questions for {walkin.company}</h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-slate-600">
          Asked for the {walkin.role} role. Type or speak each answer; you get a score out of 10, what you covered, what you missed and how a strong answer is built.
        </p>
        {groundQuestions.length > 0 && (
          <p className="mx-auto mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            <Icon name="chat" className="size-3.5" />
            Includes {groundQuestions.length} {groundQuestions.length === 1 ? "question" : "questions"} asked at this drive today
          </p>
        )}
        <button type="button" onClick={start} className={`${btnPrimary} mt-5 w-full`}>
          Start mock round
        </button>
        <p data-testid="round-engine" className="mt-3 text-xs text-slate-600">
          {live
            ? consent.granted
              ? "AI interviewer: questions follow your resume and your answers. Your resume and answers are sent to the AI service."
              : "The AI interviewer needs your privacy consent because it sends your resume and answers to the AI service. Without it, Valky Coach runs the round on your phone."
            : "Valky Coach runs this round on your phone: nothing is sent anywhere."}
          {live && !consent.granted && (
            <>
              {" "}
              <Link href="/profile" className="font-semibold text-royal">
                Open Profile Settings
              </Link>
            </>
          )}
        </p>
      </section>
    );
  }

  const turns = round.turns;
  const average = turns.length ? turns.reduce((sum, t) => sum + t.score, 0) / turns.length : 0;

  return (
    <section aria-label="Mock interview" className="card rounded-xl p-4">
      {practiceReason !== null && (
        <p data-testid="coach-banner" className="mb-3 rounded-2xl bg-tint px-3 py-2 text-[13px] text-slate-700">
          <strong className="font-semibold text-ink">Valky Coach round.</strong> {practiceReason} Feedback checks the points a panel listens for, your structure, specifics and delivery. It cannot verify facts.
        </p>
      )}

      <div role="log" aria-live="polite" className="grid gap-3">
        {turns.map((t, i) => (
          <div key={i} className="grid gap-2">
            <Question number={i + 1} text={t.question} />
            <p className="max-w-[88%] justify-self-end whitespace-pre-wrap rounded-2xl rounded-br-md bg-royal px-3.5 py-2.5 text-sm text-white">{t.answer}</p>
            <div className="flex items-start gap-3 rounded-2xl bg-white p-3">
              <span className={`flex size-11 shrink-0 flex-col items-center justify-center rounded-xl text-base font-bold leading-none ${scoreTone(t.score)}`}>
                {t.score}
                <span className="text-[9px] font-semibold opacity-70">/10</span>
              </span>
              <p className="text-sm text-slate-700">{t.tip}</p>
            </div>
            {t.review && <ReviewCard review={t.review} />}
          </div>
        ))}

        {round.status !== "done" && round.question && <Question number={turns.length + 1} text={round.question} />}
        {round.status === "loading" && <p className="text-sm text-slate-600">{round.question ? "Scoring your answer…" : "Preparing your first question…"}</p>}

        {round.status === "done" && (
          <div className="rounded-2xl bg-tint p-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-royal">Round complete</p>
            <p className="mt-1 text-3xl font-bold text-royal">
              {average.toFixed(1)}
              <span className="text-base font-semibold"> / 10</span>
            </p>
            {round.summary && <p className="mx-auto mt-2 max-w-md text-sm text-slate-700">{round.summary}</p>}
            <button type="button" onClick={start} className={`${btnPrimary} mt-4`}>
              Start another round
            </button>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {round.status !== "done" && (
        <form onSubmit={submit} className="mt-4 border-t border-line pt-4">
          {error && (
            <p role="alert" className="mb-2 rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <label className="block">
            <span className="sr-only">Your answer</span>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={4}
              maxLength={3000}
              disabled={round.status === "loading"}
              placeholder="Type your answer as you would say it, or tap Speak"
              className={`${inputCls} resize-y`}
            />
          </label>
          <div className="mt-2">
            <MicButton value={draft} onText={setDraft} disabled={round.status === "loading"} />
          </div>
          <button type="submit" disabled={round.status === "loading" || !draft.trim()} className={`${btnPrimary} mt-2 w-full`}>
            {turns.length + 1 >= TOTAL ? "Submit final answer" : "Submit answer"}
          </button>
          <div className="mt-2">
            {/* Keyed by question so a new question starts with an empty helper. */}
            <FrameHelper key={turns.length} kind="answer" question={round.question ?? undefined} role={walkin.role} company={walkin.company} onUse={setDraft} />
          </div>
        </form>
      )}
    </section>
  );
}

function Question({ number, text }: { number: number; text: string }) {
  return (
    <div className="max-w-[92%]">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">
        Question {number} of {TOTAL}
      </p>
      <p translate="no" className="rounded-2xl rounded-bl-md bg-slate-100 px-3.5 py-2.5 text-[15px] font-medium text-ink">{text}</p>
    </div>
  );
}

function scoreTone(score: number) {
  return score >= 8 ? "bg-emerald-100 text-emerald-800" : score >= 5 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800";
}

/** The coach's breakdown of one answer: four bars, what worked, what to fix, and the outline of a strong answer. */
function ReviewCard({ review }: { review: Review }) {
  return (
    <div data-testid="review" className="rounded-2xl bg-white p-3">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        {review.parts.map((p) => (
          <div key={p.label}>
            <dt className="flex justify-between text-[11px] font-semibold text-slate-600">
              {p.label} <span className="tabular-nums text-ink">{p.value}%</span>
            </dt>
            <dd className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
              <span className={`block h-full rounded-full ${p.value >= 70 ? "bg-verified" : p.value >= 40 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${Math.max(4, p.value)}%` }} />
            </dd>
          </div>
        ))}
      </dl>
      <ul className="mt-2.5 grid gap-1 text-[13px]">
        {review.good.map((g) => (
          <li key={g} className="flex gap-1.5 text-emerald-800">
            <Icon name="check" className="mt-0.5 size-4 shrink-0" />
            {g}
          </li>
        ))}
        {review.fix.slice(1).map((f) => (
          <li key={f} className="flex gap-1.5 text-slate-700">
            <Icon name="sparkle" className="mt-0.5 size-4 shrink-0 text-royal" />
            {f}
          </li>
        ))}
      </ul>
      <details className="mt-2 border-t border-line pt-1.5">
        <summary className="flex min-h-9 cursor-pointer items-center text-[13px] font-semibold text-royal">How a strong answer is built</summary>
        <p className="pb-1 text-[13px] leading-relaxed text-slate-700">{review.outline}</p>
      </details>
    </div>
  );
}
