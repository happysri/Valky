import type { Resume, Review, ReviewFix, ReviewTarget } from "./types";

export const EMPTY_RESUME: Resume = {
  name: "",
  headline: "",
  email: "",
  phone: "",
  city: "",
  link: "",
  summary: "",
  skills: "",
  education: [{ degree: "", school: "", year: "", score: "" }],
  projects: [{ title: "", description: "" }],
  experience: "",
  achievements: "",
};

export const splitList = (s: string) =>
  s
    .split(/[,\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

export const splitLines = (s: string) =>
  s
    .split("\n")
    .map((x) => x.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export function isResumeEmpty(r: Resume) {
  return !r.name.trim() && !r.summary.trim() && !r.skills.trim();
}

/**
 * Rule-based review used when the AI service is unavailable (no API key, offline).
 * Deterministic and private: nothing leaves the device.
 */
export function basicReview(r: Resume, target: ReviewTarget | null): Review {
  const strengths: string[] = [];
  const fixes: ReviewFix[] = [];
  let score = 0;

  const check = (ok: boolean, points: number, good: string, fix: ReviewFix) => {
    if (ok) {
      score += points;
      strengths.push(good);
    } else {
      fixes.push(fix);
    }
  };

  const skills = splitList(r.skills);
  const projects = r.projects.filter((p) => p.title.trim());
  const education = r.education.filter((e) => e.degree.trim() && e.school.trim());
  const summaryWords = words(r.summary);
  const projectText = projects.map((p) => p.description).join(" ");

  check(
    Boolean(r.name.trim() && r.email.trim() && r.phone.trim()),
    15,
    "Contact details are complete.",
    {
      title: "Complete your contact details",
      detail: "Add your full name, phone number and email so a recruiter can reach you the same day.",
      priority: "high",
    },
  );
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email.trim()), 5, "Email looks valid.", {
    title: "Check your email address",
    detail: "Use a simple, professional address such as firstname.lastname@…",
    priority: "high",
  });
  check(summaryWords >= 25 && summaryWords <= 70, 15, "Summary is a readable length.", {
    title: summaryWords < 25 ? "Write a fuller summary" : "Shorten your summary",
    detail: "Aim for 2–3 lines (25–70 words): who you are, your strongest skills, and the role you want.",
    priority: "medium",
  });
  check(skills.length >= 5, 15, `Lists ${skills.length} skills.`, {
    title: "List at least five skills",
    detail: "Include the languages, tools and soft skills you can actually talk about in an interview.",
    priority: "high",
  });
  check(education.length > 0, 15, "Education is filled in.", {
    title: "Add your education",
    detail: "Degree, college, passing year and score are the first things a fresher panel checks.",
    priority: "high",
  });
  check(projects.length > 0 && words(projectText) >= 20, 15, "Projects are described.", {
    title: "Describe at least one project",
    detail: "For a fresher, projects stand in for experience. Say what you built, with what, and your part in it.",
    priority: "high",
  });
  check(/\d/.test(projectText + r.experience + r.achievements), 10, "Uses numbers to show impact.", {
    title: "Add numbers",
    detail: "Quantify one or two results, for example users, accuracy, time saved, marks or team size.",
    priority: "medium",
  });
  check(Boolean(r.link.trim()), 5, "Includes a profile or portfolio link.", {
    title: "Add a profile link",
    detail: "A LinkedIn, GitHub or portfolio link lets the panel see your work.",
    priority: "low",
  });
  check(Boolean(r.headline.trim()), 5, "Has a clear headline.", {
    title: "Add a headline",
    detail: "One line under your name, such as “B.Tech CSE graduate · Java and SQL”.",
    priority: "low",
  });

  let missingKeywords: string[] = [];
  if (target) {
    const haystack = [r.skills, r.summary, projectText, r.experience].join(" ").toLowerCase();
    missingKeywords = target.skills.filter((s) => !haystack.includes(s.toLowerCase()));
  }

  const order = { high: 0, medium: 1, low: 2 } as const;
  fixes.sort((a, b) => order[a.priority] - order[b.priority]);

  const verdict =
    score >= 85
      ? "Ready to print. Minor polish only."
      : score >= 60
        ? "Solid base. Fix the high-priority items before you print."
        : "Needs more detail before it is interview-ready.";

  return { score, verdict, strengths, fixes, missingKeywords, improvedSummary: "" };
}

/**
 * How much of a walk-in's skill list the resume covers, 0-100.
 * Returns null when the resume has nothing to match against yet.
 */
export function matchPercent(r: Resume, skills: string[]): number | null {
  const haystack = [r.headline, r.summary, r.skills, r.experience, r.achievements, ...r.projects.map((p) => p.title + " " + p.description)]
    .join(" ")
    .toLowerCase();
  if (!haystack.trim() || skills.length === 0) return null;
  const hit = skills.filter((s) => haystack.includes(s.toLowerCase())).length;
  return Math.round((hit / skills.length) * 100);
}
