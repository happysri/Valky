import type { Resume } from "./types";

/**
 * Reads a resume PDF in the browser and guesses the form fields from its text. The file
 * is never uploaded: pdf.js runs on this device. The result is a starting point that the
 * user checks and corrects, so every guess stays conservative.
 */

export const MAX_PDF_BYTES = 8 * 1024 * 1024;
const MAX_PAGES = 4;

export class ResumeReadError extends Error {}

/** The text of a PDF as lines, top to bottom. */
export async function pdfLines(file: File): Promise<string[]> {
  if (file.size > MAX_PDF_BYTES) throw new ResumeReadError("That file is over 8 MB. Export a smaller PDF and try again.");
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let doc;
  try {
    doc = await task.promise;
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    throw new ResumeReadError(name === "PasswordException" ? "This PDF is password-protected. Remove the password and try again." : "Could not read this file. Choose a PDF resume.");
  }
  const lines: string[] = [];
  try {
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
      const content = await (await doc.getPage(n)).getTextContent();
      // Group text runs that share a baseline, then read each group left to right.
      const rows = new Map<number, { x: number; str: string }[]>();
      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const y = Math.round(Number(item.transform[5]) / 3);
        const row = rows.get(y) ?? rows.get(y + 1) ?? rows.get(y - 1) ?? [];
        if (!row.length) rows.set(y, row);
        row.push({ x: Number(item.transform[4]), str: item.str });
      }
      for (const [, row] of [...rows.entries()].sort((a, b) => b[0] - a[0])) {
        const text = row
          .sort((a, b) => a.x - b.x)
          .map((r) => r.str)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        if (text) lines.push(text);
      }
    }
  } finally {
    void task.destroy();
  }
  if (lines.join("").length < 40) throw new ResumeReadError("No text found. This PDF looks like a scanned image; type your details in the form instead.");
  return lines;
}

type SectionKey = "summary" | "skills" | "education" | "projects" | "experience" | "achievements" | "other";

const HEADINGS: [SectionKey, RegExp][] = [
  ["summary", /^(career |professional )?(summary|objective|profile|about me)$/],
  ["skills", /^((technical|key|core|it|computer|professional) )?skills?( set| summary)?$|^technical (proficiency|expertise)$|^technologies$/],
  ["education", /^(education(al)?|academic)( (qualifications?|details|background|profile|credentials))?$|^academics$|^qualifications?$/],
  ["projects", /^((academic|major|mini|personal|key) )?projects?( (details|work|undertaken))?$/],
  ["experience", /^((work|professional|industry) )?experience$|^internships?( experience)?$|^employment( history)?$|^work history$|^(industrial )?training$/],
  ["achievements", /^(achievements?|certifications?|certificates|awards?|accomplishments|honou?rs|courses)( (and|&) (achievements?|certifications?|awards?))?$|^extra.?curricular( activities)?$/],
  ["other", /^(personal (details|information|profile)|declaration|hobbies|interests|languages( known)?|strengths|references?)$/],
];

function headingOf(line: string): SectionKey | null {
  const t = line.toLowerCase().replace(/[^a-z& -]/g, "").replace(/\s+/g, " ").trim();
  if (!t || t.length > 40) return null;
  return HEADINGS.find(([, re]) => re.test(t))?.[0] ?? null;
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE = /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/;
const LINK = /(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in\/|github\.com\/)[\w\-./%]+/i;
const DEGREE = /\b(b\.?\s?tech|b\.?\s?e\b|m\.?\s?tech|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|m\.?\s?com|b\.?\s?c\.?\s?a|m\.?\s?c\.?\s?a|b\.?\s?b\.?\s?a|m\.?\s?b\.?\s?a|b\.?\s?a\b|m\.?\s?a\b|b\.?\s?pharm|bachelor|master|diploma|intermediate|ssc|10th|12th|hsc|class x|polytechnic|degree)/i;
const YEAR = /(?:(?:19|20)\d{2}\s*[-–to]+\s*)?((?:19|20)\d{2}|present)/i;
const SCORE = /\b\d{1,2}(?:\.\d{1,2})?\s?%|\b\d(?:\.\d{1,2})?\s?(?:cgpa|gpa|\/\s?10)|(?:cgpa|gpa|percentage)\s*[:\-]?\s*\d{1,2}(?:\.\d{1,2})?/i;
const BULLET = /^[\s•●▪■◦·*\-–➢➤✓]+/;
const unbullet = (s: string) => s.replace(BULLET, "").trim();

/** Turns the lines of a resume into form fields. Fields it cannot find stay empty. */
export function parseResume(lines: string[]): Partial<Resume> {
  const all = lines.join("\n");
  const email = all.match(EMAIL)?.[0] ?? "";
  const phone = (all.match(PHONE)?.[0] ?? "").replace(/\s+/g, " ").trim();
  const link = all.match(LINK)?.[0] ?? "";

  const first = lines.findIndex((l) => headingOf(l));
  const top = lines.slice(0, first === -1 ? Math.min(lines.length, 6) : first);
  const isContact = (l: string) => EMAIL.test(l) || PHONE.test(l) || LINK.test(l) || /^(resume|curriculum vitae|cv)$/i.test(l.trim());
  const plain = top.filter((l) => !isContact(l));
  // A name is a short line of letters; anything else at the top is left for the user.
  const name = plain.find((l) => /^[A-Za-z][A-Za-z.' -]{2,40}$/.test(l.trim()) && l.trim().split(/\s+/).length <= 5)?.trim() ?? "";
  const headline = plain.find((l) => l.trim() !== name && l.length <= 70 && !/\d{3}/.test(l))?.trim() ?? "";

  const sections: Record<SectionKey, string[]> = { summary: [], skills: [], education: [], projects: [], experience: [], achievements: [], other: [] };
  let current: SectionKey | null = null;
  for (const line of first === -1 ? [] : lines.slice(first)) {
    const h = headingOf(line);
    if (h) current = h;
    else if (current) sections[current].push(line);
  }

  const skills = Array.from(
    new Set(
      sections.skills
        // "Languages: Java, Python" keeps only what follows the label.
        .map((l) => unbullet(l).replace(/^[A-Za-z /&]{2,30}:\s*/, ""))
        .flatMap((l) => l.split(/[,|;•·]/))
        .map((s) => s.trim().replace(/\.$/, ""))
        .filter((s) => s.length > 1 && s.length <= 30),
    ),
  ).slice(0, 20);

  const education: Resume["education"] = [];
  for (const raw of sections.education) {
    const line = unbullet(raw);
    if (DEGREE.test(line)) {
      const year = line.match(YEAR)?.[0] ?? "";
      const score = line.match(SCORE)?.[0] ?? "";
      const rest = line.replace(year, "").replace(score, "");
      const [degree, ...school] = rest.split(/\s[-–|]\s|,\s|\sfrom\s|\sat\s/);
      education.push({ degree: tidy(degree), school: tidy(school.join(", ")), year: year.trim(), score: score.trim() });
    } else if (education.length) {
      // A following line usually carries the college, the year or the score.
      const last = education[education.length - 1];
      const year = line.match(YEAR)?.[0] ?? "";
      const score = line.match(SCORE)?.[0] ?? "";
      if (!last.year && year) last.year = year.trim();
      if (!last.score && score) last.score = score.trim();
      const rest = tidy(line.replace(year, "").replace(score, ""));
      if (!last.school && rest.length > 3) last.school = rest;
    }
  }

  const projects: Resume["projects"] = [];
  for (const raw of sections.projects) {
    const line = raw.trim();
    const bulleted = BULLET.test(line);
    const text = unbullet(line).replace(/^(project\s*)?(title|name)\s*[:\-]\s*/i, "");
    const last = projects[projects.length - 1];
    // A short unbulleted line that does not end a sentence starts a new project.
    if (!bulleted && text.length <= 80 && !/[.;]$/.test(text) && (!last || last.description)) projects.push({ title: text, description: "" });
    else if (last) last.description = last.description ? `${last.description}\n${text}` : text;
    else projects.push({ title: text.slice(0, 80), description: "" });
  }

  const block = (key: SectionKey, max: number) => sections[key].map(unbullet).filter(Boolean).join("\n").slice(0, max);

  return {
    name,
    headline,
    email,
    phone,
    link,
    summary: sections.summary.map(unbullet).join(" ").slice(0, 600),
    skills: skills.join(", "),
    education: education.filter((e) => e.degree).slice(0, 4),
    projects: projects.filter((p) => p.title).slice(0, 4),
    experience: block("experience", 1200),
    achievements: block("achievements", 800),
  };
}

const tidy = (s: string) => s.replace(/[\s,|:()\-–]+$/g, "").replace(/^[\s,|:()\-–]+/g, "").replace(/\s+/g, " ").trim();

/** How many of the main fields were found, for the "check these" message. */
export function foundFields(p: Partial<Resume>): string[] {
  return [
    p.name && "name",
    p.email && "email",
    p.phone && "phone",
    p.summary && "summary",
    p.skills && "skills",
    p.education?.length && "education",
    p.projects?.length && "projects",
    p.experience && "experience",
    p.achievements && "achievements",
  ].filter((x): x is string => Boolean(x));
}
