"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { WALKINS } from "@/lib/data";
import { flashcardsFor, practiceQuestions, practiceScore } from "@/lib/flashcards";
import { EMPTY_IDS, KEYS, useConsent, useOnline, useStored } from "@/lib/hooks";
import { EMPTY_RESUME } from "@/lib/review";
import type { Resume, Walkin } from "@/lib/types";
import { Icon } from "./icons";
import { PageHeader, btnGhost, btnPrimary, inputCls } from "./ui";

type Mode = "cards" | "live";
const TOTAL = 5;

export function InterviewView() {
  const [saved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [picked, setPicked] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("cards");

  const planned = useMemo(() => WALKINS.filter((w) => saved.includes(w.id)), [saved]);
  const others = useMemo(() => WALKINS.filter((w) => !saved.includes(w.id)), [saved]);
  const walkin = WALKINS.find((w) => w.id === picked) ?? planned[0] ?? WALKINS[0];

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Mock Interview" subtitle="Practise for the exact company and role." />

      <label className="mb-3 block">
        <span className="mb-1.5 block text-sm font-medium text-slate-600">Company and role</span>
        <select value={walkin.id} onChange={(e) => setPicked(e.target.value)} className={`${inputCls} glass`}>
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
            ["live", "Live AI Mock Round", "5 questions · Scored"],
          ] as const
        ).map(([value, label, hint]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className={`min-h-14 rounded-xl px-2 transition ${mode === value ? "bg-white text-ink shadow-sm" : "text-slate-500"}`}
          >
            <span className="block text-sm font-semibold">{label}</span>
            <span className="block text-[11px]">{hint}</span>
          </button>
        ))}
      </div>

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
    <section aria-label="Flashcards" className="glass rounded-3xl p-5">
      <div className="flex items-center justify-between gap-3">
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${card.tag === "HR" ? "bg-violet-50 text-violet-700" : "bg-royal/10 text-royal"}`}>
          {card.tag === "HR" ? "HR" : "Role-specific"}
        </span>
        <span className="text-sm font-medium text-slate-500" aria-live="polite">
          {index + 1} / {cards.length}
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200/70">
        <div className="h-full rounded-full bg-royal transition-all" style={{ width: `${((index + 1) / cards.length) * 100}%` }} />
      </div>

      <h2 className="mt-5 text-xl font-semibold leading-snug">{card.question}</h2>

      <div className="mt-4 min-h-32" aria-live="polite">
        {revealed ? (
          <p className="rounded-2xl bg-white/70 p-4 text-[15px] leading-relaxed text-slate-700">{card.answer}</p>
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

type Turn = { question: string; answer: string; score: number; tip: string };
type Round =
  | { status: "idle" }
  | { status: "loading"; turns: Turn[]; question: string | null }
  | { status: "asking"; turns: Turn[]; question: string }
  | { status: "done"; turns: Turn[]; summary: string };

type ApiReply = { feedback: { score: number; tip: string } | null; nextQuestion: string | null; summary: string | null };

function LiveRound({ walkin }: { walkin: Walkin }) {
  const [storedResume] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  const [consent] = useConsent();
  const online = useOnline();
  const [round, setRound] = useState<Round>({ status: "idle" });
  /** null = live AI. Otherwise the reason this round is running as offline practice. */
  const [practiceReason, setPracticeReason] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [round]);

  const resume = { ...EMPTY_RESUME, ...storedResume };
  const target = { role: walkin.role, company: walkin.company, skills: walkin.skills };
  const offlineQuestions = practiceQuestions(walkin);

  const callApi = async (turns: { question: string; answer: string }[]) => {
    const res = await fetch("/api/interview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resume, target, turns }),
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
    if (!consent.granted) return startPractice("Live AI needs your privacy consent (My Applications > Profile Settings).");
    if (!online) return startPractice("You are offline.");
    setPracticeReason(null);
    setRound({ status: "loading", turns: [], question: null });
    try {
      const reply = await callApi([]);
      if (!reply.nextQuestion) throw new Error("No question returned.");
      setRound({ status: "asking", turns: [], question: reply.nextQuestion });
    } catch (e) {
      const code = (e as { code?: string }).code;
      startPractice(code === "not_configured" ? "Live AI is not connected yet." : "Could not reach the AI service.");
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
      const next = [...turns, { question, answer, ...practiceScore(answer) }];
      setDraft("");
      setRound(
        next.length >= TOTAL
          ? { status: "done", turns: next, summary: "Practice round complete. Connect the live AI round for feedback on what you actually said." }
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
      if (next.length >= TOTAL || !reply.nextQuestion) setRound({ status: "done", turns: next, summary: reply.summary ?? "" });
      else setRound({ status: "asking", turns: next, question: reply.nextQuestion });
    } catch (err) {
      // Keep the answer in the box so nothing is lost; the user can retry.
      setRound({ status: "asking", turns, question });
      setError(err instanceof Error ? `${err.message} Your answer is still here; try again.` : "Something went wrong. Try again.");
    }
  };

  if (round.status === "idle") {
    return (
      <section className="glass rounded-3xl p-5 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-royal/10 text-royal">
          <Icon name="sparkle" className="size-7" />
        </span>
        <h2 className="mt-3 text-lg font-semibold">Five questions for {walkin.company}</h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
          Tailored to your resume and the {walkin.role} role. You get a score out of 10 and one tip after every answer.
        </p>
        <button type="button" onClick={start} className={`${btnPrimary} mt-5 w-full`}>
          Start mock round
        </button>
        {!consent.granted && (
          <p className="mt-3 text-xs text-slate-500">
            Live AI sends your resume and answers to the AI service, so it needs your consent.{" "}
            <Link href="/dashboard" className="font-semibold text-royal">
              Open Profile Settings
            </Link>
            . Without it you get an offline practice round.
          </p>
        )}
      </section>
    );
  }

  const turns = round.turns;
  const average = turns.length ? turns.reduce((sum, t) => sum + t.score, 0) / turns.length : 0;

  return (
    <section aria-label="Mock interview" className="glass rounded-3xl p-4">
      {practiceReason !== null && (
        <p className="mb-3 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <strong className="font-semibold">Offline practice round.</strong> {practiceReason} Scores here only check length and
          structure, not whether your answer is right.
        </p>
      )}

      <div role="log" aria-live="polite" className="grid gap-3">
        {turns.map((t, i) => (
          <div key={i} className="grid gap-2">
            <Question number={i + 1} text={t.question} />
            <p className="max-w-[88%] justify-self-end whitespace-pre-wrap rounded-2xl rounded-br-md bg-royal px-3.5 py-2.5 text-sm text-white">{t.answer}</p>
            <div className="flex items-start gap-3 rounded-2xl bg-white/70 p-3">
              <span className={`flex size-11 shrink-0 flex-col items-center justify-center rounded-xl text-base font-bold leading-none ${scoreTone(t.score)}`}>
                {t.score}
                <span className="text-[9px] font-semibold opacity-70">/10</span>
              </span>
              <p className="text-sm text-slate-700">{t.tip}</p>
            </div>
          </div>
        ))}

        {round.status !== "done" && round.question && <Question number={turns.length + 1} text={round.question} />}
        {round.status === "loading" && <p className="text-sm text-slate-500">{round.question ? "Scoring your answer…" : "Preparing your first question…"}</p>}

        {round.status === "done" && (
          <div className="rounded-2xl bg-royal/10 p-4 text-center">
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
        <form onSubmit={submit} className="mt-4 border-t border-slate-200/70 pt-4">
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
              placeholder="Type your answer as you would say it"
              className={`${inputCls} resize-y`}
            />
          </label>
          <button type="submit" disabled={round.status === "loading" || !draft.trim()} className={`${btnPrimary} mt-2 w-full`}>
            {turns.length + 1 >= TOTAL ? "Submit final answer" : "Submit answer"}
          </button>
        </form>
      )}
    </section>
  );
}

function Question({ number, text }: { number: number; text: string }) {
  return (
    <div className="max-w-[92%]">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
        Question {number} of {TOTAL}
      </p>
      <p className="rounded-2xl rounded-bl-md bg-slate-100 px-3.5 py-2.5 text-[15px] font-medium text-ink">{text}</p>
    </div>
  );
}

function scoreTone(score: number) {
  return score >= 8 ? "bg-emerald-100 text-emerald-800" : score >= 5 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800";
}
