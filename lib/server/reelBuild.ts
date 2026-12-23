/**
 * The parts of a Reel script that are decided in code, never by the model: who is in the
 * cast and which voice they get, what the Valky screen shows, the walk-in cards, and the
 * final assembly with its legal clean-up.
 */
import { NAME_POOLS, cleanText, pickFresh, seedOf, type AngleDef } from "./reelRules";
import type { Act, CastMember, HistoryEntry, Overlay, OverlayRow, ReelCard, ReelScript, ReelStats, Role, Traits, Voice } from "./reelTypes";

export const CTA_LINE = "Search Valky • Link in Bio";
export const CTA_HEADLINE = "Install Valky";
/** How the closing line is said aloud. */
export const CTA_SPOKEN = "Search Valky, link in bio!";

/* ---------- Cast and voices ---------- */

export type PreCast = Omit<CastMember, "traits"> & { gender: "male" | "female" };

const VOICE_OF: Record<"telugu" | "english", Record<"male" | "female", Voice>> = {
  telugu: { male: "te-IN-MohanNeural", female: "te-IN-ShrutiNeural" },
  english: { male: "en-IN-PrabhatNeural", female: "en-IN-NeerjaNeural" },
};

const SUPPORT: Record<Exclude<Role, "fresher" | "friend">, { male: string; female: string; language: "telugu" | "english"; pitch: string; rate: string; fixed?: "male" }> = {
  auto_driver: { male: "Auto Anna", female: "Auto Anna", language: "telugu", pitch: "-10Hz", rate: "+4%", fixed: "male" },
  guard: { male: "Security Anna", female: "Security Anna", language: "telugu", pitch: "-14Hz", rate: "+0%", fixed: "male" },
  hr: { male: "HR Sir", female: "HR Madam", language: "english", pitch: "+0Hz", rate: "+4%" },
  shopkeeper: { male: "Shop Anna", female: "Shop Akka", language: "telugu", pitch: "-6Hz", rate: "+6%" },
};

const recentNames = (history: HistoryEntry[]) => new Set(history.slice(-3).flatMap((h) => h.cast ?? []).map((n) => n.toLowerCase()));

/**
 * Casts the day's story: a lead fresher, the friend who shows Valky, and optionally one
 * supporting character. Names and genders rotate with the date and avoid the last three
 * reels, and no two characters share a voice unless all four are taken.
 */
export function castFor(postDate: string, history: HistoryEntry[], support: Role | null): PreCast[] {
  const seed = seedOf(postDate);
  const dayIndex = Math.floor(Date.parse(`${postDate}T00:00:00Z`) / 86400000);
  const avoid = recentNames(history);
  const leadGender = dayIndex % 2 === 0 ? "male" : "female";
  const friendGender = (seed >>> 3) % 2 === 0 ? "male" : "female";

  const lead: PreCast = {
    id: "c1",
    // Genders alternate daily, so each pool advances every second day and is used up before it repeats.
    name: pickFresh(leadGender === "male" ? NAME_POOLS.maleFresher : NAME_POOLS.femaleFresher, Math.floor(dayIndex / 2), avoid),
    role: "fresher",
    gender: leadGender,
    language: "telugu",
    voice: VOICE_OF.telugu[leadGender],
    rate: "+10%",
    pitch: "+0Hz",
  };
  // A friend of the same gender takes the English voice, so the two never sound alike.
  const friendLanguage = friendGender === leadGender ? "english" : "telugu";
  const friend: PreCast = {
    id: "c2",
    name: pickFresh(friendGender === "male" ? NAME_POOLS.maleFriend : NAME_POOLS.femaleFriend, seed >>> 5, avoid),
    role: "friend",
    gender: friendGender,
    language: friendLanguage,
    voice: VOICE_OF[friendLanguage][friendGender],
    rate: "+8%",
    pitch: "+0Hz",
  };
  const cast = [lead, friend];

  if (support && support !== "fresher" && support !== "friend") {
    const def = SUPPORT[support];
    const gender = def.fixed ?? ((seed >>> 9) % 2 === 0 ? "male" : "female");
    const taken = new Set(cast.map((c) => c.voice));
    const other = def.language === "telugu" ? "english" : "telugu";
    const language = !taken.has(VOICE_OF[def.language][gender]) ? def.language : !taken.has(VOICE_OF[other][gender]) ? other : def.language;
    cast.push({ id: "c3", name: def[gender], role: support, gender, language, voice: VOICE_OF[language][gender], rate: def.rate, pitch: def.pitch });
  }
  return cast;
}

/** A sensible look for each role, used when the model leaves a trait out or picks an impossible one. */
export function defaultTraits(member: PreCast, seed: number): Traits {
  const male = member.gender === "male";
  const pick = <T,>(list: readonly T[], shift: number) => list[(seed >>> shift) % list.length];
  const base: Traits = {
    gender: member.gender,
    hairStyle: male ? pick(["short", "side_part", "curly", "spiky"] as const, 2) : pick(["long", "bun", "ponytail", "braid", "bob"] as const, 2),
    outfitType: male ? "formal" : pick(["kurti", "blazer", "formal"] as const, 4),
    outfitColor: pick(["royal_blue", "sky", "mint", "coral", "lavender", "teal", "mustard", "rose"] as const, 6),
    skinTone: pick(["wheatish", "medium", "tan", "light", "deep"] as const, 8),
    glasses: (seed >>> 11) % 3 === 0,
    prop: "none",
    facialHair: male ? pick(["none", "none", "stubble", "moustache"] as const, 13) : "none",
    build: pick(["regular", "slim", "regular", "stout"] as const, 15),
  };
  return roleTraits(member, base);
}

/** Role decides the uniform and what the character carries; the rest is free. */
export function roleTraits(member: PreCast, traits: Traits): Traits {
  const t: Traits = { ...traits, gender: member.gender };
  if (member.gender === "female") t.facialHair = "none";
  switch (member.role) {
    case "auto_driver":
      return { ...t, outfitType: "khaki", outfitColor: "khaki", prop: "auto_wheel", glasses: false };
    case "guard":
      return { ...t, outfitType: "guard", outfitColor: "charcoal", prop: "clipboard", hairStyle: "cap" };
    case "hr":
      return { ...t, outfitType: "hr_suit", prop: t.prop === "stopwatch" ? "stopwatch" : "clipboard" };
    case "shopkeeper":
      return { ...t, outfitType: t.outfitType === "khaki" || t.outfitType === "guard" || t.outfitType === "hr_suit" ? "formal" : t.outfitType, prop: "none" };
    case "friend":
      // The friend is the one holding Valky.
      return { ...t, outfitType: t.outfitType === "khaki" || t.outfitType === "guard" ? "hoodie" : t.outfitType, prop: "smartphone" };
    default:
      return {
        ...t,
        outfitType: t.outfitType === "khaki" || t.outfitType === "guard" || t.outfitType === "hr_suit" ? "formal" : t.outfitType,
        prop: t.prop === "backpack" ? "backpack" : "resume_folder",
      };
  }
}

/* ---------- The Valky screen in the demo act ---------- */

const row = (label: string, value: string, tone: OverlayRow["tone"] = "plain"): OverlayRow => ({ label, value, tone });
const short = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/** What the phone shows in act 3: the real feature for this angle, filled with today's facts. */
export function buildOverlay(angle: AngleDef, stats: ReelStats): Overlay {
  const first = stats.tomorrow.top[0] ?? null;
  const fare = first?.fare ?? stats.example;
  switch (angle.overlay) {
    case "route_fares":
      return {
        kind: "route_fares",
        title: "Route & Fares",
        rows: [row(fare.transit, `₹${fare.metro}`, "good"), row("Bike taxi", `₹${fare.bike}`), row("Auto", `₹${fare.auto}`, "warn")],
        badge: fare.saved > 0 ? `Save ₹${fare.saved}` : null,
        footnote: `${fare.from} → ${fare.to} · estimates`,
      };
    case "gate_alert": {
      const next = stats.tomorrow.top[1] ?? null;
      return {
        kind: "gate_alert",
        title: "Live Gate",
        rows: [
          row("Candidate Alert", "3 reports · 45 min", "warn"),
          row("At the gate?", "I'm Here — Still Open"),
          row("Nearby pivot", next ? short(`${next.role} · ${next.area}`, 34) : "Next verified drive", "good"),
        ],
        badge: "Pivot under 3 km",
        footnote: "Reported by candidates. Valky never marks a drive cancelled.",
      };
    }
    case "print_food":
      return {
        kind: "print_food",
        title: "Print & Food",
        rows: [row("Print shop", "₹2 / page", "good"), row("2 resumes + ID copy", "₹10"), row("Tiffin / meals", "under ₹80", "good")],
        badge: "Near your venue",
        footnote: "Prices are typical estimates",
      };
    case "resume_fix": {
      const skills = first?.skills.slice(0, 3) ?? [];
      return {
        kind: "resume_fix",
        title: "Resume Studio",
        rows: [
          row("Missing keywords", skills.length ? short(skills.join(" · "), 34) : "Shown for your role", "warn"),
          row("Bullet rewrite", "1 tap", "good"),
          row("First template", "Free", "good"),
        ],
        badge: "1st free",
        footnote: "Runs in your browser. Your resume is not uploaded.",
      };
    }
    case "day1_questions": {
      const brief = stats.day1.find((d) => d.questions.length > 0) ?? null;
      const questions = brief?.questions.slice(0, 2) ?? [];
      return {
        kind: "day1_questions",
        title: "Day-1 Insider Brief",
        rows: [
          ...questions.map((q) => row("Asked on Day 1", short(q, 60), "brand")),
          row("Rounds seen", brief?.rounds.length ? brief.rounds.join(" → ") : "Shared by attendees"),
        ],
        badge: brief ? `${brief.attendees} attendees` : null,
        footnote: "Shared by people who attended. Questions can change.",
      };
    }
    case "cooldown":
      return {
        kind: "cooldown",
        title: "Cooldown Check",
        rows: [row("Attended this company?", "Valky remembers"), row("Cooldown", "90 days", "warn"), row("Better option", "Another verified drive", "good")],
        badge: "Trip saved",
        footnote: "Policies differ by company. Confirm with HR.",
      };
    case "eligibility_filters":
      return {
        kind: "eligibility_filters",
        title: "Eligibility Filters",
        rows: [row("Career gap accepted", "On", "good"), row("Backlogs allowed", "On", "good"), row("No 60% cut-off", "On", "good")],
        badge: "Only drives you can clear",
        footnote: "Read from each listing's eligibility line",
      };
    case "pitch":
      return {
        kind: "pitch",
        title: "30-Sec Gate Pitch",
        rows: [row("Name + degree", "5 sec"), row("One project + skill", "15 sec", "brand"), row("Why this role", "10 sec")],
        badge: "00:30",
        footnote: "Practise aloud with the timer",
      };
    case "arrival":
      return {
        kind: "arrival",
        title: "Out-of-Station Start",
        rows: [row("Start hub", stats.arrivalHub, "brand"), row(`${fare.transit} to venue`, `₹${fare.metro}`, "good"), row("Auto asks", `₹${fare.auto}`, "warn")],
        badge: "Arrival preset",
        footnote: "Fares are estimates",
      };
    case "ctc_script":
      return {
        kind: "ctc_script",
        title: "Expected CTC Script",
        rows: [
          row("Listing says", first?.salary ? short(first.salary, 24) : "Standard fresher package", "brand"),
          row("Line 1", "My first priority is to learn"),
          row("Line 2", "Comfortable with your fresher package", "good"),
        ],
        badge: "2 polite sentences",
        footnote: "Never quote a figure you cannot explain",
      };
    case "roommate_split":
      return {
        kind: "roommate_split",
        title: "Roommate Split",
        rows: [row("Cab total", `₹${fare.cab}`), row("3 sharing", `₹${fare.split3} each`, "good"), row("Solo auto", `₹${fare.auto}`, "warn")],
        badge: `₹${fare.split3} each`,
        footnote: `${fare.from} → ${fare.to} · estimates`,
      };
    case "weekly_roundup":
      return {
        kind: "weekly_roundup",
        title: "This Week",
        rows: [row("Verified walk-ins", String(stats.week.verified), "brand"), row("Tomorrow", String(stats.tomorrow.verified), "good"), row("City", stats.city)],
        badge: "Verified only",
        footnote: "Counts from Valky listings",
      };
    case "offer_checklist":
      return {
        kind: "offer_checklist",
        title: "Offer Safety Checklist",
        rows: [row("Original certificates", "Never hand over", "warn"), row("Processing fee", "Never pay", "warn"), row("Offer letter", "On company email", "good")],
        badge: "Got selected?",
        footnote: "A genuine employer does not charge you",
      };
    case "weekend_check":
      return {
        kind: "weekend_check",
        title: "Weekend Guard",
        rows: [row("Drive date", stats.offDay?.label ?? "Weekend", "warn"), row("Before you travel", "Check the source"), row("Unverified?", "Skip the trip", "good")],
        badge: "Check first",
        footnote: "Many offices are closed on off days",
      };
  }
}

const monogram = (company: string) =>
  company
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** On-screen cards: tomorrow's verified walk-ins when there are any, otherwise the takeaways of the Valky screen. */
export function buildCards(stats: ReelStats, overlay: Overlay): ReelCard[] {
  if (stats.tomorrow.top.length) {
    return stats.tomorrow.top.map((w) => ({
      kind: "walkin",
      monogram: monogram(w.company),
      company: w.company,
      role: w.role,
      area: w.area,
      time: w.time,
      verified: w.direct ? "Direct" : "Verified",
      badge: w.fare ? `${w.fare.transit} ₹${w.fare.metro}` : null,
    }));
  }
  return overlay.rows.slice(0, 3).map((r) => ({ kind: "tip", title: r.label, body: r.value, badge: overlay.badge }));
}

/* ---------- Packaging defaults ---------- */

export type Packaging = {
  captions: string[];
  compare: { without: string[]; with: string[] };
  youtube: { title: string; description: string; tags: string[] };
  instagram: { caption: string; hashtags: string[] };
};

export const DISCLAIMER = "Fares and prices are estimates. Check the drive details in the app before you travel. Never pay anyone for a walk-in.";

const BASE_TAGS = ["walk in interview", "freshers jobs", "walk in drive", "telugu jobs", "tenglish", "interview tips", "valky", "job search india"];
const BASE_HASHTAGS = ["walkininterview", "freshersjobs", "walkindrive", "telugujobs", "tenglish", "interviewtips", "valky", "fresherjobs", "btechfreshers", "jobsearchindia", "telugureels", "careertips"];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Packaging written without a model: used by the fallback script and to fill gaps the model leaves. */
export function defaultPackaging(angle: AngleDef, hook: string, stats: ReelStats, overlay: Overlay): Packaging {
  const city = stats.city.split(" /")[0];
  const good = overlay.rows.filter((r) => r.tone === "good" || r.tone === "brand");
  const warn = overlay.rows.filter((r) => r.tone === "warn");
  return {
    captions: [overlay.title, ...overlay.rows.map((r) => `${r.label}: ${r.value}`)].slice(0, 4),
    compare: {
      without: warn.length ? warn.map((r) => `${r.label}: ${r.value}`) : ["Guesswork", "Wasted trip"],
      with: good.length ? good.map((r) => `${r.label}: ${r.value}`) : ["Checked first", "Day saved"],
    },
    youtube: {
      title: `${hook} #Shorts`,
      description: `${angle.label} for freshers in ${city}.\n${CTA_LINE}`,
      tags: [...BASE_TAGS, `${city.toLowerCase()} jobs`, angle.label.toLowerCase()],
    },
    instagram: {
      caption: `${hook}\nMeeku kuda ilage jarigindha? Comment cheyandi.\n${CTA_LINE}`,
      hashtags: [...BASE_HASHTAGS, `${slug(city)}jobs`, slug(angle.label)],
    },
  };
}

const uniq = (list: string[]) => [...new Set(list.filter(Boolean))];

/** Applies the platform limits and the standing lines to whatever packaging was written. */
export function finishPackaging(p: Packaging, fallback: Packaging): Packaging {
  const fit = (list: string[], backup: string[], min: number, max: number, len: number) => {
    const cleaned = uniq(list.map((s) => cleanText(s, { max: len })));
    return (cleaned.length >= min ? cleaned : uniq([...cleaned, ...backup.map((s) => cleanText(s, { max: len }))])).slice(0, max);
  };

  let title = cleanText(p.youtube.title || fallback.youtube.title, { max: 90 }).replace(/[<>]/g, "");
  if (!/#shorts\b/i.test(title)) title = `${cleanText(title, { max: 82 })} #Shorts`;

  const tags = uniq([...p.youtube.tags, ...fallback.youtube.tags].map((t) => cleanText(t, { max: 30 }).toLowerCase().replace(/[#<>,"]/g, "").trim()));
  const kept: string[] = [];
  for (const tag of tags) {
    if (kept.length >= 15 || kept.join(",").length + tag.length > 400) break;
    kept.push(tag);
  }

  const hashtags = uniq([...p.instagram.hashtags, ...fallback.instagram.hashtags].map((h) => h.toLowerCase().replace(/[^a-z0-9_\u0C00-\u0C7F]/g, ""))).filter((h) => h.length > 1 && h.length <= 30);

  const description = cleanText(p.youtube.description || fallback.youtube.description, { emoji: true, max: 600 });
  const caption = cleanText(p.instagram.caption || fallback.instagram.caption, { emoji: true, max: 700 });

  return {
    captions: fit(p.captions, fallback.captions, 3, 5, 40),
    compare: {
      without: fit(p.compare.without, fallback.compare.without, 2, 3, 30),
      with: fit(p.compare.with, fallback.compare.with, 2, 3, 30),
    },
    youtube: {
      title,
      description: [description, description.includes(CTA_LINE) ? "" : CTA_LINE, DISCLAIMER].filter(Boolean).join("\n\n"),
      tags: kept,
    },
    instagram: {
      caption: [caption, caption.includes(CTA_LINE) ? "" : CTA_LINE, DISCLAIMER].filter(Boolean).join("\n\n"),
      hashtags: hashtags.slice(0, 18),
    },
  };
}

/* ---------- Assembly ---------- */

export type ScriptParts = {
  generator: ReelScript["generator"];
  model: string | null;
  warnings: string[];
  postDate: string;
  angle: AngleDef;
  stats: ReelStats;
  concept: { dilemma: string; twist: string };
  hook: string;
  cast: CastMember[];
  acts: Act[];
  overlay: Overlay;
  packaging: Packaging;
};

export function assembleScript(p: ScriptParts): ReelScript {
  const cards = buildCards(p.stats, p.overlay);
  const companies = cards.flatMap((c) => (c.kind === "walkin" ? [c.company] : []));
  return {
    version: 3,
    generator: p.generator,
    model: p.model,
    warnings: p.warnings,
    date: p.stats.date,
    postDate: p.postDate,
    dataSource: p.stats.source,
    // Demonstration listings are fictional: a script built on them is for test renders only.
    publishable: p.stats.source !== "sample",
    angle: p.angle.key,
    angleLabel: p.angle.label,
    mode: p.angle.mode,
    concept: p.concept,
    hook: p.hook,
    cta: { headline: CTA_HEADLINE, line: CTA_LINE },
    cast: p.cast,
    acts: p.acts,
    overlay: p.overlay,
    compare: p.packaging.compare,
    cards,
    captions: p.packaging.captions,
    youtube: p.packaging.youtube,
    instagram: p.packaging.instagram,
    featuredCompanies: companies,
    historyEntry: {
      date: p.postDate,
      angle: p.angle.key,
      hook: p.hook,
      companies,
      concept: cleanText(p.concept.dilemma, { max: 200 }),
      cast: p.cast.map((c) => c.name),
      scenes: p.acts.map((a) => a.scene),
      title: p.packaging.youtube.title,
    },
    stats: p.stats,
  };
}
