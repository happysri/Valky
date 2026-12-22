"use client";

import Link from "next/link";
import { useState } from "react";
import { WALKINS } from "@/lib/data";
import { KEYS, useConsent, useOnline, useStored } from "@/lib/hooks";
import { EMPTY_RESUME, basicReview, isResumeEmpty, splitLines, splitList } from "@/lib/review";
import type { Resume, Review, ReviewTarget } from "@/lib/types";
import { useAuth } from "./Auth";
import { Icon } from "./icons";
import { PageHeader, btnGhost, btnPrimary, inputCls } from "./ui";

type Tab = "edit" | "preview" | "ai";
type ReviewState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; review: Review; source: "ai" | "basic"; note?: string };

export function ResumeView() {
  const [stored, setResume] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  // Tolerate older saved shapes by filling any missing fields.
  const resume: Resume = { ...EMPTY_RESUME, ...stored };
  const [tab, setTab] = useState<Tab>("edit");
  const [targetId, setTargetId] = useState("");
  const [state, setState] = useState<ReviewState>({ status: "idle" });
  const online = useOnline();
  const [consent] = useConsent();
  const auth = useAuth();
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // A download costs one credit. Where no accounts backend is connected, printing stays free.
  const download = async () => {
    setDownloadError(null);
    if (auth.status === "off" || auth.status === "loading") return window.print();
    if (auth.status === "anon") return auth.openAuth();
    if (auth.credits < 1) return auth.openUpgrade();
    const res = await fetch("/api/credits/use", { method: "POST" }).catch(() => null);
    if (res?.status === 402) return auth.openUpgrade();
    if (!res?.ok) return setDownloadError("Could not use a credit. Check your connection and try again.");
    await auth.refresh();
    window.print();
  };

  const patch = (p: Partial<Resume>) => setResume((r) => ({ ...EMPTY_RESUME, ...r, ...p }));
  const empty = isResumeEmpty(resume);

  const target: ReviewTarget | null = (() => {
    const w = WALKINS.find((x) => x.id === targetId);
    return w ? { role: w.role, company: w.company, skills: w.skills } : null;
  })();

  const review = async () => {
    const fallback = (note: string) =>
      setState({ status: "done", review: basicReview(resume, target), source: "basic", note });

    if (!consent.granted) {
      return fallback("AI review needs your privacy consent. Turn it on in My Applications > Profile Settings. Showing Valky's built-in checks.");
    }
    if (!online) return fallback("You are offline, so these are Valky's built-in checks.");
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume, target }),
      });
      if (res.ok) {
        setState({ status: "done", review: (await res.json()) as Review, source: "ai" });
        return;
      }
      const err = (await res.json().catch(() => null)) as { code?: string; message?: string } | null;
      fallback(
        err?.code === "not_configured"
          ? "AI review is not connected yet, so these are Valky's built-in checks."
          : `${err?.message ?? "AI review is unavailable."} Showing Valky's built-in checks instead.`,
      );
    } catch {
      fallback("Could not reach the AI service. Showing Valky's built-in checks instead.");
    }
  };

  return (
    <>
      <PageHeader
        title="Resume & AI"
        subtitle="Build it once. Review it. Print it."
        action={
          <button type="button" onClick={download} disabled={empty} className={`${btnPrimary} shrink-0`}>
            <Icon name="printer" className="size-4" />
            Print
          </button>
        }
      />

      {auth.status !== "off" && auth.status !== "loading" && (
        <p className="-mt-2 mb-4 text-right text-xs text-slate-500 print:hidden">
          {auth.status === "user"
            ? `Printing uses 1 credit · ${auth.credits} left`
            : "Sign in to print. New accounts get 1 free download."}
        </p>
      )}
      {downloadError && (
        <p role="alert" className="mb-4 rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700 print:hidden">
          {downloadError}
        </p>
      )}

      <Link href="/interview" className="glass mb-4 flex min-h-14 items-center gap-3 rounded-3xl px-4 py-3 print:hidden">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-royal/10 text-royal">
          <Icon name="chat" />
        </span>
        <span className="flex-1">
          <span className="block text-sm font-semibold">Mock Interview</span>
          <span className="block text-xs text-slate-500">Flashcards and a live AI round for your company.</span>
        </span>
        <Icon name="chevron" className="size-5 -rotate-90 text-slate-400" />
      </Link>

      {/* Mobile: one panel at a time */}
      <div className="mb-4 grid grid-cols-3 rounded-2xl bg-slate-200/50 p-1 lg:hidden print:hidden" role="tablist" aria-label="Resume sections">
        {(
          [
            ["edit", "Edit"],
            ["preview", "Preview"],
            ["ai", "AI review"],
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

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start print:block">
        <div className={`flex-col gap-4 print:hidden ${tab === "preview" ? "hidden lg:flex" : "flex"}`}>
          <div className={tab === "ai" ? "hidden lg:block" : ""}>
            <ResumeForm resume={resume} patch={patch} />
          </div>
          <div className={tab === "edit" ? "hidden lg:block" : ""}>
            <AiPanel
              state={state}
              disabled={empty}
              targetId={targetId}
              onTarget={setTargetId}
              onReview={review}
              onUseSummary={(s) => patch({ summary: s })}
              currentSummary={resume.summary}
            />
          </div>
        </div>

        <div className={`lg:sticky lg:top-10 print:static print:block ${tab === "preview" ? "block" : "hidden lg:block"}`}>
          <ResumeSheet resume={resume} />
        </div>
      </div>
    </>
  );
}

/* ---------- Form ---------- */

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  rows,
  autoComplete,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  rows?: number;
  autoComplete?: string;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-600">{label}</span>
      {rows ? (
        <textarea value={value} rows={rows} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${inputCls} resize-y`} />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          inputMode={type === "tel" ? "tel" : type === "email" ? "email" : undefined}
          className={inputCls}
        />
      )}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="glass rounded-3xl p-4">
      <legend className="float-left mb-3 w-full text-base font-semibold">{title}</legend>
      <div className="clear-both grid gap-3">{children}</div>
    </fieldset>
  );
}

function ResumeForm({ resume, patch }: { resume: Resume; patch: (p: Partial<Resume>) => void }) {
  const setEdu = (i: number, p: Partial<Resume["education"][number]>) =>
    patch({ education: resume.education.map((e, j) => (j === i ? { ...e, ...p } : e)) });
  const setProj = (i: number, p: Partial<Resume["projects"][number]>) =>
    patch({ projects: resume.projects.map((e, j) => (j === i ? { ...e, ...p } : e)) });

  return (
    <form className="grid gap-4" onSubmit={(e) => e.preventDefault()}>
      <Section title="About you">
        <Field label="Full name" value={resume.name} onChange={(v) => patch({ name: v })} autoComplete="name" />
        <Field label="Headline" value={resume.headline} onChange={(v) => patch({ headline: v })} placeholder="B.Tech CSE graduate · Java and SQL" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Phone" type="tel" value={resume.phone} onChange={(v) => patch({ phone: v })} autoComplete="tel" />
          <Field label="Email" type="email" value={resume.email} onChange={(v) => patch({ email: v })} autoComplete="email" />
          <Field label="City" value={resume.city} onChange={(v) => patch({ city: v })} autoComplete="address-level2" />
          <Field label="Link" value={resume.link} onChange={(v) => patch({ link: v })} placeholder="linkedin.com/in/you" />
        </div>
        <Field
          label="Summary"
          rows={4}
          value={resume.summary}
          onChange={(v) => patch({ summary: v })}
          placeholder="Two or three lines: who you are, your strongest skills, the role you want."
        />
        <Field label="Skills" rows={2} value={resume.skills} onChange={(v) => patch({ skills: v })} placeholder="Java, SQL, HTML, Communication" hint="Separate with commas." />
      </Section>

      <Section title="Education">
        {resume.education.map((e, i) => (
          <div key={i} className="grid gap-3 rounded-2xl bg-white/50 p-3">
            <Field label="Degree" value={e.degree} onChange={(v) => setEdu(i, { degree: v })} placeholder="B.Tech, Computer Science" />
            <Field label="College / University" value={e.school} onChange={(v) => setEdu(i, { school: v })} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Year" value={e.year} onChange={(v) => setEdu(i, { year: v })} placeholder="2026" />
              <Field label="Score" value={e.score} onChange={(v) => setEdu(i, { score: v })} placeholder="8.1 CGPA" />
            </div>
            {resume.education.length > 1 && (
              <RemoveButton onClick={() => patch({ education: resume.education.filter((_, j) => j !== i) })} />
            )}
          </div>
        ))}
        <AddButton label="Add education" onClick={() => patch({ education: [...resume.education, { degree: "", school: "", year: "", score: "" }] })} />
      </Section>

      <Section title="Projects">
        {resume.projects.map((p, i) => (
          <div key={i} className="grid gap-3 rounded-2xl bg-white/50 p-3">
            <Field label="Project title" value={p.title} onChange={(v) => setProj(i, { title: v })} />
            <Field
              label="What you built"
              rows={3}
              value={p.description}
              onChange={(v) => setProj(i, { description: v })}
              placeholder="What it does, the tools you used, your part, and one result."
              hint="One point per line."
            />
            {resume.projects.length > 1 && (
              <RemoveButton onClick={() => patch({ projects: resume.projects.filter((_, j) => j !== i) })} />
            )}
          </div>
        ))}
        <AddButton label="Add project" onClick={() => patch({ projects: [...resume.projects, { title: "", description: "" }] })} />
      </Section>

      <Section title="More (optional)">
        <Field label="Internships / experience" rows={3} value={resume.experience} onChange={(v) => patch({ experience: v })} hint="One point per line." />
        <Field label="Achievements / certifications" rows={3} value={resume.achievements} onChange={(v) => patch({ achievements: v })} hint="One point per line." />
      </Section>

      <p className="px-1 text-xs text-slate-400">Saved automatically on this device only.</p>
    </form>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`${btnGhost} w-full`}>
      <Icon name="plus" className="size-4" />
      {label}
    </button>
  );
}

function RemoveButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-9 items-center gap-1 justify-self-start text-sm font-medium text-slate-500 hover:text-red-600">
      <Icon name="x" className="size-4" />
      Remove
    </button>
  );
}

/* ---------- AI panel ---------- */

function AiPanel({
  state,
  disabled,
  targetId,
  onTarget,
  onReview,
  onUseSummary,
  currentSummary,
}: {
  state: ReviewState;
  disabled: boolean;
  targetId: string;
  onTarget: (id: string) => void;
  onReview: () => void;
  onUseSummary: (s: string) => void;
  currentSummary: string;
}) {
  return (
    <section aria-labelledby="ai-heading" className="glass rounded-3xl p-4">
      <h2 id="ai-heading" className="flex items-center gap-2 text-base font-semibold">
        <Icon name="sparkle" className="size-5 text-royal" />
        AI review
      </h2>
      <p className="mt-1 text-sm text-slate-500">Get a score and the exact fixes to make before you print.</p>

      <label className="mt-4 block">
        <span className="mb-1.5 block text-sm font-medium text-slate-600">Review for</span>
        <select value={targetId} onChange={(e) => onTarget(e.target.value)} className={inputCls}>
          <option value="">Any fresher role</option>
          {WALKINS.map((w) => (
            <option key={w.id} value={w.id}>
              {w.role} · {w.company}
            </option>
          ))}
        </select>
      </label>

      <button type="button" onClick={onReview} disabled={disabled || state.status === "loading"} className={`${btnPrimary} mt-3 w-full`}>
        <Icon name="sparkle" className="size-4" />
        {state.status === "loading" ? "Reviewing…" : state.status === "done" ? "Review again" : "Review my resume"}
      </button>
      {disabled && <p className="mt-2 text-xs text-slate-400">Add your name, summary or skills first.</p>}
      <p className="mt-2 text-xs text-slate-400">Your resume is sent to the AI service only when you tap review.</p>

      <div aria-live="polite">
        {state.status === "done" && (
          <div className="mt-5 grid gap-4 border-t border-slate-200/70 pt-4">
            {state.note && <p className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{state.note}</p>}

            <div className="flex items-center gap-4">
              <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-royal/10 text-xl font-bold text-royal">
                {state.review.score}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  {state.source === "ai" ? "AI score" : "Basic score"} out of 100
                </p>
                <p className="mt-0.5 text-sm font-medium">{state.review.verdict}</p>
              </div>
            </div>

            {state.review.fixes.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold">Fix these</h3>
                <ul className="grid gap-2">
                  {state.review.fixes.map((f, i) => (
                    <li key={i} className="rounded-2xl bg-white/60 p-3">
                      <p className="flex items-center gap-2 text-sm font-semibold">
                        <span
                          className={`size-2 shrink-0 rounded-full ${
                            f.priority === "high" ? "bg-red-500" : f.priority === "medium" ? "bg-amber-500" : "bg-slate-300"
                          }`}
                        />
                        {f.title}
                        <span className="sr-only"> ({f.priority} priority)</span>
                      </p>
                      <p className="mt-1 text-sm text-slate-600">{f.detail}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {state.review.missingKeywords.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold">This role asks for</h3>
                <p className="flex flex-wrap gap-1.5">
                  {state.review.missingKeywords.map((k) => (
                    <span key={k} className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                      {k}
                    </span>
                  ))}
                </p>
                <p className="mt-1.5 text-xs text-slate-400">Add these only if you genuinely have them.</p>
              </div>
            )}

            {state.review.improvedSummary && (
              <div>
                <h3 className="mb-2 text-sm font-semibold">Suggested summary</h3>
                <p className="rounded-2xl bg-white/60 p-3 text-sm text-slate-700">{state.review.improvedSummary}</p>
                <button
                  type="button"
                  disabled={currentSummary === state.review.improvedSummary}
                  onClick={() => onUseSummary(state.review.improvedSummary)}
                  className={`${btnGhost} mt-2 w-full`}
                >
                  <Icon name="check" className="size-4" />
                  {currentSummary === state.review.improvedSummary ? "Summary applied" : "Use this summary"}
                </button>
              </div>
            )}

            {state.review.strengths.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold">Working well</h3>
                <ul className="grid gap-1 text-sm text-slate-600">
                  {state.review.strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Icon name="check" className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- Printable sheet ---------- */

function SheetSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4 break-inside-avoid">
      <h3 className="border-b border-slate-200 pb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-royal print:text-black">{title}</h3>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Bullets({ text }: { text: string }) {
  const lines = splitLines(text);
  if (lines.length <= 1) return <p>{lines[0]}</p>;
  return (
    <ul className="list-disc pl-4">
      {lines.map((l, i) => (
        <li key={i}>{l}</li>
      ))}
    </ul>
  );
}

function ResumeSheet({ resume: r }: { resume: Resume }) {
  if (isResumeEmpty(r)) {
    return (
      <div className="glass rounded-3xl px-6 py-12 text-center print:hidden">
        <p className="font-semibold">Your resume appears here</p>
        <p className="mx-auto mt-1 max-w-xs text-sm text-slate-500">Fill in the form and it lays itself out on one clean A4 page.</p>
      </div>
    );
  }

  const contact = [r.phone, r.email, r.city, r.link].map((x) => x.trim()).filter(Boolean);
  const skills = splitList(r.skills);
  const education = r.education.filter((e) => e.degree.trim() || e.school.trim());
  const projects = r.projects.filter((p) => p.title.trim() || p.description.trim());

  return (
    <article
      aria-label="Resume preview"
      className="rounded-3xl border border-white/60 bg-white p-6 text-[13px] leading-relaxed text-slate-800 shadow-[0_8px_30px_rgb(0,0,0,0.06)] print:rounded-none print:border-0 print:p-0 print:text-[11pt] print:text-black print:shadow-none"
    >
      <header>
        <h2 className="text-2xl font-bold leading-tight tracking-tight text-ink print:text-black">{r.name || "Your name"}</h2>
        {r.headline && <p className="mt-0.5 font-medium text-slate-600 print:text-black">{r.headline}</p>}
        {contact.length > 0 && <p className="mt-1.5 break-words text-slate-500 print:text-black">{contact.join("  ·  ")}</p>}
      </header>

      {r.summary.trim() && (
        <SheetSection title="Summary">
          <p>{r.summary.trim()}</p>
        </SheetSection>
      )}

      {skills.length > 0 && (
        <SheetSection title="Skills">
          <p>{skills.join(" · ")}</p>
        </SheetSection>
      )}

      {education.length > 0 && (
        <SheetSection title="Education">
          <ul className="grid gap-1.5">
            {education.map((e, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3">
                <span>
                  <span className="font-semibold">{e.degree}</span>
                  {e.school && <span>, {e.school}</span>}
                  {e.score && <span className="text-slate-500 print:text-black"> · {e.score}</span>}
                </span>
                {e.year && <span className="shrink-0 text-slate-500 print:text-black">{e.year}</span>}
              </li>
            ))}
          </ul>
        </SheetSection>
      )}

      {projects.length > 0 && (
        <SheetSection title="Projects">
          <div className="grid gap-2.5">
            {projects.map((p, i) => (
              <div key={i} className="break-inside-avoid">
                <p className="font-semibold">{p.title}</p>
                <Bullets text={p.description} />
              </div>
            ))}
          </div>
        </SheetSection>
      )}

      {r.experience.trim() && (
        <SheetSection title="Experience">
          <Bullets text={r.experience} />
        </SheetSection>
      )}

      {r.achievements.trim() && (
        <SheetSection title="Achievements">
          <Bullets text={r.achievements} />
        </SheetSection>
      )}
    </article>
  );
}
