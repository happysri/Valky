import type { RoleType, Walkin } from "./types";

export type StreamKey = "it" | "bpo" | "finance" | "core";

export type Stream = {
  key: StreamKey;
  label: string;
  /** Listing categories this stream's feed shows by default. */
  roleTypes: RoleType[];
  /** Skills worth listing on a fresher resume for this stream, if the student has them. */
  skills: string[];
  /** A resume headline to start from. */
  headline: string;
  /** A summary to start from; the student fills in the bracketed parts. */
  summary: string;
};

export const STREAMS: Stream[] = [
  {
    key: "it",
    label: "IT / Coding",
    roleTypes: ["it"],
    skills: ["Java", "Python", "SQL", "HTML & CSS", "JavaScript", "Git", "Data Structures", "Manual Testing"],
    headline: "Software Engineer (Fresher)",
    summary: "[Degree] graduate with hands-on projects in [language / framework]. Comfortable with [two core skills] and quick to learn new tools. Looking for a software role where I can write and test real code.",
  },
  {
    key: "bpo",
    label: "Any Graduate / BPO",
    roleTypes: ["voice", "nonit"],
    skills: ["Spoken English", "Written English", "Customer handling", "Typing (30+ WPM)", "MS Office", "Active listening", "Hindi", "Telugu"],
    headline: "Customer Support Associate (Fresher)",
    summary: "[Degree] graduate with clear spoken and written English. Calm with customers, comfortable with rotational shifts and targets. Looking for a customer support role where I can grow into a team lead.",
  },
  {
    key: "finance",
    label: "Finance / Accounts",
    roleTypes: ["finance"],
    skills: ["Tally", "MS Excel", "GST basics", "Accounts Payable", "Bank Reconciliation", "Journal Entries", "Attention to detail", "TDS basics"],
    headline: "Accounts / Finance Associate (Fresher)",
    summary: "B.Com / MBA Finance graduate with a working knowledge of Tally, Excel and accounting entries. Careful with figures and deadlines. Looking for an accounts or finance operations role.",
  },
  {
    key: "core",
    label: "Core / Pharma",
    roleTypes: ["core"],
    skills: ["GMP basics", "Lab safety", "Documentation", "HPLC basics", "Quality Control", "MS Excel", "AutoCAD", "Production support"],
    headline: "QC / Production Trainee (Fresher)",
    summary: "[B.Pharm / B.Sc / Diploma / B.Tech] graduate with lab or workshop experience in [instrument or process]. Careful with procedures, records and safety. Looking for a trainee role in production, QC or QA.",
  },
];

export const streamOf = (key: string | null | undefined) => STREAMS.find((s) => s.key === key) ?? null;

export const inStream = (w: Pick<Walkin, "roleType">, stream: Stream | null) => !stream || stream.roleTypes.includes(w.roleType);

/* ---------- "Didn't clear round 1?" ---------- */

export type MissedRound = "jam" | "typing" | "aptitude" | "technical";

export const MISSED_ROUNDS: { key: MissedRound; label: string; matches: RegExp; tip: string[]; practice?: "jam" | "typing" }[] = [
  {
    key: "jam",
    label: "JAM",
    matches: /jam|just a minute|versant|communication/i,
    practice: "jam",
    tip: [
      "Use one frame for any topic: what it is, two reasons, one example, one closing line.",
      "Speak slower than feels natural. A pause is fine; “umm”, “basically” and “actually” are what lose marks.",
      "Rehearse one topic aloud right now, timing yourself for 60 seconds, before the next gate.",
    ],
  },
  {
    key: "typing",
    label: "Typing",
    matches: /typing/i,
    practice: "typing",
    tip: [
      "Accuracy first: most tests subtract errors, so 28 clean words a minute beats 40 messy ones.",
      "Look at the text, not the keys, and do not go back for every slip; finish the line and keep your rhythm.",
      "Sit up, both hands on the home row, and do one 60-second warm-up before you are called.",
    ],
  },
  {
    key: "aptitude",
    label: "Aptitude",
    matches: /aptitude|written|online test|assessment/i,
    tip: [
      "Do the easy questions first and mark the rest; unattempted easy marks hurt more than one hard miss.",
      "Give each question about a minute. If you are stuck at 60 seconds, guess from the two best options and move on.",
      "Refresh the four that always appear: percentages, ratios, time and work, and number series.",
    ],
  },
  {
    key: "technical",
    label: "Technical",
    matches: /technical|coding|code|machine/i,
    tip: [
      "Think aloud. Panels pass freshers who reason clearly even when the final answer is incomplete.",
      "Have one project you can explain in 60 seconds: the problem, what you built, one bug you fixed.",
      "If you do not know, say what you do know that is closest, then how you would find out. Never bluff.",
    ],
  },
];
