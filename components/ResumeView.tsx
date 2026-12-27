"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { STREAMS, streamOf } from "@/lib/streams";
import { useWalkins } from "@/lib/walkins";
import { KEYS, useConsent, useOnline, useStored } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { ResumeReadError, foundFields, parseResume, pdfLines } from "@/lib/resumeparse";
import { EMPTY_RESUME, basicReview, isResumeEmpty, splitList } from "@/lib/review";
import { SAMPLE_RESUME, THEMES, isTemplate, themeOf, type TemplateKey, type Theme } from "@/lib/resumethemes";
import type { Resume, Review, ReviewTarget } from "@/lib/types";
import { useAuth } from "./Auth";
import { Icon } from "./icons";
import { PrintPack } from "./PrintPack";
import { FullPage, Lock, ResumePaper, ThemeGallery, type ThemeAccess } from "./ResumeThemes";
import { headerActions, helpSheet, useHeaderNote } from "@/lib/signals";
import { DataNote, PageHeader, Tabs, btnGhost, btnPrimary, inputCls } from "./ui";

type Tab = "edit" | "ai" | "preview" | "bundle";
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
  const t = useT();
  const WALKINS = useWalkins("all");
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [storedTemplate, setTemplate] = useStored<string>(KEYS.template, "classic");
  const template: TemplateKey = isTemplate(storedTemplate) ? storedTemplate : "classic";
  const theme = themeOf(template);
  const premium = theme.premium;
  const [full, setFull] = useState(false);
  // Where no accounts backend is connected there is nothing to charge against, so every template is open.
  const accounts = auth.status === "user" || auth.status === "anon";
  const hasPass = Boolean(auth.user?.pass);

  // A link such as /resume?drive=w13 opens with that drive as the review target.
  useEffect(() => {
    const drive = new URLSearchParams(window.location.search).get("drive");
    if (drive) {
      setTargetId(drive);
      setTab("ai");
    }
    if (window.location.hash === "#print-pack" || new URLSearchParams(window.location.search).get("tab") === "pack") setTab("bundle");
  }, []);
  useEffect(() => {
    const iconBtn = "flex size-10 shrink-0 items-center justify-center rounded-full text-slate-700 hover:bg-slate-100";
    const share = () => {
      const data = { title: "Valky Resume Studio", text: "Build a print-ready resume pack for walk-in interviews on Valky.", url: location.origin + "/resume-studio" };
      if (navigator.share) void navigator.share(data).catch(() => {});
      else void navigator.clipboard?.writeText(data.url).catch(() => {});
    };
    headerActions.set(
      <>
        <button type="button" data-testid="resume-share" aria-label="Share" title="Share" onClick={share} className={iconBtn}>
          <Icon name="share" />
        </button>
        <button type="button" data-testid="resume-more" aria-label="More: how Valky works" title="How it works" onClick={() => helpSheet.set("guide")} className={iconBtn}>
          <Icon name="more" />
        </button>
      </>,
    );
    return () => headerActions.set(null);
  }, []);
  useHeaderNote(tab === "bundle" ? "Print-ready bundle" : tab === "ai" ? "Fix it for the role" : tab === "preview" ? "ATS-friendly layouts" : "Upload or build your resume");

  // The Classic template always prints free. A premium template costs one credit, or nothing with the Placement Pass.
  const [made, setMade] = useState<string | null>(null);
  const deliver = async (how: "pdf" | "print") => {
    if (how === "print") return window.print();
    try {
      const { buildResumePdf, resumeFileName, saveBytes } = await import("@/lib/resumepdf");
      const { bytes, pages } = await buildResumePdf(resume, template);
      saveBytes(bytes, resumeFileName(resume));
      setMade(`${resumeFileName(resume)} downloaded · ${pages} ${pages === 1 ? "page" : "pages"} · made on this phone, nothing uploaded.`);
    } catch {
      setDownloadError("Could not build the PDF on this device. Use Print instead and choose “Save as PDF”.");
    }
  };
  const download = async (how: "pdf" | "print" = "pdf") => {
    setDownloadError(null);
    setMade(null);
    if (!premium || !accounts || hasPass) return deliver(how);
    if (auth.status === "anon") return auth.openAuth();
    if (auth.credits < 1) return auth.openUpgrade();
    const res = await fetch("/api/credits/use", { method: "POST" }).catch(() => null);
    if (res?.status === 402) return auth.openUpgrade();
    if (!res?.ok) return setDownloadError("Could not use a credit. Check your connection and try again.");
    await auth.refresh();
    await deliver(how);
  };

  const patch = (p: Partial<Resume>) => setResume((r) => ({ ...EMPTY_RESUME, ...r, ...p }));
  const empty = isResumeEmpty(resume);

  const target: ReviewTarget | null = (() => {
    const w = WALKINS.find((x) => x.id === targetId);
    return w ? { role: w.role, company: w.company, skills: w.skills } : null;
  })();

  const review = async () => {
    const fallback = (note: string) => setState({ status: "done", review: basicReview(resume, target), source: "basic", note });

    if (!consent.granted) {
      return fallback("AI review needs your privacy consent. Turn it on in Profile > Account & Privacy. Showing Valky's built-in checks.");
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
          ? "These are Valky's built-in checks."
          : `${err?.message ?? "AI review is unavailable."} Showing Valky's built-in checks instead.`,
      );
    } catch {
      fallback("Could not reach the AI service. Showing Valky's built-in checks instead.");
    }
  };

  // What each theme costs this person right now. A locked theme can still be previewed in full.
  const access = (tp: Theme): ThemeAccess => {
    const locked = tp.premium && accounts && !hasPass;
    return { locked, chip: !tp.premium ? "Free" : locked ? "₹29" : hasPass ? "Pass" : "Open" };
  };
  const locked = access(theme).locked;
  // Until the student has typed their own details, the previews show a sample so every theme can be judged.
  const shown = empty ? SAMPLE_RESUME : resume;

  const printNote = !premium
    ? "Classic prints free."
    : !accounts
      ? "All templates are open in this demo."
      : hasPass
        ? "Included in your Placement Pass."
        : auth.status === "user"
          ? `Uses 1 credit · ${auth.credits} left`
          : "Sign in to print this template.";

  return (
    <>
      <h1 className="sr-only">{t("Resume Studio")}</h1>
      <Tabs
        label="Resume sections"
        value={tab}
        onChange={setTab}
        tabs={[
          ["edit", "Edit"],
          ["ai", "ATS Fixes"],
          ["preview", "Templates"],
          ["bundle", "Print Pack"],
        ]}
      />

      {tab === "edit" && (
        <div className="print:hidden">
          <PdfImport empty={empty} onUse={patch} />
          <ResumeForm resume={resume} patch={patch} />
        </div>
      )}

      {tab === "ai" && (
        <div className="print:hidden">
          <AiPanel state={state} disabled={empty} targetId={targetId} onTarget={setTargetId} onReview={review} onUseSummary={(s) => patch({ summary: s })} currentSummary={resume.summary} />
          <Link href={targetId ? `/prep?drive=${targetId}` : "/prep"} className={`${btnGhost} mt-3 w-full`}>
            <Icon name="mic" className="size-4" />
            Open Pocket Coach
          </Link>
        </div>
      )}

      {/* The sheet stays mounted for printing whichever tab is open. */}
      <div className={tab === "preview" ? "" : "hidden print:block"}>
        <div className="card mb-3 rounded-2xl p-3.5 print:hidden">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold">Resume themes</h2>
            <p className="text-[11px] font-medium text-slate-600">{THEMES.length} themes · swipe →</p>
          </div>
          <p className="mt-0.5 text-xs text-slate-600">{empty ? "Shown with a sample resume. Fill in Edit to see your own." : "Each one is your own resume. Tap to see it large below."}</p>
          <ThemeGallery resume={shown} template={template} onPick={setTemplate} access={access} />
          <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
            <button type="button" onClick={() => download("pdf")} disabled={empty} className={btnPrimary}>
              <Icon name="download" className="size-4" />
              Download PDF
            </button>
            <button type="button" onClick={() => download("print")} disabled={empty} className={btnGhost}>
              <Icon name="printer" className="size-4" />
              Print
            </button>
          </div>
          {made && (
            <p role="status" data-testid="pdf-made" className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              {made}
            </p>
          )}
          <p className="mt-1.5 text-center text-xs text-slate-600">
            {printNote}
            {premium && accounts && !hasPass && (
              <>
                {" "}
                <button type="button" onClick={auth.status === "user" ? auth.openUpgrade : auth.openAuth} className="font-semibold text-royal">
                  ₹29 single · ₹99 Placement Pass
                </button>
              </>
            )}
          </p>
          {downloadError && (
            <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {downloadError}
            </p>
          )}
        </div>
        <div className="mb-2 flex items-center gap-2 print:hidden">
          <p className="min-w-0 flex-1 line-clamp-2 break-words text-sm font-bold">
            {theme.label}
            <span className="ml-1.5 text-xs font-medium text-slate-600">{theme.ats ? "single column · ATS-friendly" : "side-by-side · best handed over in person"}</span>
          </p>
          <button type="button" onClick={() => setFull(true)} className={`${btnGhost} min-h-9 shrink-0 px-3 text-[13px]`}>
            <Icon name="search" className="size-4" />
            Full page
          </button>
        </div>
        {locked && (
          <div data-testid="theme-unlock" className="card mb-2 rounded-2xl p-3 print:hidden">
            <p className="flex items-center gap-2 text-sm font-bold">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                <Lock className="size-4" />
              </span>
              {theme.label} is a preview until you unlock it
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {auth.status === "user"
                ? `Download it with 1 credit (you have ${auth.credits}), or get every theme with the ₹99 Placement Pass.`
                : "Sign in to download it with a credit (₹29 each), or get every theme with the ₹99 Placement Pass."}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => download("pdf")} disabled={empty} className={`${btnGhost} min-h-10 text-[13px]`}>
                {auth.status === "user" ? (auth.credits > 0 ? "Use 1 credit" : "1 download · ₹29") : "Sign in"}
              </button>
              <button type="button" onClick={auth.status === "user" ? auth.openUpgrade : auth.openAuth} className={`${btnPrimary} min-h-10 text-[13px]`}>
                All themes · ₹99
              </button>
            </div>
            {auth.status === "user" && !auth.paymentsReady && (
              <p role="note" data-testid="pro-soon" className="mt-2 rounded-lg bg-tint px-3 py-2 text-xs font-medium text-royal">
                Pro templates unlocking soon — use your free credit now.
              </p>
            )}
          </div>
        )}
        <>
          {/* A sample page is only ever a preview: it never prints. */}
          <ResumePaper resume={shown} template={template} watermark={locked || empty} printable={!empty} />
        </>
        {full && <FullPage resume={shown} template={template} watermark={locked || empty} title={theme.label} onClose={() => setFull(false)} />}
      </div>

      {tab === "bundle" && (
        <div className="print:hidden">
          <PrintPack />
        </div>
      )}
    </>
  );
}

/** Reads a resume PDF on this device and fills the form from it. Nothing is uploaded. */
function PdfImport({ empty, onUse }: { empty: boolean; onUse: (p: Partial<Resume>) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  /** What was read, waiting for the user to confirm replacing what they already typed. */
  const [pending, setPending] = useState<Partial<Resume> | null>(null);

  // Only fields the PDF actually had are written, so nothing typed by hand is blanked.
  const apply = (p: Partial<Resume>) => {
    const filled = Object.fromEntries(Object.entries(p).filter(([, v]) => (Array.isArray(v) ? v.length > 0 : Boolean(v)))) as Partial<Resume>;
    onUse(filled);
    setPending(null);
    setNote(`Filled in: ${foundFields(p).join(", ")}. Check every field below; PDF layouts vary.`);
  };

  const read = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setNote(null);
    setPending(null);
    setBusy(true);
    try {
      const parsed = parseResume(await pdfLines(file));
      if (foundFields(parsed).length === 0) setError("Could not recognise any resume sections in this PDF. Type your details in the form instead.");
      else if (empty) apply(parsed);
      else setPending(parsed);
    } catch (e) {
      setError(e instanceof ResumeReadError ? e.message : "Could not read this PDF on this device. Type your details in the form instead.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="card mb-3 rounded-xl p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold">Have a resume already?</h2>
          <p className="text-[13px] text-slate-600">Upload the PDF and Valky fills the form.</p>
          <DataNote where="device" className="mt-1.5">The PDF is opened and read inside this browser. The file is never uploaded.</DataNote>
        </div>
        <input ref={input} type="file" accept="application/pdf,.pdf" className="sr-only" aria-label="Resume PDF" onChange={(e) => void read(e.target.files?.[0])} />
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className={btnPrimary}>
          <Icon name="file" className="size-4" />
          {busy ? "Reading…" : "Upload PDF"}
        </button>
      </div>
      {pending && (
        <div role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Found: {foundFields(pending).join(", ")}. Replace those parts of what you have typed?
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => apply(pending)} className={`${btnGhost} min-h-9`}>
              Replace
            </button>
            <button type="button" onClick={() => setPending(null)} className={`${btnGhost} min-h-9`}>
              Keep mine
            </button>
          </div>
        </div>
      )}
      {note && (
        <p role="status" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {note}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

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
      {hint && <span className="mt-1 block text-xs text-slate-600">{hint}</span>}
    </label>
  );
}

/** Sections share a name, so opening one closes the others and the form never becomes one long page. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details name="resume-section" open={title === "About you"} className="card group rounded-2xl">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-3.5 text-sm font-bold [&::-webkit-details-marker]:hidden">
        {title}
        <Icon name="chevron" className="size-4 text-slate-600 transition-transform group-open:rotate-180" />
      </summary>
      <div className="grid gap-3 px-3.5 pb-3.5">{children}</div>
    </details>
  );
}

function ResumeForm({ resume, patch }: { resume: Resume; patch: (p: Partial<Resume>) => void }) {
  const setEdu = (i: number, p: Partial<Resume["education"][number]>) =>
    patch({ education: resume.education.map((e, j) => (j === i ? { ...e, ...p } : e)) });
  const setProj = (i: number, p: Partial<Resume["projects"][number]>) =>
    patch({ projects: resume.projects.map((e, j) => (j === i ? { ...e, ...p } : e)) });

  return (
    <form className="grid gap-2" onSubmit={(e) => e.preventDefault()}>
      <Section title="About you">
        <Field label="Full name" value={resume.name} onChange={(v) => patch({ name: v })} autoComplete="name" />
        <Field label="Headline" value={resume.headline} onChange={(v) => patch({ headline: v })} placeholder="B.Tech CSE graduate · Java and SQL" />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone" type="tel" value={resume.phone} onChange={(v) => patch({ phone: v })} autoComplete="tel" />
          <Field label="Email" type="email" value={resume.email} onChange={(v) => patch({ email: v })} autoComplete="email" />
          <Field label="City" value={resume.city} onChange={(v) => patch({ city: v })} autoComplete="address-level2" />
          <Field label="Link" value={resume.link} onChange={(v) => patch({ link: v })} placeholder="linkedin.com/in/you" />
        </div>
      </Section>

      <Section title="Summary & skills">
        <Field
          label="Summary"
          rows={4}
          value={resume.summary}
          onChange={(v) => patch({ summary: v })}
          placeholder="Two or three lines: who you are, your strongest skills, the role you want."
        />
        <Field label="Skills" rows={2} value={resume.skills} onChange={(v) => patch({ skills: v })} placeholder="Java, SQL, HTML, Communication" hint="Separate with commas." />
        <StreamStarter resume={resume} patch={patch} />
      </Section>

      <Section title="Education">
        {resume.education.map((e, i) => (
          <div key={i} className="grid gap-3 rounded-2xl bg-white p-3">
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
          <div key={i} className="grid gap-3 rounded-2xl bg-white p-3">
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

      <p className="px-1 text-xs text-slate-600">Saved automatically on this device only.</p>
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
    <button type="button" onClick={onClick} className="inline-flex min-h-9 items-center gap-1 justify-self-start text-sm font-medium text-slate-600 hover:text-red-600">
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
  const WALKINS = useWalkins();
  return (
    <section aria-labelledby="ai-heading" className="card rounded-xl p-4">
      <h2 id="ai-heading" className="flex items-center gap-2 text-base font-semibold">
        <Icon name="sparkle" className="size-5 text-royal" />
        AI review
      </h2>
      <p className="mt-1 text-sm text-slate-600">Get a score and the exact fixes to make before you print.</p>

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
      {disabled && <p className="mt-2 text-xs text-slate-600">Add your name, summary or skills first.</p>}
      <DataNote where="cloud" className="mt-2">Tapping Review sends your resume text over the internet to Anthropic&rsquo;s Claude, and only then. It needs your privacy consent. Up to 3 AI reviews a day.</DataNote>
      <DataNote where="device" className="mt-1.5">The built-in ATS checks and the match score are worked out here and send nothing.</DataNote>

      <div aria-live="polite">
        {state.status === "done" && (
          <div className="mt-5 grid gap-4 border-t border-line pt-4">
            {state.note && <p className="rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{state.note}</p>}

            <div className="flex items-center gap-4">
              <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-tint text-xl font-bold text-royal">
                {state.review.score}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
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
                    <li key={i} className="rounded-2xl bg-slate-50 p-3">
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
                <p className="mt-1.5 text-xs text-slate-600">Add these only if you genuinely have them.</p>
              </div>
            )}

            {state.review.improvedSummary && (
              <div>
                <h3 className="mb-2 text-sm font-semibold">Suggested summary</h3>
                <p className="rounded-2xl bg-slate-50 p-3 text-sm text-slate-700">{state.review.improvedSummary}</p>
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
                      <Icon name="check" className="mt-0.5 size-4 shrink-0 text-verified-ink" />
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

/* ---------- Stream template ---------- */

/** One-tap starting point for the student's field: a headline, a summary to edit, and skills to add if they have them. */
function StreamStarter({ resume, patch }: { resume: Resume; patch: (p: Partial<Resume>) => void }) {
  const [streamKey, setStreamKey] = useStored<string>(KEYS.stream, "");
  const stream = streamOf(streamKey);
  const have = splitList(resume.skills);
  const missing = stream ? stream.skills.filter((s) => !have.some((h) => h.toLowerCase() === s.toLowerCase())) : [];
  const chip = "min-h-9 rounded-full px-3 text-[13px] font-medium transition active:scale-[0.97]";

  return (
    <div className="rounded-2xl bg-tint p-3 print:hidden">
      <p className="text-xs font-semibold uppercase tracking-wide text-royal">Stream template</p>
      <div role="group" aria-label="Your stream" className="mt-2 flex flex-wrap gap-1.5">
        {STREAMS.map((s) => (
          <button key={s.key} type="button" aria-pressed={s.key === streamKey} onClick={() => setStreamKey(s.key === streamKey ? "" : s.key)} className={`${chip} ${s.key === streamKey ? "bg-ink text-white" : "bg-white text-slate-700"}`}>
            {s.label}
          </button>
        ))}
      </div>
      {stream && (
        <>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={() => patch({ headline: stream.headline })} disabled={resume.headline.trim() === stream.headline} className={`${btnGhost} min-h-10 text-[13px]`}>
              Use headline: {stream.headline}
            </button>
            <button type="button" onClick={() => patch({ summary: stream.summary })} disabled={resume.summary.trim() !== ""} className={`${btnGhost} min-h-10 text-[13px]`}>
              {resume.summary.trim() ? "Summary already written" : "Start my summary from a template"}
            </button>
          </div>
          {missing.length > 0 && (
            <>
              <p className="mt-3 text-xs text-slate-600">Panels in this stream look for these. Tap only the ones you really have:</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {missing.map((s) => (
                  <button key={s} type="button" onClick={() => patch({ skills: [...have, s].join(", ") })} className={`${chip} border border-line bg-white text-slate-700`}>
                    + {s}
                  </button>
                ))}
              </div>
            </>
          )}
          <p className="mt-2 text-xs text-slate-600">Replace the [bracketed] parts of the summary with your own details before printing.</p>
        </>
      )}
    </div>
  );
}
