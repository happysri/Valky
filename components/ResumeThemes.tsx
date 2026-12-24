"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { isResumeEmpty, splitLines, splitList } from "@/lib/review";
import { THEMES, themeOf, type TemplateKey, type Theme } from "@/lib/resumethemes";
import type { Resume } from "@/lib/types";
import { Icon } from "./icons";

/**
 * The resume, drawn as an A4 page in each theme. The page is laid out at a fixed width
 * and scaled to fit, so the small gallery previews, the large preview and the print-out
 * are the same page and match the PDF from lib/resumepdf.ts.
 */

/** The page's layout width in CSS pixels; A4 is 595.28pt wide, so 1pt is about 1.14px here. */
export const PAGE_W = 680;
const PAGE_H = Math.round(PAGE_W * (841.89 / 595.28));

type Digest = {
  name: string;
  headline: string;
  contact: string[];
  summary: string;
  skills: string[];
  education: Resume["education"];
  projects: Resume["projects"];
  experience: string;
  achievements: string;
};

const digest = (r: Resume): Digest => ({
  name: r.name.trim() || "Your name",
  headline: r.headline.trim(),
  contact: [r.phone, r.email, r.city, r.link].map((x) => x.trim()).filter(Boolean),
  summary: r.summary.trim(),
  skills: splitList(r.skills),
  education: r.education.filter((e) => e.degree.trim() || e.school.trim()),
  projects: r.projects.filter((p) => p.title.trim() || p.description.trim()),
  experience: r.experience.trim(),
  achievements: r.achievements.trim(),
});

type SecC = (p: { title: string; children: ReactNode }) => ReactNode;
type BlockOpts = {
  /** How the skills are set: on one line, one per line, or as tags. */
  skills: "line" | "comma" | "list" | "tags";
  /** Year and score under the degree instead of beside it (narrow columns, centred pages). */
  stacked?: boolean;
  /** Coloured bullet dots. */
  dots?: boolean;
  profile?: boolean;
  tight?: boolean;
  muted?: string;
};

function Bullets({ text, dots }: { text: string; dots?: boolean }) {
  const lines = splitLines(text);
  if (lines.length <= 1) return <p>{lines[0]}</p>;
  return (
    <ul className={`list-disc pl-4 ${dots ? "marker:text-[var(--acc)]" : ""}`}>
      {lines.map((l, i) => (
        <li key={i}>{l}</li>
      ))}
    </ul>
  );
}

/** The six sections, each wrapped in the theme's own section heading. */
function blocks(d: Digest, Sec: SecC, o: BlockOpts) {
  const muted = o.muted ?? "text-slate-600 print:text-black";
  return {
    summary: d.summary ? (
      <Sec title={o.profile ? "Profile" : "Summary"}>
        <p>{d.summary}</p>
      </Sec>
    ) : null,
    skills:
      d.skills.length > 0 ? (
        <Sec title="Skills">
          {o.skills === "list" ? (
            <ul>
              {d.skills.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          ) : o.skills === "tags" ? (
            <p className="flex flex-wrap gap-[6px] pt-[3px]">
              {d.skills.map((s) => (
                <span key={s} className="px-[7px] py-[3px] text-[11.2px] font-bold leading-none text-[var(--acc)]" style={{ background: "color-mix(in srgb, var(--acc) 10%, white)" }}>
                  {s}
                </span>
              ))}
            </p>
          ) : (
            <p>{d.skills.join(o.skills === "comma" ? ", " : " · ")}</p>
          )}
        </Sec>
      ) : null,
    education:
      d.education.length > 0 ? (
        <Sec title="Education">
          <ul className={o.tight ? "grid gap-0.5" : "grid gap-1.5"}>
            {d.education.map((e, i) =>
              o.stacked ? (
                <li key={i}>
                  <span className="block font-semibold">{e.degree || e.school}</span>
                  {e.degree && e.school && <span className="block">{e.school}</span>}
                  {(e.year || e.score) && <span className={`block ${muted}`}>{[e.year, e.score].filter(Boolean).join(" · ")}</span>}
                </li>
              ) : (
                <li key={i} className="flex items-baseline justify-between gap-3">
                  <span>
                    <span className="font-semibold">{e.degree}</span>
                    {e.school && <span>{e.degree ? ", " : ""}{e.school}</span>}
                    {e.score && <span className={muted}> · {e.score}</span>}
                  </span>
                  {e.year && <span className={`shrink-0 ${muted}`}>{e.year}</span>}
                </li>
              ),
            )}
          </ul>
        </Sec>
      ) : null,
    projects:
      d.projects.length > 0 ? (
        <Sec title="Projects">
          <div className={o.tight ? "grid gap-1" : "grid gap-2.5"}>
            {d.projects.map((p, i) => (
              <div key={i} className="break-inside-avoid">
                <p className="font-semibold">{p.title}</p>
                <Bullets text={p.description} dots={o.dots} />
              </div>
            ))}
          </div>
        </Sec>
      ) : null,
    experience: d.experience ? (
      <Sec title="Experience">
        <Bullets text={d.experience} dots={o.dots} />
      </Sec>
    ) : null,
    achievements: d.achievements ? (
      <Sec title="Achievements">
        <Bullets text={d.achievements} dots={o.dots} />
      </Sec>
    ) : null,
  };
}

/* ---------- The four original single-column themes ---------- */

const SHEET: Record<"classic" | "modern" | "compact" | "formal", { article: string; pad: string; header: string; name: string; heading: string; section: string }> = {
  classic: {
    article: "text-[13px] leading-relaxed print:text-[11pt]",
    pad: "p-[55px]",
    header: "",
    name: "text-2xl font-bold tracking-tight text-ink",
    heading: "border-b border-slate-200 pb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-royal",
    section: "mt-4",
  },
  modern: {
    article: "text-[13px] leading-relaxed print:text-[11pt]",
    pad: "p-[55px]",
    header: "border-b-2 border-royal pb-3 print:border-black",
    name: "text-3xl font-extrabold tracking-tight text-royal",
    heading: "border-l-4 border-royal pl-2 text-sm font-bold text-ink print:border-black",
    section: "mt-5",
  },
  compact: {
    article: "text-[12px] leading-snug print:text-[10pt]",
    pad: "p-[43px]",
    header: "",
    name: "text-xl font-bold text-ink",
    heading: "border-b border-slate-400 text-[10.5px] font-bold uppercase tracking-wide text-ink",
    section: "mt-2.5",
  },
  formal: {
    article: "font-serif text-[13px] leading-relaxed print:text-[11pt]",
    pad: "p-[62px]",
    header: "text-center",
    name: "text-2xl font-bold uppercase tracking-wide text-ink",
    heading: "border-y border-slate-400 py-0.5 text-center text-[11px] font-bold uppercase tracking-[0.18em] text-ink",
    section: "mt-4",
  },
};

function Original({ d, template }: { d: Digest; template: "classic" | "modern" | "compact" | "formal" }) {
  const style = SHEET[template];
  const Sec: SecC = ({ title, children }) => (
    <section className={`${style.section} break-inside-avoid`}>
      <h3 className={`${style.heading} print:text-black`}>{title}</h3>
      <div className="mt-1.5">{children}</div>
    </section>
  );
  const b = blocks(d, Sec, { skills: template === "compact" ? "comma" : "line", tight: template === "compact" });
  return (
    <div className={`${style.article} ${style.pad} print:p-0`}>
      <header className={style.header}>
        <h2 className={`leading-tight print:text-black ${style.name}`}>{d.name}</h2>
        {d.headline && <p className="mt-0.5 font-medium text-slate-600 print:text-black">{d.headline}</p>}
        {d.contact.length > 0 && <p className="mt-1 break-words text-slate-600 print:text-black">{d.contact.join("  ·  ")}</p>}
      </header>
      {b.summary}
      {b.skills}
      {b.education}
      {b.projects}
      {b.experience}
      {b.achievements}
    </div>
  );
}

/* ---------- The six newer themes ---------- */

const capsHead = "text-[11.4px] font-bold uppercase tracking-[0.08em]";
const lineOf = (amount: number) => ({ borderColor: `color-mix(in srgb, var(--acc) ${amount}%, white)` });

function Sidebar({ d }: { d: Digest }) {
  const Dark: SecC = ({ title, children }) => (
    <section className="mt-[15px] first:mt-0">
      <h3 className={`${capsHead} border-b border-white/45 pb-[3px] text-white`}>{title}</h3>
      <div className="mt-[5px]">{children}</div>
    </section>
  );
  const Main: SecC = ({ title, children }) => (
    <section className="mt-[15px] break-inside-avoid">
      <h3 className={`${capsHead} border-b pb-[3px] text-[var(--acc)]`} style={lineOf(55)}>
        {title}
      </h3>
      <div className="mt-[5px]">{children}</div>
    </section>
  );
  const side = blocks(d, Dark, { skills: "list", stacked: true, muted: "text-white/75" });
  const main = blocks(d, Main, { skills: "line", profile: true });
  return (
    <div className="flex flex-1 text-[11.4px] leading-[1.42]">
      <aside className="w-[217px] shrink-0 bg-[var(--acc)] px-[25px] pb-[40px] pt-[36px] text-white">
        {d.contact.length > 0 && (
          <Dark title="Contact">
            <ul className="text-[10.8px]">
              {d.contact.map((c) => (
                <li key={c} className="break-all">
                  {c}
                </li>
              ))}
            </ul>
          </Dark>
        )}
        {side.skills}
        {side.education}
      </aside>
      <div className="min-w-0 flex-1 pb-[46px] pl-[32px] pr-[46px] pt-[46px]">
        <h2 className="text-[27.4px] font-bold leading-[1.25] text-[var(--acc)]">{d.name}</h2>
        {d.headline && <p className="text-[13.1px] text-slate-700">{d.headline}</p>}
        {main.summary}
        {main.projects}
        {main.experience}
        {main.achievements}
      </div>
    </div>
  );
}

function Banner({ d }: { d: Digest }) {
  const Sec: SecC = ({ title, children }) => (
    <section className="mt-[14px] break-inside-avoid">
      <h3 className={`${capsHead} border-b pb-[3px] text-[12px] text-[var(--acc)]`} style={lineOf(55)}>
        {title}
      </h3>
      <div className="mt-[5px]">{children}</div>
    </section>
  );
  const b = blocks(d, Sec, { skills: "line", profile: true });
  return (
    <div className="text-[12px] leading-[1.42]">
      <header className="bg-[var(--acc)] px-[55px] pb-[18px] pt-[36px] text-white">
        <h2 className="text-[28.5px] font-bold leading-[1.3]">{d.name}</h2>
        {d.headline && <p className="text-[13.7px] text-white/85">{d.headline}</p>}
        {d.contact.length > 0 && <p className="mt-[2px] break-words text-[11.4px] text-white/90">{d.contact.join("  |  ")}</p>}
      </header>
      <div className="px-[55px] pb-[55px]">
        {b.summary}
        {b.skills}
        {b.education}
        {b.projects}
        {b.experience}
        {b.achievements}
      </div>
    </div>
  );
}

function Duo({ d }: { d: Digest }) {
  const Sec: SecC = ({ title, children }) => (
    <section className="mt-[13px] break-inside-avoid">
      <h3 className="border-b pb-[3px] text-[11.2px] font-bold uppercase tracking-[0.08em] text-[var(--acc)]" style={lineOf(55)}>
        {title}
      </h3>
      <div className="mt-[5px]">{children}</div>
    </section>
  );
  const left = blocks(d, Sec, { skills: "list", stacked: true });
  const right = blocks(d, Sec, { skills: "line", profile: true });
  return (
    <div className="p-[48px] text-[11.2px] leading-[1.4]">
      <header className="border-b-2 border-[var(--acc)] pb-[9px]">
        <h2 className="text-[26.3px] font-bold leading-[1.3] text-[var(--acc)]">{d.name}</h2>
        {d.headline && <p className="text-[12.9px] text-slate-700">{d.headline}</p>}
        {d.contact.length > 0 && <p className="break-words text-[10.7px] text-slate-600">{d.contact.join("  |  ")}</p>}
      </header>
      <div className="grid grid-cols-[174px_1fr]">
        <div className="mr-[10px] border-r border-slate-200 pr-[10px] pb-2">
          {left.skills}
          {left.education}
          {left.achievements}
        </div>
        <div className="min-w-0 pl-[8px]">
          {right.summary}
          {right.projects}
          {right.experience}
        </div>
      </div>
    </div>
  );
}

function Mono({ d }: { d: Digest }) {
  const Sec: SecC = ({ title, children }) => (
    <section className="mt-[15px] grid grid-cols-[128px_1fr] border-t border-slate-200 pt-[7px] break-inside-avoid">
      <h3 className="pt-[2px] text-[9.7px] font-bold uppercase tracking-[0.14em] text-slate-600">{title}</h3>
      <div className="min-w-0">{children}</div>
    </section>
  );
  const b = blocks(d, Sec, { skills: "comma", profile: true });
  return (
    <div className="p-[57px] text-[11.7px] leading-[1.45] text-slate-900">
      <header>
        <h2 className="text-[27.4px] font-bold leading-[1.3] tracking-tight text-ink">{d.name}</h2>
        {d.headline && <p className="text-[13.4px] text-slate-700">{d.headline}</p>}
        {d.contact.length > 0 && <p className="break-words text-[11.1px] text-slate-600">{d.contact.join("  |  ")}</p>}
      </header>
      {b.summary}
      {b.skills}
      {b.education}
      {b.projects}
      {b.experience}
      {b.achievements}
    </div>
  );
}

function Timeline({ d }: { d: Digest }) {
  const Sec: SecC = ({ title, children }) => (
    <section className="relative mt-[15px] pl-[23px] break-inside-avoid">
      <span className="absolute left-0 top-[4px] size-[10px] rounded-full border-2 border-[var(--acc)] bg-white" />
      <h3 className="text-[12.3px] font-bold text-[var(--acc)]">{title}</h3>
      <div className="mt-[2px]">{children}</div>
    </section>
  );
  const b = blocks(d, Sec, { skills: "line", profile: true, dots: true });
  return (
    <div className="p-[55px] text-[11.9px] leading-[1.42]">
      <header>
        <h2 className="text-[26.3px] font-bold leading-[1.3] text-ink">{d.name}</h2>
        {d.headline && <p className="text-[13.6px] text-[var(--acc)]">{d.headline}</p>}
        {d.contact.length > 0 && <p className="break-words text-[11.3px] text-slate-600">{d.contact.join("  |  ")}</p>}
      </header>
      <div className="relative">
        <span className="absolute bottom-0 left-[4.3px] top-[20px] w-[1.4px]" style={{ background: "color-mix(in srgb, var(--acc) 35%, white)" }} />
        {b.summary}
        {b.skills}
        {b.education}
        {b.projects}
        {b.experience}
        {b.achievements}
      </div>
    </div>
  );
}

function Spark({ d }: { d: Digest }) {
  const Sec: SecC = ({ title, children }) => (
    <section className="mt-[15px] break-inside-avoid">
      <h3 className="text-[13.7px] font-bold text-ink">{title}</h3>
      <span className="mt-[3px] block h-[2.8px] w-[39px] bg-[var(--acc)]" />
      <div className="mt-[5px]">{children}</div>
    </section>
  );
  const b = blocks(d, Sec, { skills: "tags", profile: true, dots: true });
  return (
    <div className="p-[55px] text-[11.9px] leading-[1.42]">
      <header>
        <h2 className="border-l-[7px] border-[var(--acc)] pl-[11px] text-[28.5px] font-bold leading-[1.3] text-ink">{d.name}</h2>
        {d.headline && <p className="mt-[6px] text-[13.6px] font-bold text-[var(--acc)]">{d.headline}</p>}
        {d.contact.length > 0 && <p className="break-words text-[11.3px] text-slate-600">{d.contact.join("  |  ")}</p>}
      </header>
      {b.summary}
      {b.skills}
      {b.education}
      {b.projects}
      {b.experience}
      {b.achievements}
    </div>
  );
}

/** The page's contents in one theme, at the layout width. */
function Sheet({ resume, template }: { resume: Resume; template: TemplateKey }) {
  const d = digest(resume);
  switch (template) {
    case "sidebar":
      return <Sidebar d={d} />;
    case "banner":
      return <Banner d={d} />;
    case "duo":
      return <Duo d={d} />;
    case "mono":
      return <Mono d={d} />;
    case "timeline":
      return <Timeline d={d} />;
    case "spark":
      return <Spark d={d} />;
    default:
      return <Original d={d} template={template} />;
  }
}

const paperVars = (template: TemplateKey) => ({ "--acc": themeOf(template).accent, printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }) as CSSProperties;

function Watermark() {
  return (
    <div aria-hidden data-testid="theme-watermark" className="pointer-events-none absolute inset-0 z-10 grid grid-cols-2 place-items-center overflow-hidden print:hidden">
      {Array.from({ length: 8 }, (_, i) => (
        <span key={i} className="-rotate-[28deg] select-none text-[44px] font-extrabold uppercase tracking-[0.2em] text-slate-900/[0.055]">
          Preview
        </span>
      ))}
    </div>
  );
}

/** A small, non-interactive picture of the first page, for the gallery. */
export function ThemeThumb({ resume, template, width = 132 }: { resume: Resume; template: TemplateKey; width?: number }) {
  const scale = width / PAGE_W;
  return (
    <div aria-hidden translate="no" className="pointer-events-none relative overflow-hidden rounded-md bg-white" style={{ width, height: Math.round(PAGE_H * scale) }}>
      <div className="absolute left-0 top-0 flex origin-top-left flex-col text-slate-800" style={{ ...paperVars(template), width: PAGE_W, minHeight: PAGE_H, transform: `scale(${scale})` }}>
        <Sheet resume={resume} template={template} />
      </div>
    </div>
  );
}

/**
 * The large page: scaled to the width it is given on screen, full size on paper.
 * `fixedWidth` shows it at that width regardless of the space (the full-page viewer).
 */
export function ResumePaper({ resume, template, watermark, fixedWidth, printable = true }: { resume: Resume; template: TemplateKey; watermark?: boolean; fixedWidth?: number; printable?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const [size, setSize] = useState({ w: fixedWidth ?? 0, h: PAGE_H });

  useEffect(() => {
    const measure = () => setSize({ w: fixedWidth ?? box.current?.clientWidth ?? 0, h: sheet.current?.offsetHeight ?? PAGE_H });
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    if (sheet.current) ro.observe(sheet.current);
    return () => ro.disconnect();
  }, [fixedWidth, template]);

  const scale = size.w / PAGE_W;
  return (
    <div
      ref={box}
      className={`relative overflow-hidden rounded-xl border border-line bg-white shadow-sm ${printable ? "print:h-auto! print:w-auto! print:overflow-visible print:rounded-none print:border-0 print:shadow-none" : "print:hidden"}`}
      style={{ height: Math.max(1, Math.round(size.h * scale)), width: fixedWidth }}
    >
      <article
        ref={sheet}
        translate="no"
        aria-label="Resume preview"
        data-template={template}
        className="absolute left-0 top-0 flex origin-top-left flex-col text-slate-800 print:static print:min-h-0! print:w-full! print:transform-none! print:text-black"
        style={{ ...paperVars(template), width: PAGE_W, minHeight: PAGE_H, transform: `scale(${scale})` }}
      >
        <Sheet resume={resume} template={template} />
      </article>
      {watermark && <Watermark />}
    </div>
  );
}

export function Lock({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/** The chip on a theme: what it costs this person right now. */
export type ThemeAccess = { locked: boolean; chip: string };

/** Every theme as a picture of this person's own resume. Tap one to see it large below. */
export function ThemeGallery({ resume, template, onPick, access }: { resume: Resume; template: TemplateKey; onPick: (key: TemplateKey) => void; access: (t: Theme) => ThemeAccess }) {
  const row = useRef<HTMLDivElement>(null);
  // Keep the chosen theme in view when the row is scrolled sideways.
  useEffect(() => {
    const on = row.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.parentElement;
    const r = row.current;
    if (!on || !r) return;
    if (on.offsetLeft < r.scrollLeft || on.offsetLeft + on.offsetWidth > r.scrollLeft + r.clientWidth) r.scrollTo({ left: on.offsetLeft - 12, behavior: "smooth" });
  }, [template]);

  return (
    <div ref={row} role="radiogroup" aria-label="Resume template" data-testid="theme-gallery" className="-mx-3.5 mt-2 flex snap-x gap-2.5 overflow-x-auto px-3.5 pb-2 [scrollbar-width:thin]">
      {THEMES.map((tp) => {
        const on = tp.key === template;
        const a = access(tp);
        return (
          <div key={tp.key} data-theme={tp.key} className="w-[140px] shrink-0 snap-start">
            <div onClick={() => onPick(tp.key)} className={`relative cursor-pointer rounded-lg border p-[3px] transition ${on ? "border-royal ring-2 ring-royal" : "border-slate-200"}`}>
              <ThemeThumb resume={resume} template={tp.key} />
              {a.locked && (
                <span aria-hidden className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-slate-900/75 text-white">
                  <Lock className="size-3.5" />
                </span>
              )}
            </div>
            <button type="button" role="radio" aria-checked={on} onClick={() => onPick(tp.key)} className="mt-1 block w-full rounded-lg px-1 py-1 text-left">
              <span className="flex items-center justify-between gap-1 text-[13px] font-semibold">
                {tp.label}
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${a.locked ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-verified-ink"}`}>{a.chip}</span>
              </span>
              <span className="block truncate text-[11px] text-slate-600">{tp.note}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

/** The page at reading size, over the whole screen. */
export function FullPage({ resume, template, watermark, title, onClose }: { resume: Resume; template: TemplateKey; watermark?: boolean; title: string; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={`${title} full page preview`} data-testid="theme-full" className="fixed inset-0 z-[60] flex flex-col bg-slate-900/95 print:hidden">
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))] text-white">
        <p className="min-w-0 truncate text-sm font-semibold">{title} · full page</p>
        <button type="button" onClick={onClose} aria-label="Close preview" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/15">
          <Icon name="x" className="size-5" />
        </button>
      </div>
      <div className="flex-1 overflow-auto px-3 pb-6">
        <div className="mx-auto w-max">
          <ResumePaper resume={resume} template={template} watermark={watermark} fixedWidth={PAGE_W} printable={false} />
        </div>
        <p className="mt-2 text-center text-xs text-white/70">Scroll sideways to read across the page.</p>
      </div>
    </div>
  );
}

export { isResumeEmpty };
