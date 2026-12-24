import type { Resume } from "./types";

/**
 * The resume themes. The on-screen sheet (components/ResumeThemes.tsx) and the PDF
 * (lib/resumepdf.ts) both read this list, so a theme looks the same in the preview
 * and in the file. The first is free; the rest need a download credit (₹29) or the
 * Placement Pass (₹99).
 */
export type TemplateKey = "classic" | "modern" | "compact" | "formal" | "sidebar" | "banner" | "duo" | "mono" | "timeline" | "spark";

export type Theme = {
  key: TemplateKey;
  label: string;
  note: string;
  premium: boolean;
  /** One column, top to bottom: the order applicant-tracking software reads most reliably. */
  ats: boolean;
  /** The theme's colour, as #rrggbb. */
  accent: string;
};

export const THEMES: Theme[] = [
  { key: "classic", label: "Classic", note: "Clean and balanced", premium: false, ats: true, accent: "#0f172a" },
  { key: "modern", label: "Modern", note: "Blue accents, bold name", premium: true, ats: true, accent: "#1e40af" },
  { key: "compact", label: "Compact", note: "Fits more on one page", premium: true, ats: true, accent: "#0f172a" },
  { key: "formal", label: "Formal", note: "Serif, centred header", premium: true, ats: true, accent: "#0f172a" },
  { key: "sidebar", label: "Sidebar", note: "Navy side panel", premium: true, ats: false, accent: "#1e3a5f" },
  { key: "banner", label: "Banner", note: "Teal header band", premium: true, ats: true, accent: "#0f766e" },
  { key: "duo", label: "Two-Column", note: "Skills beside projects", premium: true, ats: false, accent: "#4338ca" },
  { key: "mono", label: "Minimal", note: "Black and white, airy", premium: true, ats: true, accent: "#111827" },
  { key: "timeline", label: "Timeline", note: "Green line and dots", premium: true, ats: true, accent: "#047857" },
  { key: "spark", label: "Spark", note: "Rose accent, skill tags", premium: true, ats: true, accent: "#be123c" },
];

export const isTemplate = (v: string): v is TemplateKey => THEMES.some((t) => t.key === v);
export const themeOf = (key: TemplateKey) => THEMES.find((t) => t.key === key)!;

/** "#1e40af" as the 0–1 triple pdf-lib wants. */
export function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Shown in the theme previews until the student has typed their own details. */
export const SAMPLE_RESUME: Resume = {
  name: "Ananya Reddy",
  headline: "B.Tech CSE graduate · Java and SQL",
  email: "ananya.reddy@example.com",
  phone: "98765 43210",
  city: "Hyderabad",
  link: "linkedin.com/in/ananya-reddy",
  summary:
    "Computer Science graduate (2026) with hands-on projects in Java, SQL and web development. Quick learner who enjoys solving problems in a team and explaining work clearly. Looking for a trainee software role.",
  skills: "Java, SQL, HTML, CSS, JavaScript, Git, Communication, MS Excel",
  education: [
    { degree: "B.Tech, Computer Science", school: "Vasavi Institute of Technology", year: "2026", score: "8.1 CGPA" },
    { degree: "Intermediate (MPC)", school: "Sri Vidya Junior College", year: "2022", score: "94%" },
  ],
  projects: [
    { title: "Library Management System", description: "Built a Java and MySQL app to issue and return books for 500+ students\nAdded search and fine calculation, cutting counter time by half" },
    { title: "Campus Events Website", description: "Designed a responsive site with HTML, CSS and JavaScript\nUsed by 3 college clubs to publish events and collect registrations" },
  ],
  experience: "Web Development Intern, 6 weeks: fixed 20+ front-end bugs and wrote test cases\nVolunteer, college placement cell: coordinated 4 recruitment drives",
  achievements: "Oracle Java Foundations certificate\nSecond place, state-level coding contest 2025",
};
