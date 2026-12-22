export type Walkin = {
  id: string;
  company: string;
  role: string;
  city: string;
  area: string;
  venue: string;
  lat: number;
  lng: number;
  /** Days from today (0 = today). Keeps listings relative so they never go stale. */
  dayOffset: number;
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
};

export type RoleType = "it" | "nonit" | "voice" | "finance";
export type CrowdStatus = "active" | "heavy" | "closed";
export type CheckIn = { status: CrowdStatus; day: string };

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
