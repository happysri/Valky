/**
 * The built-in Reel script, written without a model. The API returns it (marked
 * generator: "fallback") when Gemini is unavailable or its answer fails the rules twice,
 * so the daily reel never depends on a single model call. The same stories double as the
 * test fixture for the renderer.
 *
 * Five stories, one for each angle of the original A-to-E rotation that can always be told.
 */
import { finishActs } from "./reel";
import { assembleScript, buildOverlay, castFor, defaultPackaging, defaultTraits, finishPackaging, type PreCast } from "./reelBuild";
import { allowedAmounts, allowedAngles, angleOf, repeatedHook, seedOf, type AngleDef } from "./reelRules";
import type { CastMember, Emotion, FareFact, HistoryEntry, ReelScript, ReelStats, Sfx, Shot, TimeOfDay, Weather } from "./reelTypes";

/** A line in both registers: Telugu-led Tenglish (Latin script, then Telugu script for the voice) and Indian English. */
type Say = { te: [dialogue: string, spoken: string]; en: string };
type Beat = { who: "lead" | "friend" | "support"; emotion: Emotion; say: Say; shot?: Shot; sfx?: Sfx; callout?: string };
type Story = { hooks: string[]; dilemma: string; twist: string; weather: Weather; timeOfDay: TimeOfDay; acts: [Beat[], Beat[], Beat[], Beat[]] };
type StoryInput = { lead: string; fare: FareFact; sirMadam: string };

const CTA = "Search Valky, link in bio!";

const STORIES: Record<string, (i: StoryInput) => Story> = {
  route_saver: ({ lead, fare }) => ({
    hooks: [`Auto ₹${fare.auto}? ${fare.transit} lo ₹${fare.metro} ye!`, `Interview ki ₹${fare.auto} auto aa? Aagu!`, `Same gate, ₹${fare.saved} takkuva. Ela?`],
    dilemma: `${lead} is about to pay ₹${fare.auto} for an auto to a walk-in when the ${fare.transit} goes to the same place for ₹${fare.metro}.`,
    twist: "The roommate checks the route on Valky at the signal, seconds before the auto pulls away.",
    weather: "clear",
    timeOfDay: "morning",
    acts: [
      [
        { who: "lead", emotion: "panicked", say: { te: [`Anna, ${fare.to} ki entha?`, `అన్నా, ${fare.to} కి ఎంత?`], en: `Anna, how much to ${fare.to}?` } },
        {
          who: "support",
          emotion: "proud",
          shot: "close",
          sfx: "beep",
          callout: "BEEP BEEP!",
          say: { te: [`₹${fare.auto} avthundi, traffic full undi!`, `₹${fare.auto} అవుతుంది, traffic full ఉంది!`], en: `It will be ₹${fare.auto}. Full traffic today!` },
        },
      ],
      [
        {
          who: "lead",
          emotion: "stressed",
          shot: "close",
          say: { te: [`Roju ₹${fare.auto} ante month end ki pocket khali!`, `రోజూ ₹${fare.auto} అంటే month end కి pocket ఖాళీ!`], en: `₹${fare.auto} every day? My pocket is empty by month end!` },
        },
        {
          who: "friend",
          emotion: "excited",
          sfx: "ting",
          callout: "TING!",
          say: { te: [`Arey ${lead}, aagu! Mundu Valky lo route chudu.`, `అరేయ్ ${lead}, ఆగు! ముందు Valky లో route చూడు.`], en: `Arey ${lead}, wait! Check the route on Valky first.` },
        },
      ],
      [
        {
          who: "friend",
          emotion: "happy",
          shot: "phone",
          say: {
            te: [`Chudu, ${fare.transit} lo ₹${fare.metro} ye. Same venue daggara digutham.`, `చూడు, ${fare.transit} లో ₹${fare.metro} యే. Same venue దగ్గర దిగుతాం.`],
            en: `See, the ${fare.transit} is just ₹${fare.metro}. It stops near the same venue.`,
          },
        },
        {
          who: "lead",
          emotion: "shocked",
          shot: "close",
          sfx: "cash",
          callout: `SAVED ₹${fare.saved}!`,
          say: { te: [`Enti, ₹${fare.saved} save aa? Idi mundhe cheppachu ga!`, `ఏంటి, ₹${fare.saved} save ఆ? ఇది ముందే చెప్పచ్చు గా!`], en: `What, ₹${fare.saved} saved? You could have told me earlier!` },
        },
      ],
      [
        { who: "lead", emotion: "proud", say: { te: ["Time ki reach ayya, pocket lo dabbulu kuda safe!", "Time కి reach అయ్యా, pocket లో డబ్బులు కూడా safe!"], en: "Reached on time, and the money is still in my pocket!" } },
        {
          who: "friend",
          emotion: "happy",
          shot: "close",
          sfx: "success",
          say: { te: [`Route, fares anni Valky lo unnayi. ${CTA}`, `Route, fares అన్నీ Valky లో ఉన్నాయి. ${CTA}`], en: `Routes and fares are all on Valky. ${CTA}` },
        },
      ],
    ],
  }),

  gate_closure_pivot: () => ({
    hooks: ['Gate daggara "Slots Full" board? Next enti?', "Rendu gantalu travel, gate close!", "Slots full aithe roju waste kaadu"],
    dilemma: "After a long trip the lead reaches the IT park gate to find a 'Slots Full' board and is about to go home with the day wasted.",
    twist: "Three other candidates had already reported it on Valky, which also shows another verified drive a short ride away.",
    weather: "rain",
    timeOfDay: "day",
    acts: [
      [
        {
          who: "support",
          emotion: "neutral",
          sfx: "alert",
          callout: "SLOTS FULL!",
          say: { te: ["Slots full! Inka evarini lopaliki pampamu.", "Slots full! ఇంక ఎవరినీ లోపలికి పంపము."], en: "Slots are full! Nobody else goes in today." },
        },
        { who: "lead", emotion: "panicked", shot: "close", say: { te: ["Anna please, rendu gantalu travel chesi vachanu!", "అన్నా please, రెండు గంటలు travel చేసి వచ్చాను!"], en: "Anna please, I travelled two hours for this!" } },
      ],
      [
        { who: "lead", emotion: "stressed", shot: "close", say: { te: ["Charges waste, roju antha waste...", "Charges waste, రోజంతా waste..."], en: "Fare wasted, the whole day wasted..." } },
        {
          who: "friend",
          emotion: "excited",
          sfx: "ting",
          callout: "TING!",
          say: { te: ["Appude intiki vellaku! Valky lo Live Gate chudu.", "అప్పుడే ఇంటికి వెళ్ళకు! Valky లో Live Gate చూడు."], en: "Don't go home yet! Open Live Gate on Valky." },
        },
      ],
      [
        {
          who: "friend",
          emotion: "happy",
          shot: "phone",
          say: {
            te: ["Mugguru candidates report chesaru. Pakkane inko verified drive undi, chudu.", "ముగ్గురు candidates report చేశారు. పక్కనే ఇంకో verified drive ఉంది, చూడు."],
            en: "Three candidates reported it. And look, another verified drive is close by.",
          },
        },
        { who: "lead", emotion: "relieved", shot: "close", sfx: "whoosh", callout: "PIVOT!", say: { te: ["Ante ee roju waste kaaledu annamata!", "అంటే ఈ రోజు waste కాలేదు అన్నమాట!"], en: "So the day is not wasted after all!" } },
      ],
      [
        { who: "lead", emotion: "proud", sfx: "success", say: { te: ["Rendo drive lo token dorikindi, first round aipoyindi!", "రెండో drive లో token దొరికింది, first round అయిపోయింది!"], en: "Got a token at the second drive, first round done!" } },
        {
          who: "friend",
          emotion: "happy",
          shot: "close",
          say: { te: [`Gate alerts Valky lo candidates ey istharu. ${CTA}`, `Gate alerts Valky లో candidates ఏ ఇస్తారు. ${CTA}`], en: `Gate alerts on Valky come from candidates. ${CTA}` },
        },
      ],
    ],
  }),

  print_tiffin_hack: () => ({
    hooks: ["Repu interview, resume print ledu!", "Page ki ₹2 print, ₹80 lopu tiffin", "Resume print marchipoyava? Idi chudu"],
    dilemma: "The night before a walk-in the lead realises there is no printed resume, every shop near the PG is shut, and breakfast money is tight.",
    twist: "The fix is not near the PG at all: Valky lists the print shop and the budget tiffin beside the venue.",
    weather: "clear",
    timeOfDay: "morning",
    acts: [
      [
        { who: "lead", emotion: "panicked", shot: "close", sfx: "alert", callout: "OH NO!", say: { te: ["Repu interview, resume print okkati kuda ledu!", "రేపు interview, resume print ఒక్కటి కూడా లేదు!"], en: "Interview tomorrow and not one printed resume!" } },
        { who: "friend", emotion: "confused", say: { te: ["Ippuda? Mana PG daggara shops anni close ra.", "ఇప్పుడా? మన PG దగ్గర shops అన్నీ close రా."], en: "Now? Every shop near our PG is closed, ra." } },
      ],
      [
        {
          who: "lead",
          emotion: "stressed",
          say: { te: ["Venue daggara print shop ekkado teliyadu, aakali kuda!", "Venue దగ్గర print shop ఎక్కడో తెలియదు, ఆకలి కూడా!"], en: "No idea where a print shop is near the venue, and I am hungry too!" },
        },
      ],
      [
        {
          who: "friend",
          emotion: "excited",
          shot: "phone",
          sfx: "ting",
          callout: "TING!",
          say: { te: ["Valky lo nearest print shop chudu, page ki ₹2 ye.", "Valky లో nearest print shop చూడు, page కి ₹2 యే."], en: "Valky shows the nearest print shop, ₹2 a page." },
        },
        {
          who: "support",
          emotion: "happy",
          shot: "close",
          sfx: "pop",
          callout: "₹2 / PAGE",
          say: { te: ["Rendu resume copies, ID copy... motham ₹10!", "రెండు resume copies, ID copy... మొత్తం ₹10!"], en: "Two resume copies and an ID copy... ₹10 in all!" },
        },
      ],
      [
        { who: "lead", emotion: "relieved", say: { te: ["Print aipoyindi, ₹80 lopu tiffin kuda dorikindi!", "Print అయిపోయింది, ₹80 లోపు tiffin కూడా దొరికింది!"], en: "Prints done, and a tiffin under ₹80 too!" } },
        {
          who: "friend",
          emotion: "happy",
          shot: "close",
          sfx: "success",
          say: { te: [`Ye venue daggara aina print, tiffin Valky lo. ${CTA}`, `ఏ venue దగ్గర అయినా print, tiffin Valky లో. ${CTA}`], en: `Print and food near any venue, on Valky. ${CTA}` },
        },
      ],
    ],
  }),

  resume_ats_fix: ({ sirMadam }) => ({
    hooks: ["Skills unnayi, resume lo levu!", "Resume lo ee keywords miss aithe?", "5 seconds lo resume keyword fix"],
    dilemma: "The lead knows the skills a role needs, but the resume never mentions them, so the screening desk passes over it.",
    twist: "It was never a skills problem. It was a keyword problem, fixed on the bed in the PG room the night before the next drive.",
    weather: "clear",
    timeOfDay: "day",
    acts: [
      [
        {
          who: "support",
          emotion: "neutral",
          shot: "close",
          sfx: "alert",
          callout: "HMM...",
          say: { te: ["Mee resume lo ee role skills ey kanipinchatledu.", "మీ resume లో ఈ role skills ఏ కనిపించట్లేదు."], en: "Your resume does not mention the skills for this role." },
        },
        { who: "lead", emotion: "shocked", shot: "close", say: { te: [`Kaani naaku aa skills anni vachu ${sirMadam}!`, `కానీ నాకు ఆ skills అన్నీ వచ్చు ${sirMadam}!`], en: `But I know all those skills, ${sirMadam}!` } },
      ],
      [
        { who: "lead", emotion: "stressed", say: { te: ["Skills unnayi, kaani resume lo raayatam marchipoya...", "Skills ఉన్నాయి, కానీ resume లో రాయటం మర్చిపోయా..."], en: "I have the skills, I just never wrote them in the resume..." } },
        {
          who: "friend",
          emotion: "excited",
          shot: "close",
          sfx: "ting",
          callout: "TING!",
          say: { te: ["Adi keyword problem ra. Valky Resume Studio lo role select chey.", "అది keyword problem రా. Valky Resume Studio లో role select చెయ్."], en: "That is a keyword problem. Pick the role in Valky Resume Studio." },
        },
      ],
      [
        {
          who: "friend",
          emotion: "happy",
          shot: "phone",
          say: {
            te: ["Chudu, missing keywords chupistundi, bullet kuda rewrite chestundi.", "చూడు, missing keywords చూపిస్తుంది, bullet కూడా rewrite చేస్తుంది."],
            en: "See, it lists the missing keywords and rewrites the bullet.",
          },
        },
        { who: "lead", emotion: "excited", shot: "close", sfx: "pop", callout: "1ST FREE", say: { te: ["First template free aa? Ippude download chestha!", "First template free ఆ? ఇప్పుడే download చేస్తా!"], en: "The first template is free? Downloading it now!" } },
      ],
      [
        { who: "support", emotion: "happy", shot: "close", sfx: "success", say: { te: ["Ippudu resume clear ga undi. Kurchondi.", "ఇప్పుడు resume clear గా ఉంది. కూర్చోండి."], en: "Now the resume is clear. Please sit." } },
        { who: "lead", emotion: "proud", say: { te: [`Keywords fix chesa, confidence vachindi! ${CTA}`, `Keywords fix చేశా, confidence వచ్చింది! ${CTA}`], en: `Fixed the keywords, found my confidence! ${CTA}` } },
      ],
    ],
  }),

  thirty_sec_pitch: ({ lead }) => ({
    hooks: ['"Tell me about yourself" ki blank aa?', "30 seconds lo self intro ready", "Gate daggara intro adigithe?"],
    dilemma: "Asked for a 30-second self-introduction, the lead goes completely blank despite knowing everything.",
    twist: "The lead practises the timed pitch three times on the Metro platform on the way to the next drive.",
    weather: "clear",
    timeOfDay: "day",
    acts: [
      [
        {
          who: "support",
          emotion: "neutral",
          shot: "close",
          sfx: "tick",
          callout: "00:30",
          say: { te: ["Mee gurinchi cheppandi. 30 seconds unnayi.", "మీ గురించి చెప్పండి. 30 seconds ఉన్నాయి."], en: "Tell me about yourself. You have 30 seconds." },
        },
        { who: "lead", emotion: "panicked", shot: "close", say: { te: ["Nenu... naa peru... adi...", "నేను... నా పేరు... అది..."], en: "I... my name... that is..." } },
      ],
      [
        { who: "lead", emotion: "stressed", say: { te: ["Anni telusu, kaani aa time ki mind blank aipoyindi!", "అన్నీ తెలుసు, కానీ ఆ time కి mind blank అయిపోయింది!"], en: "I knew everything, but my mind went blank right then!" } },
        {
          who: "friend",
          emotion: "excited",
          shot: "close",
          sfx: "ting",
          callout: "TING!",
          say: { te: ["Time petti practice cheyali ra. Valky lo 30-second pitch try chey.", "Time పెట్టి practice చెయ్యాలి రా. Valky లో 30-second pitch try చెయ్."], en: "You have to practise with a timer. Try the 30-second pitch on Valky." },
        },
      ],
      [
        {
          who: "friend",
          emotion: "happy",
          shot: "phone",
          say: { te: ["Peru, degree, oka project, ee role enduku. Anthe!", "పేరు, degree, ఒక project, ఈ role ఎందుకు. అంతే!"], en: "Name and degree, one project, why this role. That is all!" },
        },
        { who: "lead", emotion: "excited", shot: "close", sfx: "pop", callout: "3 TAKES!", say: { te: ["Platform meedhe moodu saarlu practice chesa!", "Platform మీదే మూడు సార్లు practice చేశా!"], en: "Practised it three times right here on the platform!" } },
      ],
      [
        { who: "lead", emotion: "proud", shot: "close", say: { te: [`Good morning! Nenu ${lead}, B.Tech fresher...`, `Good morning! నేను ${lead}, B.Tech fresher...`], en: `Good morning! I am ${lead}, a B.Tech fresher...` } },
        { who: "friend", emotion: "happy", sfx: "success", say: { te: [`Pitch ready aithe confidence automatic! ${CTA}`, `Pitch ready అయితే confidence automatic! ${CTA}`], en: `When the pitch is ready, the confidence follows! ${CTA}` } },
      ],
    ],
  }),
};

export const FALLBACK_ANGLES = Object.keys(STORIES);

/** Monday to Friday: the A-to-E rotation. Index = day of week, Sunday first. */
const WEEKDAY = ["thirty_sec_pitch", "route_saver", "gate_closure_pivot", "print_tiffin_hack", "resume_ats_fix", "thirty_sec_pitch", "route_saver"];

function pickAngle(stats: ReelStats, history: HistoryEntry[], postWeekday: number, forced?: string): AngleDef {
  if (forced && STORIES[forced]) return angleOf(forced)!;
  const fresh = new Set(allowedAngles(stats, history).map((a) => a.key));
  const order = [WEEKDAY[postWeekday], ...FALLBACK_ANGLES];
  if (history.length === 0) return angleOf(order[0])!;
  const lastUsed = (key: string) => history.map((h) => h.angle).lastIndexOf(key);
  const pool = FALLBACK_ANGLES.filter((k) => fresh.has(k));
  const from = pool.length ? pool : FALLBACK_ANGLES;
  return angleOf([...from].sort((a, b) => lastUsed(a) - lastUsed(b) || order.indexOf(a) - order.indexOf(b))[0])!;
}

export type FallbackOptions = { stats: ReelStats; history: HistoryEntry[]; postDate: string; forceAngle?: string; warnings?: string[] };

export function fallbackReel(o: FallbackOptions): ReelScript {
  const [y, m, d] = o.postDate.split("-").map(Number);
  const angle = pickAngle(o.stats, o.history, new Date(y, m - 1, d, 12).getDay(), o.forceAngle);
  const seed = seedOf(o.postDate);
  const cast: PreCast[] = castFor(o.postDate, o.history, angle.support);
  const [lead, friend, support] = cast;
  const overlay = buildOverlay(angle, o.stats);
  const fare = o.stats.tomorrow.top[0]?.fare ?? o.stats.example;
  const story = STORIES[angle.key]({ lead: lead.name, fare, sirMadam: support?.gender === "female" ? "madam" : "sir" });

  const member = (who: Beat["who"]) => (who === "lead" ? lead : who === "friend" ? friend : (support ?? friend));
  const rawActs = story.acts.map((beats) => ({
    lines: beats.map((b) => {
      const speaker = member(b.who);
      const telugu = speaker.language === "telugu";
      return {
        speaker: speaker.id,
        emotion: b.emotion,
        dialogue: telugu ? b.say.te[0] : b.say.en,
        spoken: telugu ? b.say.te[1] : b.say.en,
        shot: b.shot ?? "wide",
        sfx: b.sfx ?? "none",
        callout: b.callout ?? "",
      };
    }),
  }));
  const acts = finishActs(rawActs, cast, { scenes: angle.scenes, weather: story.weather, timeOfDay: story.timeOfDay }, { amounts: allowedAmounts(o.stats, overlay) });
  // The stories are fixed text: failing our own rules is a programming error, not a runtime condition.
  if (!acts.ok) throw new Error(`Built-in reel story "${angle.key}" broke a rule: ${acts.reason}`);

  const start = seed % story.hooks.length;
  const hooks = story.hooks.map((_, i) => story.hooks[(start + i) % story.hooks.length]);
  const hook = hooks.find((h) => !repeatedHook(h, o.history)) ?? hooks[0];

  const designed: CastMember[] = cast.map((c, i) => {
    const traits = defaultTraits(c, seed + i * 7919);
    if (angle.key === "thirty_sec_pitch" && c.role === "hr") traits.prop = "stopwatch";
    const { gender: _gender, ...rest } = c;
    return { ...rest, traits };
  });
  const packaging = defaultPackaging(angle, hook, o.stats, overlay);
  return assembleScript({
    generator: "fallback",
    model: null,
    warnings: o.warnings ?? [],
    postDate: o.postDate,
    angle,
    stats: o.stats,
    concept: { dilemma: story.dilemma, twist: story.twist },
    hook,
    cast: designed,
    acts: acts.value,
    overlay,
    packaging: finishPackaging(packaging, packaging),
  });
}
