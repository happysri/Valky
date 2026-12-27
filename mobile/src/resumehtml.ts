import { splitLines, splitList } from "@core/review";
import type { Resume } from "@core/types";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The Classic resume: one column, plain headings, text an ATS can read. */
export function resumeBody(r: Resume) {
  const contact = [r.phone, r.email, r.city, r.link].filter(Boolean).map(esc).join(" &nbsp;|&nbsp; ");
  const section = (title: string, inner: string) => (inner ? `<h2>${title}</h2>${inner}` : "");
  const skills = splitList(r.skills);
  return `<div class="resume"><h1>${esc(r.name || "Your Name")}</h1>${r.headline ? `<p class="head">${esc(r.headline)}</p>` : ""}<p class="contact">${contact}</p>
${section("Summary", r.summary ? `<p>${esc(r.summary)}</p>` : "")}
${section("Skills", skills.length ? `<p>${skills.map(esc).join(" · ")}</p>` : "")}
${section("Education", r.education.filter((e) => e.degree || e.school).map((e) => `<p><b>${esc(e.degree)}</b>${e.school ? `, ${esc(e.school)}` : ""}<br><span class="dim">${[e.year, e.score].filter(Boolean).map(esc).join(" · ")}</span></p>`).join(""))}
${section("Projects", r.projects.filter((p) => p.title).map((p) => `<p><b>${esc(p.title)}</b><br>${esc(p.description)}</p>`).join(""))}
${section("Experience", splitLines(r.experience).length ? `<ul>${splitLines(r.experience).map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : "")}
${section("Achievements", splitLines(r.achievements).length ? `<ul>${splitLines(r.achievements).map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : "")}</div>`;
}

const CSS = `@page{size:A4;margin:16mm}body{margin:0;font-family:Helvetica,Arial,sans-serif;color:#111;font-size:11.5pt;line-height:1.45}
h1{font-size:22pt;margin:0}.head{margin:2pt 0 0;font-size:12pt;color:#333}.contact{margin:4pt 0 0;font-size:10pt;color:#444}
h2{font-size:11pt;letter-spacing:1.2px;text-transform:uppercase;border-bottom:1px solid #999;padding-bottom:2pt;margin:14pt 0 5pt}
p{margin:0 0 6pt}ul{margin:0 0 6pt;padding-left:16pt}.dim{color:#555;font-size:10pt}
.page{page-break-before:always;text-align:center}.page h3{font-size:13pt;margin:0 0 10pt;text-align:left}
.id{max-width:100%;max-height:230mm}.photos img{width:35mm;height:45mm;object-fit:cover;margin:4mm;border:0.3mm solid #999}`;

export const resumeHtml = (r: Resume) => `<html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${resumeBody(r)}</body></html>`;

/** Resume, then the ID proof, then the passport photo twice: one file to hand to the print shop. */
export function packHtml(r: Resume, id: string | null, photo: string | null) {
  const idPage = id ? `<div class="page"><h3>Photo ID</h3><img class="id" src="${id}"></div>` : "";
  const photoPage = photo ? `<div class="page"><h3>Passport photos (cut along the border)</h3><div class="photos"><img src="${photo}"><img src="${photo}"></div></div>` : "";
  return `<html><head><meta charset="utf-8"><style>${CSS}</style></head><body>${resumeBody(r)}${idPage}${photoPage}</body></html>`;
}
