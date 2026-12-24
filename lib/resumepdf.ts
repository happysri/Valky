/**
 * Builds the resume as a real, text-based A4 PDF in the browser with pdf-lib.
 * Nothing is uploaded: the file is made in memory and handed straight to the download.
 * Text stays selectable and in standard fonts. Most themes are single-column, which is
 * what ATS parsers read best; the two side-by-side themes are meant for handing over in person.
 */

import type { Resume } from "./types";
import { splitList } from "./review";
import { hexRgb, themeOf, type TemplateKey } from "./resumethemes";

export type { TemplateKey } from "./resumethemes";

type Rgb = [number, number, number];
type Layout = "single" | "sidebar" | "banner" | "duo" | "gutter" | "timeline" | "spark";

type Look = {
  layout: Layout;
  serif: boolean;
  centred: boolean;
  name: number;
  body: number;
  heading: number;
  leading: number;
  gap: number;
  margin: number;
  /** A coloured band across the top of the first page. */
  band: boolean;
};

const INK: Rgb = [0.06, 0.09, 0.16];
const MUTED: Rgb = [0.28, 0.33, 0.41];
const SOFT: Rgb = [0.2, 0.25, 0.33];
const RULE: Rgb = [0.6, 0.64, 0.7];
const HAIR: Rgb = [0.82, 0.85, 0.89];
const WHITE: Rgb = [1, 1, 1];

const LOOKS: Record<TemplateKey, Look> = {
  classic: { layout: "single", serif: false, centred: false, name: 22, body: 10.5, heading: 10.5, leading: 1.42, gap: 12, margin: 48, band: false },
  modern: { layout: "single", serif: false, centred: false, name: 25, body: 10.5, heading: 10.5, leading: 1.42, gap: 12, margin: 48, band: true },
  compact: { layout: "single", serif: false, centred: false, name: 18, body: 9.2, heading: 9.2, leading: 1.3, gap: 7, margin: 38, band: false },
  formal: { layout: "single", serif: true, centred: true, name: 21, body: 11, heading: 11, leading: 1.4, gap: 12, margin: 54, band: false },
  sidebar: { layout: "sidebar", serif: false, centred: false, name: 24, body: 10, heading: 10, leading: 1.42, gap: 13, margin: 40, band: false },
  banner: { layout: "banner", serif: false, centred: false, name: 25, body: 10.5, heading: 10.5, leading: 1.42, gap: 12, margin: 48, band: false },
  duo: { layout: "duo", serif: false, centred: false, name: 23, body: 9.8, heading: 9.8, leading: 1.4, gap: 11, margin: 42, band: false },
  mono: { layout: "gutter", serif: false, centred: false, name: 24, body: 10.2, heading: 8.5, leading: 1.45, gap: 13, margin: 50, band: false },
  timeline: { layout: "timeline", serif: false, centred: false, name: 23, body: 10.4, heading: 10.8, leading: 1.42, gap: 13, margin: 48, band: false },
  spark: { layout: "spark", serif: false, centred: false, name: 25, body: 10.4, heading: 12, leading: 1.42, gap: 13, margin: 48, band: false },
};

const A4: [number, number] = [595.28, 841.89];
/** Width of the coloured panel in the Sidebar theme, and of the narrow column in Two-Column. */
const SIDE_W = 190;
const DUO_W = 168;
/** Width of the heading column in the Minimal theme. */
const GUTTER_W = 112;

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
  const layout = look.layout;
  const accent = hexRgb(themeOf(template).accent);
  const doc = await PDFDocument.create();
  doc.setTitle(`${pdfSafe(resume.name).trim() || "Resume"} - Resume`);
  doc.setAuthor(pdfSafe(resume.name).trim());
  doc.setCreator("Valky");

  const regular = await doc.embedFont(look.serif ? StandardFonts.TimesRoman : StandardFonts.Helvetica);
  const bold = await doc.embedFont(look.serif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold);
  const italic = await doc.embedFont(look.serif ? StandardFonts.TimesRomanItalic : StandardFonts.HelveticaOblique);
  type Font = typeof regular;
  const color = (c: Rgb) => rgb(c[0], c[1], c[2]);
  const mix = (c: Rgb, amount: number): Rgb => [1 - (1 - c[0]) * amount, 1 - (1 - c[1]) * amount, 1 - (1 - c[2]) * amount];

  /* ----- pages and columns ----- */

  const fullWidth = A4[0] - look.margin * 2;
  const top = A4[1] - look.margin;
  /** Text flows inside the frame. A second column goes back to the first page and flows down again. */
  let frame = { x: look.margin, w: fullWidth };
  let onDark = false;
  const paint = (p: ReturnType<typeof doc.addPage>) => {
    if (layout === "sidebar") p.drawRectangle({ x: 0, y: 0, width: SIDE_W, height: A4[1], color: color(accent) });
    return p;
  };
  const pages = [paint(doc.addPage(A4))];
  let pi = 0;
  let y = top;
  /** Where the Timeline theme's line runs on each page. */
  const rail: Record<number, { from: number; to: number }> = {};
  let railOn = false;
  const dots: { pi: number; y: number }[] = [];
  const page = () => pages[pi];
  const room = (needed: number) => {
    if (y - needed >= look.margin) return;
    pi += 1;
    if (!pages[pi]) pages[pi] = paint(doc.addPage(A4));
    y = top;
  };
  const ink = (): Rgb => (onDark ? WHITE : INK);

  const wrap = (text: string, font: Font, size: number, max: number) => {
    const lines: string[] = [];
    for (const para of pdfSafe(text).split("\n")) {
      let line = "";
      for (let word of para.split(/\s+/).filter(Boolean)) {
        // A single word wider than the column (a long email in a narrow panel) is broken by letter.
        while (font.widthOfTextAtSize(word, size) > max && word.length > 1) {
          if (line) {
            lines.push(line);
            line = "";
          }
          let cut = word.length - 1;
          while (cut > 1 && font.widthOfTextAtSize(word.slice(0, cut), size) > max) cut -= 1;
          lines.push(word.slice(0, cut));
          word = word.slice(cut);
        }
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

  const write = (text: string, opts: { font?: Font; size?: number; tint?: Rgb; indent?: number; centred?: boolean } = {}) => {
    const font = opts.font ?? regular;
    const size = opts.size ?? look.body;
    const indent = opts.indent ?? 0;
    for (const line of wrap(text, font, size, frame.w - indent)) {
      room(size * look.leading);
      y -= size * look.leading;
      const x = opts.centred ? frame.x + (frame.w - font.widthOfTextAtSize(line, size)) / 2 : frame.x + indent;
      page().drawText(line, { x, y, size, font, color: color(opts.tint ?? ink()) });
      if (railOn) {
        const r = (rail[pi] ??= { from: y + size, to: y });
        r.to = Math.min(r.to, y);
      }
    }
  };

  const bullets = (text: string) => {
    for (const item of text.split("\n").map((l) => l.replace(/^\s*[-*•·]+\s*/, "").trim()).filter(Boolean)) {
      room(look.body * look.leading);
      const by = y - look.body * look.leading;
      if (layout === "spark" || layout === "timeline") page().drawCircle({ x: frame.x + 3.5, y: by + look.body * 0.32, size: 1.5, color: color(accent) });
      else page().drawText("-", { x: frame.x + 2, y: by, size: look.body, font: regular, color: color(ink()) });
      write(item, { indent: 11 });
    }
  };

  const section = (title: string) => {
    if (layout === "gutter") {
      // A hairline across the page, then the heading in the left column level with the first line of the content.
      room(look.body * look.leading * 2 + look.gap);
      y -= look.gap;
      page().drawLine({ start: { x: look.margin, y }, end: { x: look.margin + fullWidth, y }, thickness: 0.5, color: color(HAIR) });
      y -= 5;
      page().drawText(pdfSafe(title).toUpperCase(), { x: look.margin, y: y - look.body * look.leading, size: look.heading, font: bold, color: color(MUTED) });
      return;
    }
    if (layout === "timeline") {
      room(look.heading * 3.2 + look.body * look.leading * 2);
      y -= look.gap;
      const at = y - look.heading * look.leading;
      const r = (rail[pi] ??= { from: at + look.heading * 0.35, to: at });
      r.to = Math.min(r.to, at);
      write(title, { font: bold, size: look.heading, tint: accent });
      dots.push({ pi, y: at + look.heading * 0.35 });
      y -= 1;
      return;
    }
    if (layout === "spark") {
      room(look.heading * 3.2 + look.body * look.leading * 2);
      y -= look.gap;
      write(title, { font: bold, size: look.heading });
      y -= 4;
      page().drawRectangle({ x: frame.x, y: y - 1, width: 34, height: 2.4, color: color(accent) });
      y -= 3;
      return;
    }
    room(look.heading * 3.2 + look.body * look.leading * 2);
    y -= look.gap;
    write(title.toUpperCase(), { font: bold, size: look.heading, tint: onDark ? WHITE : accent, centred: look.centred });
    y -= 3;
    const line: Rgb = onDark ? mix(accent, 0.45) : look.band || layout === "duo" || layout === "sidebar" || layout === "banner" ? mix(accent, layout === "single" ? 1 : 0.55) : RULE;
    page().drawLine({ start: { x: frame.x, y }, end: { x: frame.x + frame.w, y }, thickness: 0.7, color: color(line) });
    y -= 2;
  };

  /* ----- the parts of a resume ----- */

  const name = pdfSafe(resume.name).trim() || "Your Name";
  const contactItems = [resume.phone, resume.email, resume.city, resume.link].map((x) => pdfSafe(x).trim()).filter(Boolean);
  const contact = contactItems.join("  |  ");
  const skills = splitList(resume.skills);
  const education = resume.education.filter((e) => e.degree.trim() || e.school.trim());
  const projects = resume.projects.filter((p) => p.title.trim() || p.description.trim());
  const narrow = () => frame.w < 220;

  const summaryPart = (title = "Summary") => {
    if (!resume.summary.trim()) return;
    section(title);
    write(resume.summary);
  };

  const skillsPart = () => {
    if (!skills.length) return;
    section("Skills");
    if (narrow()) {
      for (const s of skills) write(s);
    } else if (layout === "spark") {
      // Tags: a tinted box behind each skill, wrapping onto new rows.
      const size = look.body - 0.6;
      const h = size + 7;
      let x = frame.x;
      y -= 3;
      room(h + 4);
      for (const s of skills.map((k) => pdfSafe(k))) {
        const w = bold.widthOfTextAtSize(s, size) + 12;
        if (x + w > frame.x + frame.w && x > frame.x) {
          x = frame.x;
          y -= h + 4;
          room(h + 4);
        }
        page().drawRectangle({ x, y: y - h, width: w, height: h, color: color(mix(accent, 0.1)) });
        page().drawText(s, { x: x + 6, y: y - h + 4.2, size, font: bold, color: color(accent) });
        x += w + 5;
      }
      y -= h + 2;
    } else write(skills.join(template === "compact" || layout === "gutter" ? ", " : "  |  "));
  };

  const educationPart = () => {
    if (!education.length) return;
    section("Education");
    for (const e of education) {
      const right = pdfSafe([e.year, e.score].map((x) => x.trim()).filter(Boolean).join("  |  "));
      const muted: Rgb = onDark ? mix(accent, 0.3) : MUTED;
      room(look.body * look.leading * 2);
      const before = y;
      const stacked = look.centred || narrow();
      write(e.degree || e.school, { font: bold });
      if (right && !stacked) {
        // Year and score sit on the right of the first line, as recruiters expect.
        page().drawText(right, { x: frame.x + frame.w - regular.widthOfTextAtSize(right, look.body), y: before - look.body * look.leading, size: look.body, font: regular, color: color(muted) });
      }
      if (e.degree.trim() && e.school.trim()) write(e.school);
      if (right && stacked) write(right, { tint: muted });
      y -= look.gap / 4;
    }
  };

  const projectsPart = () => {
    if (!projects.length) return;
    section("Projects");
    for (const p of projects) {
      if (p.title.trim()) write(p.title, { font: bold });
      if (p.description.trim()) bullets(p.description);
      y -= look.gap / 4;
    }
  };

  const long = layout === "single";
  const experiencePart = () => {
    if (!resume.experience.trim()) return;
    section(long ? "Experience & Internships" : "Experience");
    bullets(resume.experience);
  };
  const achievementsPart = () => {
    if (!resume.achievements.trim()) return;
    section(long ? "Achievements & Certifications" : "Achievements");
    bullets(resume.achievements);
  };

  /* ----- layouts ----- */

  if (layout === "sidebar") {
    // The panel: contact, skills and education in white on the theme colour.
    frame = { x: 22, w: SIDE_W - 44 };
    onDark = true;
    y = top + 12;
    if (contactItems.length) {
      section("Contact");
      for (const c of contactItems) write(c, { size: look.body - 0.6 });
    }
    skillsPart();
    educationPart();
    // The main column starts again from the top of the first page.
    onDark = false;
    pi = 0;
    y = top;
    frame = { x: SIDE_W + 28, w: A4[0] - SIDE_W - 28 - look.margin };
    write(name, { font: bold, size: look.name, tint: accent });
    if (resume.headline.trim()) {
      y -= 1;
      write(resume.headline, { size: look.body + 1.5, tint: SOFT });
    }
    y -= 4;
    summaryPart("Profile");
    projectsPart();
    experiencePart();
    achievementsPart();
  } else if (layout === "duo") {
    write(name, { font: bold, size: look.name, tint: accent });
    if (resume.headline.trim()) {
      y -= 1;
      write(resume.headline, { size: look.body + 1.5, tint: SOFT });
    }
    if (contact) {
      y -= 1;
      write(contact, { size: look.body - 0.4, tint: MUTED });
    }
    y -= 8;
    page().drawRectangle({ x: look.margin, y, width: fullWidth, height: 1.6, color: color(accent) });
    const after = y - 2;
    frame = { x: look.margin, w: DUO_W - 16 };
    y = after;
    skillsPart();
    educationPart();
    achievementsPart();
    const leftEnd = pi === 0 ? y : look.margin;
    pi = 0;
    y = after;
    frame = { x: look.margin + DUO_W, w: fullWidth - DUO_W };
    summaryPart("Profile");
    projectsPart();
    experiencePart();
    const rightEnd = pi === 0 ? y : look.margin;
    const foot = Math.min(leftEnd, rightEnd);
    pages[0].drawLine({ start: { x: look.margin + DUO_W - 9, y: after - look.gap }, end: { x: look.margin + DUO_W - 9, y: foot }, thickness: 0.5, color: color(HAIR) });
  } else {
    // One column. The header differs by theme; the sections follow in the standard order.
    if (layout === "banner") {
      const lines = (t: string, f: Font, s: number) => wrap(t, f, s, fullWidth).length * s * look.leading;
      const h =
        look.margin * 0.7 +
        lines(name, bold, look.name) +
        (resume.headline.trim() ? 1 + lines(resume.headline, regular, look.body + 1.5) : 0) +
        (contact ? 2 + lines(contact, regular, look.body - 0.5) : 0) +
        16;
      page().drawRectangle({ x: 0, y: A4[1] - h, width: A4[0], height: h, color: color(accent) });
      y = A4[1] - look.margin * 0.7;
      onDark = true;
      write(name, { font: bold, size: look.name });
      if (resume.headline.trim()) {
        y -= 1;
        write(resume.headline, { size: look.body + 1.5, tint: mix(accent, 0.18) });
      }
      if (contact) {
        y -= 2;
        write(contact, { size: look.body - 0.5, tint: mix(accent, 0.12) });
      }
      onDark = false;
      y = A4[1] - h - 4;
    } else if (layout === "spark") {
      // A block of colour beside the name.
      const nameLines = wrap(name, bold, look.name, fullWidth - 16).length;
      page().drawRectangle({ x: look.margin, y: y - nameLines * look.name * look.leading - 4, width: 6, height: nameLines * look.name * look.leading, color: color(accent) });
      frame = { x: look.margin + 16, w: fullWidth - 16 };
      write(name, { font: bold, size: look.name });
      frame = { x: look.margin, w: fullWidth };
      y -= 6;
      if (resume.headline.trim()) write(resume.headline, { font: bold, size: look.body + 1.5, tint: accent });
      if (contact) {
        y -= 1;
        write(contact, { size: look.body - 0.5, tint: MUTED });
      }
    } else {
      if (look.band) page().drawRectangle({ x: 0, y: A4[1] - 8, width: A4[0], height: 8, color: color(accent) });
      write(name, { font: bold, size: look.name, tint: layout === "gutter" || layout === "timeline" ? INK : accent, centred: look.centred });
      if (resume.headline.trim()) {
        y -= 1;
        write(resume.headline, { font: look.serif ? italic : regular, size: look.body + 1.5, tint: layout === "timeline" ? accent : SOFT, centred: look.centred });
      }
      if (contact) {
        y -= 1;
        write(contact, { size: look.body - 0.5, tint: MUTED, centred: look.centred });
      }
    }

    if (layout === "gutter") frame = { x: look.margin + GUTTER_W, w: fullWidth - GUTTER_W };
    if (layout === "timeline") {
      frame = { x: look.margin + 20, w: fullWidth - 20 };
      railOn = true;
      y -= 2;
    }

    summaryPart(layout === "single" ? "Summary" : "Profile");
    skillsPart();
    educationPart();
    projectsPart();
    experiencePart();
    achievementsPart();

    // The line is drawn last so it runs exactly as far as the text did, then the dots go back on top of it.
    for (const [index, r] of Object.entries(rail)) {
      pages[Number(index)].drawLine({ start: { x: look.margin + 4, y: r.from }, end: { x: look.margin + 4, y: r.to }, thickness: 1.2, color: color(mix(accent, 0.35)) });
    }
    for (const d of dots) pages[d.pi].drawCircle({ x: look.margin + 4, y: d.y, size: 4, color: color(WHITE), borderColor: color(accent), borderWidth: 1.6 });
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
