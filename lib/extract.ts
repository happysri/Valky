import { areaNames, findArea } from "./areas";
import type { RoleType } from "./types";

/** What gets read out of a pasted walk-in post. Every field may be missing. */
export type Extracted = {
  company?: string;
  role?: string;
  /** First day, YYYY-MM-DD. */
  date?: string;
  /** Consecutive days, when the post says it runs for 2 or 3. */
  days?: number;
  /** 24h HH:MM */
  startTime?: string;
  endTime?: string;
  area?: string;
  landmark?: string;
  venue?: string;
  skills?: string[];
  roleType?: RoleType;
};

const pad = (n: number) => String(n).padStart(2, "0");
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/* ---------- Fee / deposit detection ---------- */

const CUR = String.raw`(?:rs\.?|inr|₹)`;
const PURPOSE = String.raw`(?:registration|processing|training|joining|security|refundable|caution|enrol+ment|placement|consultancy|service|kit|uniform|id\s*card|material|course|application|admission|verification|documentation|booking|slot|interview|form|laptop)`;
// Each line is one way a post asks for money. Salary lines ("pay 15000 per month", "CTC 3 LPA") must not match.
const FEE = new RegExp(
  [
    String.raw`\b${PURPOSE}\s+(?:fee|fees|charge|charges|amount|deposit|money)\b`,
    String.raw`\b(?:security\s+)?deposit\s+(?:of|rs|inr|₹)`,
    String.raw`\bpay(?:ment)?\s+(?:of\s+)?${CUR}\s*\d`,
    String.raw`\bpay\s+\d{2,5}\b(?!\s*(?:lpa|k\b|per\b|\/|pm\b|p\.m|a month|monthly))`,
    String.raw`\bpay(?:ment)?\s+(?:via|through|by|using|on|to)\s+(?:upi|gpay|google\s*pay|phonepe|paytm|qr)\b`,
    String.raw`\b(?:fee|fees|charges?)\s*[:\-–]?\s*${CUR}?\s*\d{2,}`,
    String.raw`${CUR}\s*\d[\d,]*\s*(?:\/-)?\s*(?:registration|deposit|fee|fees|charges)\b`,
    String.raw`${CUR}\s*\d[\d,]*\s*(?:\/-)?\s*(?:for|towards)\s+(?:the\s+)?${PURPOSE}\b`,
    String.raw`(?:\bamount\s+of\s+|${CUR}\s*)\d[\d,]*\s*(?:\/-)?\s*(?:is\s+)?(?:to\s+be\s+paid|must\s+be\s+paid|should\s+be\s+paid|payable)\b`,
    String.raw`\b(?:demand\s+draft|dd)\s+(?:of|for)\s+${CUR}?\s*\d|${CUR}\s*\d[\d,]*\s*(?:\/-)?\s*(?:demand\s+draft|dd)\b`,
  ].join("|"),
  "i",
);
const NO_FEE = /\b(no|zero|without( any)?|free of|not? (need|required) to pay( any)?|do(es)? not charge( any)?|never pay|don'?t pay( any)?)\s+(registration\s+|processing\s+|joining\s+|any\s+)?(fee|fees|charge|charges|cost|deposit|payment|amount)\b|\bfree of cost\b/gi;

/** True when a post asks candidates for money. "No registration fee" style lines do not count. */
export function asksForFee(text: string) {
  return FEE.test(text.replace(NO_FEE, " "));
}

/* ---------- Built-in reader (used when the AI parser is unavailable) ---------- */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function findDate(text: string, today: Date): string | undefined {
  const t = text.toLowerCase();
  const build = (day: number, month: number, year?: number) => {
    if (day < 1 || day > 31 || month < 0 || month > 11) return undefined;
    let y = year ?? today.getFullYear();
    if (y < 100) y += 2000;
    let d = new Date(y, month, day);
    // A date without a year that already passed this year means next year.
    if (year === undefined && d.getTime() < today.getTime() - 86400000 * 30) d = new Date(y + 1, month, day);
    return d.getMonth() === month ? isoDay(d) : undefined;
  };
  let m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) return build(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  m = t.match(/\b(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?\b(?!\s*(am|pm|lpa|k\b))/);
  if (m && Number(m[2]) <= 12) return build(Number(m[1]), Number(m[2]) - 1, m[3] ? Number(m[3]) : undefined);
  const mon = MONTHS.join("|");
  // "12th to 14th Dec": the drive starts on the first of the two.
  m = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|–|to|&|and)\\s*\\d{1,2}(?:st|nd|rd|th)?\\s*(?:of\\s+)?(${mon})[a-z]*\\.?(?:[\\s,]+(\\d{4}))?`));
  if (m) return build(Number(m[1]), MONTHS.indexOf(m[2]), m[3] ? Number(m[3]) : undefined);
  m = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?(${mon})[a-z]*\\.?(?:[\\s,]+(\\d{4}))?`));
  if (m) return build(Number(m[1]), MONTHS.indexOf(m[2]), m[3] ? Number(m[3]) : undefined);
  m = t.match(new RegExp(`\\b(${mon})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:[\\s,]+(\\d{4}))?`));
  if (m) return build(Number(m[2]), MONTHS.indexOf(m[1]), m[3] ? Number(m[3]) : undefined);
  if (/\btomorrow\b/.test(t)) return isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
  if (/\btoday\b/.test(t)) return isoDay(today);
  const wd = DAYS.findIndex((d) => new RegExp(`\\b${d}\\b`).test(t));
  if (wd !== -1) {
    const ahead = (wd - today.getDay() + 7) % 7;
    return isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() + ahead));
  }
  return undefined;
}

function to24(h: number, min: number, ap: string | undefined) {
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  return h <= 23 && min <= 59 ? `${pad(h)}:${pad(min)}` : undefined;
}

function findTimes(text: string): { startTime?: string; endTime?: string } {
  const t = text.toLowerCase().replace(/a\.m\.?/g, "am").replace(/p\.m\.?/g, "pm").replace(/noon/g, "pm");
  const one = String.raw`(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?`;
  const range = t.match(new RegExp(String.raw`\b${one}\s*(?:-|–|—|to|till|until)\s*${one}\b`));
  if (range && (range[3] || range[6])) {
    const endAp = range[6];
    let startAp = range[3];
    // "10 to 2 PM": the start takes the sensible half of the day.
    if (!startAp) startAp = endAp === "pm" && Number(range[1]) < Number(range[4]) % 12 ? "pm" : Number(range[1]) >= 7 && Number(range[1]) < 12 ? "am" : endAp;
    return { startTime: to24(Number(range[1]), Number(range[2] ?? 0), startAp), endTime: to24(Number(range[4]), Number(range[5] ?? 0), endAp ?? startAp) };
  }
  const single = t.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/);
  if (single) return { startTime: to24(Number(single[1]), Number(single[2] ?? 0), single[3]) };
  return {};
}

const tidy = (s: string) =>
  s
    .replace(/[*_~`]+/g, "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s:\-–—|•.,]+|[\s:\-–—|•,]+$/g, "")
    .trim();

function labelled(lines: string[], labels: RegExp): string | undefined {
  for (const line of lines) {
    const m = line.match(new RegExp(`^\\W*(?:${labels.source})\\s*(?:name)?\\s*[:\\-–]+\\s*(.+)$`, "i"));
    if (m && tidy(m[1])) return tidy(m[1]);
  }
  return undefined;
}

const SKILL_WORDS = [
  "Java", "Python", "SQL", "JavaScript", "React", "Node.js", "HTML", "CSS", "C++", "C#", ".NET", "Angular", "Git", "Linux", "AWS", "Manual Testing", "Selenium", "Data Structures",
  "Excel", "MS Office", "Tally", "GST", "Accounts Payable", "Reconciliation", "KYC",
  "Communication", "Spoken English", "Written English", "Typing", "Customer handling", "Customer support", "Hindi", "Telugu", "Sales",
  "GMP", "HPLC", "Quality Control", "Documentation", "AutoCAD", "Lab safety",
];

function guessRoleType(text: string): RoleType {
  const t = text.toLowerCase();
  if (/\b(pharma|biotech|biologics|production|manufactur|qc\b|qa\/qc|quality control|gmp|plant|mechanical|electrical|civil|chemist|formulation)/.test(t)) return "core";
  if (/\b(developer|software|engineer|java|python|testing|qa engineer|devops|sql|full[- ]?stack|it support|programmer|coding)/.test(t)) return "it";
  if (/\b(accounts?|accounting|finance|tally|gst|banking|kyc|payable|receivable|audit|claims)/.test(t)) return "finance";
  if (/\b(voice|bpo|call cent|customer (support|service|care)|international process|chat process|telecall|non[- ]?voice)/.test(t)) return "voice";
  return "nonit";
}

const WORD_DAYS: Record<string, number> = { two: 2, three: 3 };

/** "3-day mega drive", "two days", "12th to 14th Dec", "12-14 December": 2 or 3 when the post says so. */
function findDays(text: string): number | undefined {
  const t = text.toLowerCase();
  let m = t.match(/\b([23]|two|three)[\s-]*days?\b/);
  if (m) return WORD_DAYS[m[1]] ?? Number(m[1]);
  const mon = MONTHS.join("|");
  m = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:-|–|to|&|and)\\s*(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?(?:${mon})`));
  if (m) {
    const span = Number(m[2]) - Number(m[1]) + 1;
    if (span === 2 || span === 3) return span;
  }
  return undefined;
}

/**
 * Best-effort reading of one pasted post, without any AI. It only reports what it can
 * find in the text, and the user confirms or corrects every field before anything is used.
 */
export function basicExtract(text: string, today: Date): Extracted {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const flat = lines.join(" \n ");
  const out: Extracted = {};

  out.company = labelled(lines, /company|organi[sz]ation|employer|client/);
  if (!out.company) {
    // "Walk-in at Acme Tech for …": the name after "at". ("hiring for X" names the role, so "for" is not accepted here.)
    const m = flat.match(/(?:[Ww]alk[- ]?[Ii]n(?:\s+(?:[Dd]rive|[Ii]nterview)s?)?|[Hh]iring|[Oo]penings?|[Rr]ecruitment [Dd]rive)\s+(?:at|@|with)\s+([A-Z][\w&.'\- ]{1,50}?)(?=\s+(?:for|on|is|are|hiring|today|tomorrow|-|–|\||\n)|[.,!\n]|$)/);
    if (m) out.company = tidy(m[1]);
  }
  if (!out.company) {
    const m = flat.match(/\b([A-Z][\w&.'\-]*(?:\s+[A-Z][\w&.'\-]*){0,4})\s+(?:is|are)\s+(?:hiring|conducting|looking)/);
    if (m) out.company = tidy(m[1]);
  }

  out.role = labelled(lines, /role|position|profile|designation|job title|job role|post|opening|hiring for/);
  if (!out.role) {
    const m = flat.match(/(?:hiring|looking|openings?|walk[- ]?in(?:\s+(?:drive|interview)s?)?|vacanc(?:y|ies))\s+for\s+(?:the\s+(?:role|position|post)\s+of\s+)?([A-Za-z][\w/&.()\- ]{2,70}?)(?=\s+(?:at|on|in|@|role|position|today|tomorrow|from|between|\d)\b|\s+\d|[.,!\n]|$)/i);
    if (m) out.role = tidy(m[1]);
  }

  if (!out.role && out.company) {
    // "Walk-in at Acme for Data Entry Operator tomorrow …"
    const name = out.company.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = flat.match(new RegExp(`${name}\\s+for\\s+(?:the\\s+(?:role|position|post)\\s+of\\s+)?([A-Za-z][\\w/&.()\\- ]{2,70}?)(?=\\s+(?:at|on|in|@|role|position|today|tomorrow|from|between)\\b|\\s+\\d|[.,!\\n]|$)`, "i"));
    if (m) out.role = tidy(m[1]);
  }

  out.date = findDate(labelled(lines, /date|when|interview date|walk[- ]?in date/) ?? flat, today) ?? findDate(flat, today);
  out.days = findDays(flat);
  Object.assign(out, findTimes(labelled(lines, /time|timings?|reporting time|interview time/) ?? flat));
  if (!out.startTime) Object.assign(out, findTimes(flat));

  // A venue on its own line, or inline: "... Venue: Mindspace, Madhapur, Hyderabad. Carry ..."
  const venue =
    labelled(lines, /venue|address|location|place|interview location|walk[- ]?in location/) ??
    (flat.match(/\b(?:venue|address|location)\s*[:\-–]\s*([^\n.]{3,200})/i)?.[1] ? tidy(flat.match(/\b(?:venue|address|location)\s*[:\-–]\s*([^\n.]{3,200})/i)![1]) : undefined);
  if (venue) out.venue = venue.slice(0, 300);
  out.area = findArea(venue ?? "") ?? findArea(flat) ?? undefined;

  out.landmark = labelled(lines, /landmark|land mark/);
  if (!out.landmark) {
    const m = flat.match(/\b((?:near|opp(?:osite)?\.?|beside|behind|next to|adjacent to)\s+[A-Za-z0-9][\w&.'\- ]{2,60}?)(?=[,.\n]|$)/i);
    if (m) out.landmark = tidy(m[1]);
  }
  if (!out.landmark && venue) {
    // The building or park named before the area: "Mindspace" in "Mindspace, Madhapur, Hyderabad".
    const first = tidy(venue.split(",")[0] ?? "");
    const isPlace = (s: string) => areaNames().some((a) => a.toLowerCase() === s.toLowerCase()) || /^(hyderabad|secunderabad|bengaluru|bangalore|chennai|vijayawada|vizag|visakhapatnam|telangana|india)$/i.test(s);
    if (first.length > 2 && venue.includes(",") && !isPlace(first)) out.landmark = first;
  }

  const stated = labelled(lines, /skills?|skills? required|required skills?|key skills?|requirements?/);
  const fromLine = stated ? stated.split(/[,/|•;]+/).map(tidy).filter((s) => s.length > 1 && s.length <= 40) : [];
  const lower = ` ${flat.toLowerCase()} `;
  const fromWords = SKILL_WORDS.filter((s) => new RegExp(`[^a-z0-9+#.]${s.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^a-z0-9+#]`).test(lower));
  out.skills = [...new Map([...fromLine, ...fromWords].map((s) => [s.toLowerCase(), s])).values()].slice(0, 12);

  out.roleType = guessRoleType(`${out.role ?? ""} ${flat}`);
  for (const k of ["company", "role", "landmark"] as const) if (out[k]) out[k] = out[k]!.slice(0, 120);
  return out;
}
