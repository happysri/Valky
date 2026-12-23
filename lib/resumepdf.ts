/**
 * Builds the resume as a real, text-based A4 PDF in the browser with pdf-lib.
 * Nothing is uploaded: the file is made in memory and handed straight to the download.
 * Text stays selectable, single-column and in standard fonts, which is what ATS parsers read best.
 */

import type { Resume } from "./types";
import { splitList } from "./review";

export type TemplateKey = "classic" | "modern" | "compact" | "formal";

type Look = {
  serif: boolean;
  centred: boolean;
  accent: [number, number, number];
  name: number;
  body: number;
  heading: number;
  leading: number;
  gap: number;
  margin: number;
  /** A coloured band behind the name. */
  band: boolean;
};

const INK: [number, number, number] = [0.06, 0.09, 0.16];
const ROYAL: [number, number, number] = [0.118, 0.251, 0.686];

const LOOKS: Record<TemplateKey, Look> = {
  classic: { serif: false, centred: false, accent: INK, name: 22, body: 10.5, heading: 10.5, leading: 1.42, gap: 12, margin: 48, band: false },
  modern: { serif: false, centred: false, accent: ROYAL, name: 25, body: 10.5, heading: 10.5, leading: 1.42, gap: 12, margin: 48, band: true },
  compact: { serif: false, centred: false, accent: INK, name: 18, body: 9.2, heading: 9.2, leading: 1.3, gap: 7, margin: 38, band: false },
  formal: { serif: true, centred: true, accent: INK, name: 21, body: 11, heading: 11, leading: 1.4, gap: 12, margin: 54, band: false },
};

const A4: [number, number] = [595.28, 841.89];

/** The standard PDF fonts cover Western characters only; anything else is swapped or dropped. */
const SWAPS: [RegExp, string][] = [
  [/₹\s?/g, "Rs. "],
  [/[\u2018\u2019\u02BC]/g, "'"],
  [/[\u201C\u201D]/g, '"'],
  [/[\u2010-\u2015]/g, "-"],
  [/\u2026/g, "..."],
  [/[\u00A0\u2000-\u200B\u202F]/g, " "],
  [/[\u2022\u25CF\u25AA\u2023\u27A4\u2713\u2714]/g, "-"],
];
export function pdfSafe(text: string) {
  let out = text;
  for (const [from, to] of SWAPS) out = out.replace(from, to);
  // Keep printable ASCII and Latin-1; drop everything the font cannot draw.
  return out.replace(/[^\x20-\x7E\xA1-\xFF\n]/g, "");
}

export const resumeFileName = (r: Pick<Resume, "name">) => `${pdfSafe(r.name).trim().replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "resume"}-resume.pdf`;

export async function buildResumePdf(resume: Resume, template: TemplateKey): Promise<{ bytes: Uint8Array; pages: number }> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const look = LOOKS[template];
  const doc = await PDFDocument.create();
  doc.setTitle(`${pdfSafe(resume.name).trim() || "Resume"} - Resume`);
  doc.setAuthor(pdfSafe(resume.name).trim());
  doc.setCreator("Valky");

  const regular = await doc.embedFont(look.serif ? StandardFonts.TimesRoman : StandardFonts.Helvetica);
  const bold = await doc.embedFont(look.serif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold);
  const italic = await doc.embedFont(look.serif ? StandardFonts.TimesRomanItalic : StandardFonts.HelveticaOblique);
  type Font = typeof regular;

  const width = A4[0] - look.margin * 2;
  let page = doc.addPage(A4);
  let y = A4[1] - look.margin;
  const color = (c: [number, number, number]) => rgb(c[0], c[1], c[2]);

  const room = (needed: number) => {
    if (y - needed >= look.margin) return;
    page = doc.addPage(A4);
    y = A4[1] - look.margin;
  };

  const wrap = (text: string, font: Font, size: number, max: number) => {
    const lines: string[] = [];
    for (const para of pdfSafe(text).split("\n")) {
      let line = "";
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word;
        if (line && font.widthOfTextAtSize(next, size) > max) {
          lines.push(line);
          line = word;
        } else line = next;
      }
      if (line) lines.push(line);
    }
    return lines;
  };

  const write = (text: string, opts: { font?: Font; size?: number; tint?: [number, number, number]; indent?: number; centred?: boolean } = {}) => {
    const font = opts.font ?? regular;
    const size = opts.size ?? look.body;
    const indent = opts.indent ?? 0;
    for (const line of wrap(text, font, size, width - indent)) {
      room(size * look.leading);
      y -= size * look.leading;
      const x = opts.centred ? look.margin + (width - font.widthOfTextAtSize(line, size)) / 2 : look.margin + indent;
      page.drawText(line, { x, y, size, font, color: color(opts.tint ?? INK) });
    }
  };

  const bullets = (text: string) => {
    for (const item of text.split("\n").map((l) => l.replace(/^\s*[-*•·]+\s*/, "").trim()).filter(Boolean)) {
      room(look.body * look.leading);
      page.drawText("-", { x: look.margin + 2, y: y - look.body * look.leading, size: look.body, font: regular, color: color(INK) });
      write(item, { indent: 11 });
    }
  };

  const section = (title: string) => {
    room(look.heading * 3.2);
    y -= look.gap;
    write(title.toUpperCase(), { font: bold, size: look.heading, tint: look.accent, centred: look.centred });
    y -= 3;
    page.drawLine({ start: { x: look.margin, y }, end: { x: look.margin + width, y }, thickness: 0.7, color: color(look.band ? look.accent : [0.6, 0.64, 0.7]) });
    y -= 2;
  };

  // Header
  const name = pdfSafe(resume.name).trim() || "Your Name";
  const contact = [resume.phone, resume.email, resume.city, resume.link].map((x) => pdfSafe(x).trim()).filter(Boolean).join("  |  ");
  if (look.band) {
    page.drawRectangle({ x: 0, y: A4[1] - 8, width: A4[0], height: 8, color: color(look.accent) });
  }
  write(name, { font: bold, size: look.name, tint: look.accent, centred: look.centred });
  if (resume.headline.trim()) {
    y -= 1;
    write(resume.headline, { font: look.serif ? italic : regular, size: look.body + 1.5, tint: [0.2, 0.25, 0.33], centred: look.centred });
  }
  if (contact) {
    y -= 1;
    write(contact, { size: look.body - 0.5, tint: [0.28, 0.33, 0.41], centred: look.centred });
  }

  if (resume.summary.trim()) {
    section("Summary");
    write(resume.summary);
  }

  const skills = splitList(resume.skills);
  if (skills.length) {
    section("Skills");
    write(skills.join(template === "compact" ? ", " : "  |  "));
  }

  const education = resume.education.filter((e) => e.degree.trim() || e.school.trim());
  if (education.length) {
    section("Education");
    for (const e of education) {
      const right = pdfSafe([e.year, e.score].map((x) => x.trim()).filter(Boolean).join("  |  "));
      room(look.body * look.leading * 2);
      const before = y;
      write(e.degree || e.school, { font: bold });
      if (right && !look.centred) {
        // Year and score sit on the right of the first line, as recruiters expect.
        page.drawText(right, { x: look.margin + width - regular.widthOfTextAtSize(right, look.body), y: before - look.body * look.leading, size: look.body, font: regular, color: color([0.28, 0.33, 0.41]) });
      }
      if (e.degree.trim() && e.school.trim()) write(e.school);
      if (right && look.centred) write(right, { tint: [0.28, 0.33, 0.41] });
      y -= look.gap / 4;
    }
  }

  const projects = resume.projects.filter((p) => p.title.trim() || p.description.trim());
  if (projects.length) {
    section("Projects");
    for (const p of projects) {
      if (p.title.trim()) write(p.title, { font: bold });
      if (p.description.trim()) bullets(p.description);
      y -= look.gap / 4;
    }
  }

  if (resume.experience.trim()) {
    section("Experience & Internships");
    bullets(resume.experience);
  }
  if (resume.achievements.trim()) {
    section("Achievements & Certifications");
    bullets(resume.achievements);
  }

  return { bytes: await doc.save(), pages: doc.getPageCount() };
}

/** Hands the finished file to the browser's downloader. */
export function saveBytes(bytes: Uint8Array, fileName: string) {
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
