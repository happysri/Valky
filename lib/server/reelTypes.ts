/**
 * Vocabulary and shapes of the daily Reel / Shorts script.
 *
 * The same shapes are mirrored in marketing-bot/src/types.ts (the Remotion studio reads the
 * JSON this API returns). Keep the two files in step when a list below changes.
 */

export const SCENES = [
  "rainy_it_park_gate",
  "crowded_metro_platform",
  "midnight_pg_room",
  "railway_station_arrival",
  "street_print_shop",
  "budget_tiffin_center",
  "hr_interview_cabin",
  "traffic_signal",
  "hitech_city_traffic",
] as const;
export type SceneKey = (typeof SCENES)[number];

export const SCENE_NOTES: Record<SceneKey, string> = {
  rainy_it_park_gate: "IT park main gate with a security cabin, a token queue and a 'Slots Full' board; rain optional",
  crowded_metro_platform: "elevated Metro platform, train gliding in, crowd of office-goers",
  midnight_pg_room: "PG hostel room at night: bunk bed, laptop glow, wall clock, roommates",
  railway_station_arrival: "railway station exit early morning with luggage, arriving from another town",
  street_print_shop: "small street print shop with a '₹2/page' board and a printer on the counter",
  budget_tiffin_center: "roadside tiffin centre with a '₹60 meals' board, steel plates and stools",
  hr_interview_cabin: "small HR cabin: desk, two chairs, wall clock, a stack of resumes",
  traffic_signal: "city traffic signal with autos and bikes waiting, countdown timer",
  hitech_city_traffic: "wide tech-corridor road: glass towers, flyover, slow-moving traffic and an auto with a fare meter",
};

export const WEATHER = ["clear", "cloudy", "rain"] as const;
export type Weather = (typeof WEATHER)[number];
export const TIMES_OF_DAY = ["morning", "day", "evening", "night"] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

/** Five base faces plus the aliases earlier scripts used. */
export const EMOTIONS = ["panicked", "confused", "relieved", "excited", "proud", "stressed", "happy", "worried", "shocked", "neutral"] as const;
export type Emotion = (typeof EMOTIONS)[number];
export const POSITIVE_EMOTIONS: Emotion[] = ["relieved", "excited", "proud", "happy"];

export const SHOTS = ["wide", "close", "phone"] as const;
export type Shot = (typeof SHOTS)[number];

/** Sound effects that exist in marketing-bot/assets/sfx. */
export const SFX = ["none", "beep", "ting", "whoosh", "pop", "cash", "alert", "success", "tick"] as const;
export type Sfx = (typeof SFX)[number];

export const ROLES = ["fresher", "friend", "auto_driver", "guard", "hr", "shopkeeper"] as const;
export type Role = (typeof ROLES)[number];

export const GENDERS = ["male", "female"] as const;
export const OUTFITS = ["formal", "kurti", "hoodie", "blazer", "khaki", "guard", "hr_suit"] as const;
export const OUTFIT_COLORS = ["royal_blue", "sky", "white", "mint", "coral", "mustard", "maroon", "charcoal", "khaki", "lavender", "teal", "rose"] as const;
export const SKIN_TONES = ["light", "wheatish", "medium", "tan", "deep"] as const;
export const HAIR_STYLES = ["short", "side_part", "curly", "spiky", "bald", "cap", "long", "bun", "ponytail", "braid", "bob"] as const;
export const FACIAL_HAIR = ["none", "moustache", "stubble", "beard"] as const;
export const PROPS = ["none", "resume_folder", "backpack", "smartphone", "stopwatch", "auto_wheel", "clipboard"] as const;
export const BUILDS = ["slim", "regular", "stout"] as const;

export type Traits = {
  gender: (typeof GENDERS)[number];
  hairStyle: (typeof HAIR_STYLES)[number];
  outfitType: (typeof OUTFITS)[number];
  outfitColor: (typeof OUTFIT_COLORS)[number];
  skinTone: (typeof SKIN_TONES)[number];
  glasses: boolean;
  prop: (typeof PROPS)[number];
  facialHair: (typeof FACIAL_HAIR)[number];
  build: (typeof BUILDS)[number];
};

/** The four free Indian neural voices the renderer uses (edge-tts). */
export const VOICES = ["te-IN-MohanNeural", "te-IN-ShrutiNeural", "en-IN-PrabhatNeural", "en-IN-NeerjaNeural"] as const;
export type Voice = (typeof VOICES)[number];

export type CastMember = {
  id: string;
  name: string;
  role: Role;
  /** Which language the character mostly speaks; decides the voice and which text is synthesised. */
  language: "telugu" | "english";
  voice: Voice;
  /** edge-tts prosody, e.g. "+8%" and "-10Hz". */
  rate: string;
  pitch: string;
  traits: Traits;
};

export type Line = {
  speaker: string;
  emotion: Emotion;
  /** Tenglish in Latin script: speech bubble and karaoke captions. */
  dialogue: string;
  /** The same line for a Telugu voice: Telugu words in Telugu script. */
  spoken: string;
  /** The text the voice engine reads (spoken for Telugu voices, dialogue for English ones). */
  tts: string;
  shot: Shot;
  sfx: Sfx;
  /** Comic badge shown with the sound effect, e.g. "BEEP BEEP!". Empty for none. */
  callout: string;
};

export const ACT_TITLES = ["Hook Problem", "Escalation", "Valky App Demo", "Happy Ending"] as const;

export type Act = {
  act: 1 | 2 | 3 | 4;
  title: (typeof ACT_TITLES)[number];
  scene: SceneKey;
  weather: Weather;
  timeOfDay: TimeOfDay;
  lines: Line[];
};

export const OVERLAY_KINDS = [
  "route_fares",
  "gate_alert",
  "print_food",
  "resume_fix",
  "day1_questions",
  "cooldown",
  "eligibility_filters",
  "pitch",
  "arrival",
  "ctc_script",
  "roommate_split",
  "weekly_roundup",
  "offer_checklist",
  "weekend_check",
] as const;
export type OverlayKind = (typeof OVERLAY_KINDS)[number];

export type OverlayRow = { label: string; value: string; tone: "plain" | "good" | "warn" | "brand" };
/** The Valky screen shown in the demo act. Built in code from live facts, never by the model. */
export type Overlay = { kind: OverlayKind; title: string; rows: OverlayRow[]; badge: string | null; footnote: string | null };

export type ReelCard =
  | { kind: "walkin"; monogram: string; company: string; role: string; area: string; time: string; verified: "Direct" | "Verified"; badge: string | null }
  | { kind: "tip"; title: string; body: string; badge: string | null };

/* ---------- Live facts ---------- */

export type FareFact = {
  from: string;
  to: string;
  km: number;
  transit: "Metro" | "City Bus";
  metro: number;
  bike: number;
  auto: number;
  cab: number;
  /** Cab shared by three, each. */
  split3: number;
  /** Auto fare minus the cheap public fare. */
  saved: number;
};

export type ReelWalkin = {
  company: string;
  role: string;
  area: string;
  city: string;
  landmark: string | null;
  /** "9:00 AM – 12:00 PM" */
  time: string;
  /** Hosted by the employer itself. */
  direct: boolean;
  salary: string | null;
  eligibility: string | null;
  skills: string[];
  /** Consecutive days the drive runs, and which of them the reel date is. */
  days: number;
  dayNumber: number;
  fare: FareFact | null;
};

export type Day1Brief = { company: string; day: number; attendees: number; rounds: string[]; questions: string[] };

export type ReelStats = {
  /** The day the reel is about (tomorrow, India time), YYYY-MM-DD. */
  date: string;
  weekday: string;
  offDay: { kind: "weekend" | "holiday"; label: string } | null;
  city: string;
  /**
   * "sample": the app's built-in demonstration listings, which must never be published as real drives.
   * "none": no database is connected and samples were not asked for, so there are no listings at all.
   */
  source: "database" | "sample" | "none";
  tomorrow: { verified: number; total: number; top: ReelWalkin[] };
  week: { verified: number };
  day1: Day1Brief[];
  gate: { closedReports24h: number };
  /** A typical trip in this city, for stories that are not about one listed drive. */
  example: FareFact;
  arrivalHub: string;
};

export type HistoryEntry = {
  date: string;
  angle: string;
  hook: string;
  companies: string[];
  concept?: string;
  cast?: string[];
  scenes?: string[];
  high_retention?: boolean;
  views?: number;
};

export type ReelScript = {
  version: 3;
  generator: "gemini" | "fallback";
  model: string | null;
  warnings: string[];
  /** The day the reel is about, and the day it is posted (both India time). */
  date: string;
  postDate: string;
  dataSource: "database" | "sample" | "none";
  /** False when the script shows demonstration listings: render it, never publish it. */
  publishable: boolean;
  angle: string;
  angleLabel: string;
  /** The earlier five-mode rotation (A to E) this angle belongs to, if any. */
  mode: "A" | "B" | "C" | "D" | "E" | null;
  concept: { dilemma: string; twist: string };
  hook: string;
  cta: { headline: string; line: string };
  cast: CastMember[];
  acts: Act[];
  overlay: Overlay;
  compare: { without: string[]; with: string[] };
  cards: ReelCard[];
  captions: string[];
  youtube: { title: string; description: string; tags: string[] };
  instagram: { caption: string; hashtags: string[] };
  featuredCompanies: string[];
  /** What marketing-bot appends to history.json once the reel is published. */
  historyEntry: Required<Pick<HistoryEntry, "date" | "angle" | "hook" | "companies" | "concept" | "cast" | "scenes">> & { title: string };
  stats: ReelStats;
};
