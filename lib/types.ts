export type Walkin = {
  id: string;
  company: string;
  role: string;
  city: string;
  area: string;
  venue: string;
  lat: number;
  lng: number;
  /**
   * Days from today (0 = today). Keeps listings relative so they never go stale.
   * For a multi-day drive: the first day in the raw listing (it can be negative while
   * the drive is running), and the day this user attends once resolved by useWalkins().
   */
  dayOffset: number;
  /** Consecutive days the drive runs (1 to 3). Left out for a single-day drive. */
  days?: number;
  /** Set when a multi-day drive is resolved: the offset of its first day. */
  startOffset?: number;
  /** 24h "HH:MM" */
  start: string;
  end: string;
  eligibility: string;
  salary: string;
  skills: string[];
  documents: string[];
  /** Short landmark people navigate by, e.g. "Near Cyber Towers". */
  landmark: string;
  /** Venue sits inside a gated IT park, where ride pickups attract surge pricing. */
  itPark?: boolean;
  roleType: RoleType;
  /** "direct": hosted by the employer itself. "drive": a verified hiring drive. null: not verified. */
  source: "direct" | "drive" | null;
  verified: boolean;
  /** Last known crowd status at the venue (only meaningful on the day). */
  crowd: CrowdStatus;
  /** Selection rounds in order, e.g. ["JAM", "Aptitude", "HR"]. */
  rounds: string[];
  /** Left out when the listing does not say. */
  shift?: ShiftType;
  /** Employer provides pick-up and drop. */
  cab?: boolean;
  /** No service agreement or bond. */
  noBond?: boolean;
  /** HR contact name to ask for at the gate. */
  hr: string;
  /** Reference the gate desk can look the drive up by. */
  ref: string;
  /** Floor or desk to report to. */
  floor: string;
  /** Fee or scam reports from other users. */
  reports: number;
  /**
   * Pasted in by this user from a post found elsewhere; not checked by Valky.
   * "shared": also in Valky's community listings. "private": only on this phone.
   */
  community?: "shared" | "private";
  /** Approved drives only: when Valky's admin last confirmed it (ISO timestamp). */
  verifiedAt?: string;
  /** Approved drives only: the last entry time the admin confirmed, 24h "HH:MM". */
  gateCutoff?: string;
  /** Approved drives only: how the admin checked it (a key from lib/verify.ts). */
  verifyMethod?: string;
  /** Approved drives only: a student pasted it in and the admin then approved it. */
  communityAdded?: boolean;
  /** Held back after student reports, and only still visible because this user saved it. */
  underReview?: boolean;
};

export type ShiftType = "day" | "rotational" | "night";

/** Everything needed at the gate, saved on the device for use with no network. */
export type GatePass = {
  id: string;
  ref: string;
  company: string;
  role: string;
  hr: string;
  floor: string;
  landmark: string;
  venue: string;
  /** Calendar date of the drive, YYYY-MM-DD. */
  date: string;
  start: string;
  end: string;
  documents: string[];
  savedAt: string;
};

export type ExpenseKind = "travel" | "print" | "food";
export type Expense = { id: string; kind: ExpenseKind; amount: number; at: string };

/** Company name -> the drive the user attended there and when (ISO date). */
export type AttendedHistory = Record<string, { walkinId: string; at: string }>;

export type RoleType = "it" | "nonit" | "voice" | "finance" | "core";
export type CrowdStatus = "active" | "heavy" | "closed";
/** A crowd check-in made on this phone. `at` is when (ms); it stops counting after 60 minutes. */
export type CheckIn = { status: CrowdStatus; day: string; at?: number };

export type UpdateKind = "new" | "change" | "safety" | "tip";

export type Update = {
  id: string;
  kind: UpdateKind;
  title: string;
  body: string;
  hoursAgo: number;
  walkinId?: string;
};

export type Education = { degree: string; school: string; year: string; score: string };
export type Project = { title: string; description: string };

export type Resume = {
  name: string;
  headline: string;
  email: string;
  phone: string;
  city: string;
  link: string;
  summary: string;
  skills: string;
  education: Education[];
  projects: Project[];
  experience: string;
  achievements: string;
};

export type ReviewFix = { title: string; detail: string; priority: "high" | "medium" | "low" };

export type Review = {
  score: number;
  verdict: string;
  strengths: string[];
  fixes: ReviewFix[];
  missingKeywords: string[];
  improvedSummary: string;
};

export type ReviewTarget = { role: string; company: string; skills: string[] };

export type Place = {
  id: string;
  kind: "print" | "food";
  name: string;
  area: string;
  lat: number;
  lng: number;
  /** e.g. "8:00 AM – 9:30 PM" */
  hours: string;
  /** Print: rupees per B&W page. Food: rupees for a typical meal. */
  price: number;
  detail: string;
};
