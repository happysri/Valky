import { flashcardsFor } from "./flashcards";
import type { Walkin } from "./types";

/**
 * Valky Coach: feedback worked out on the phone, with no AI service. It checks an answer
 * against the points a panel listens for on that question, and for structure, specifics
 * and delivery. It cannot tell whether a fact is true, and says so wherever it is shown.
 */

export type ReviewPart = { label: "Key points" | "Structure" | "Specifics" | "Delivery"; value: number };
export type Review = {
  /** 1 to 10. */
  score: number;
  /** The single most useful fix. */
  tip: string;
  parts: ReviewPart[];
  good: string[];
  fix: string[];
  /** Points a panel expects on this question that the answer did not touch. */
  missed: string[];
  /** How a strong answer is built, from the flashcard for this question. */
  outline: string;
  words: number;
};

type Point = [label: string, test: RegExp];

/** What a panel listens for, by question. Matched on the question text. */
const POINTS: [question: RegExp, points: Point[]][] = [
  [/about yourself|introduce yourself/i, [["your degree and college", /\b(b\.?\s?tech|b\.?\s?e\b|b\.?\s?sc|b\.?\s?com|bca|mca|mba|bba|b\.?\s?pharm|diploma|degree|graduat|college|university|engineering)\b/i], ["one or two skills for this role", /\b(skill|java|python|sql|excel|html|css|javascript|c\+\+|communication|tally|typing|autocad|testing|react|good at|strong in|know)\b/i], ["a project or internship", /\b(project|internship|intern|built|developed|worked on|final[- ]year)\b/i], ["why you are here today", /\b(this role|this company|looking for|opportunity|here today|want to (start|join|work|grow)|career)\b/i]]],
  [/why do you want to join|why this company|why should we hire/i, [["what the company does", /\b(company|product|client|service|customer|team|known for|work you do)\b/i], ["the role by name", /\b(role|position|engineer|associate|analyst|trainee|developer|executive|support)\b/i], ["a skill you already have", /\b(skill|learn(ed|t)?|know|experience|project|trained|certif)\b/i], ["what you want to learn", /\b(learn|grow|improve|develop|career|long[- ]term)\b/i]]],
  [/strengths? and.*weakness|weakness/i, [["two strengths", /\b(strength|good at|quick learner|hard[- ]?working|disciplined|patient|team player|punctual|consistent|problem[- ]solving)\b/i], ["proof for a strength", /\b(for example|for instance|project|when i|in college|marks|result|led|organis|organiz)\b/i], ["one real weakness", /\b(weakness|struggle|nervous|hesitat|public speaking|over[- ]?think|slow at|not good at|difficult for me)\b/i], ["what you are doing about it", /\b(working on|improving|practis|practic|learning|started|now i|every day|daily)\b/i]]],
  [/three years|five years|see yourself/i, [["growing in this line of work", /\b(grow|senior|lead|expert|strong(er)?|specialis|specializ|responsib)\b/i], ["the core skills of the role", /\b(skill|technical|domain|process|product|learn)\b/i], ["staying with the company", /\b(company|team|here|organisation|organization|contribut|mentor)\b/i]]],
  [/shifts?, relocation|comfortable with (night|shifts|rotational)|service agreement|standing|targets/i, [["a clear yes or no", /\b(yes|no|i am comfortable|comfortable|fine with|okay with|not comfortable|cannot|can't)\b/i], ["your reason or limit", /\b(because|as long as|provided|family|transport|cab|hostel|pg|health|limit|prefer)\b/i], ["a question about the terms", /\b(how long|duration|months|years|bond|agreement|terms|what does it cover|timings?)\b|\?/i]]],
  [/\boop\b|object[- ]oriented/i, [["encapsulation", /encapsulat/i], ["inheritance", /inherit/i], ["polymorphism", /polymorph|overload|overrid/i], ["abstraction", /abstract/i], ["an example from your code", /\b(for example|for instance|class|object|in my project|like a)\b/i]]],
  [/primary key.*foreign key/i, [["primary key is unique", /\buniqu/i], ["primary key cannot be null", /\b(not null|cannot be null|no null|never null)\b/i], ["foreign key points to another table", /\b(another|other|different|parent|second) table|refer(s|ence)/i], ["it keeps the relationship valid", /\b(relation|link|connect|integrity|join)\b/i]]],
  [/final[- ]year project|walk me through your.*project/i, [["the problem it solves", /\b(problem|aim|goal|purpose|to help|so that|objective)\b/i], ["your own part", /\b(my role|i (built|wrote|designed|developed|handled|tested|was responsible)|my part)\b/i], ["the tools or stack", /\b(java|python|sql|mysql|react|node|html|css|php|android|arduino|matlab|excel|django|spring|c\+\+|firebase|mongodb|using|built with|stack)\b/i], ["a difficulty and the fix", /\b(bug|issue|problem|difficult|challenge|error|fixed|solved|debug)\b/i], ["a result in numbers", /\d/]]],
  [/bug you cannot reproduce|find a bug/i, [["collect logs and inputs", /\b(log|input|environment|steps|data|screenshot|report)\b/i], ["narrow it down", /\b(narrow|isolate|one (thing|change) at a time|eliminat|divide|step by step)\b/i], ["add logging or a debugger", /\b(logging|print|debugger|breakpoint|trace|monitor)\b/i], ["write a test once found", /\b(test|unit test|regression|reproduce)\b/i]]],
  [/what is git/i, [["version control", /version control|track(s|ing)? (changes|history)|history/i], ["branches", /branch/i], ["merging or pull requests", /merge|pull request|\bpr\b/i], ["going back to an older version", /revert|roll ?back|go back|previous version|undo/i]]],
  [/unhappy customer|caller is shouting|angry customer/i, [["listen without interrupting", /\b(listen|let (them|him|her) (finish|speak)|without interrupt|hear)\b/i], ["acknowledge and apologise", /\b(apolog|sorry|understand|acknowledg|empath)\b/i], ["confirm the problem", /\b(confirm|repeat|clarif|restate|check the (issue|problem))\b/i], ["offer the next step", /\b(solution|resolve|next step|offer|escalat|follow up|help)\b/i], ["stay calm", /\b(calm|patient|polite|never argue|not argue)\b/i]]],
  [/organi[sz]e a busy day/i, [["list the tasks", /\b(list|write down|note|plan)\b/i], ["urgent versus important", /\b(urgent|important|priorit)\b/i], ["tell your lead early if something slips", /\b(inform|tell|update|lead|manager|supervisor|early|delay)\b/i]]],
  [/sell me this pen/i, [["ask what they need first", /\?|\b(ask|what do you|how often|need|use it for)\b/i], ["match a feature to the need", /\b(feature|smooth|grip|ink|design|refill|reliable|lasts?)\b/i], ["state the benefit", /\b(so you|which means|benefit|helps you|save|never)\b/i], ["ask for the sale", /\b(would you like|shall i|can i|buy|take|order|today)\b/i]]],
  [/worked in a team/i, [["the situation", /\b(when|during|in my|college|project|event|fest|internship)\b/i], ["what you personally did", /\bi (led|did|handled|took|made|was responsible|coordinated|wrote|built|organis|organiz)/i], ["a disagreement and how it ended", /\b(disagree|conflict|differ|argument|issue|problem|resolved|agreed)\b/i], ["the result", /\b(result|finished|completed|won|delivered|on time|achieved|marks|grade)\b/i]]],
  [/in english for one minute|introduce yourself in english/i, [["name and education", /\b(my name|i am|degree|college|graduat|b\.?\s?(tech|com|sc)|studied)\b/i], ["family in one line", /\b(family|father|mother|parents|brother|sister)\b/i], ["strengths", /\b(strength|good at|quick learner|hard[- ]?working|patient)\b/i], ["why this role", /\b(role|job|company|customer|career|opportunity)\b/i]]],
  [/favourite movie or city|speak for a minute/i, [["what it is", /\b(is|called|named|about)\b/i], ["two reasons", /\b(because|first|second|also|another reason|and)\b/i], ["a memory or example", /\b(remember|when i|once|last year|childhood|memory|time)\b/i]]],
  [/customer service and customer support/i, [["service is the overall experience", /\b(overall|experience|relationship|whole|journey)\b/i], ["support solves a specific problem", /\b(specific|problem|issue|fix|solv|troubleshoot|when something goes wrong)\b/i], ["support is part of service", /\b(part of|includes?|under|within)\b/i]]],
  [/\bgmp\b/i, [["Good Manufacturing Practice", /good manufacturing practice/i], ["written procedures", /\b(sop|procedure|written)\b/i], ["records for every step", /\b(record|document|batch)\b/i], ["same quality every batch", /\b(quality|safe|consisten|same|contaminat)\b/i]]],
  [/\bqa\b.*\bqc\b|\bqc\b.*\bqa\b/i, [["QC tests the product", /\b(test|sample|instrument|inspect|check the product|results?)\b/i], ["QA builds the system", /\b(system|process|procedure|audit|review|prevent)\b/i], ["finding versus preventing", /\b(find|detect|prevent)\b/i]]],
  [/lab instrument or machine/i, [["the instrument by name", /\b(hplc|uv|spectro|lathe|multimeter|oscilloscope|microscope|ph meter|titrat|centrifuge|cnc|vernier|balance|autoclave|drill)\b/i], ["what it is for", /\b(used (for|to)|purpose|measure|analy|separat|cut|test)\b/i], ["the steps you followed", /\b(first|then|after|step|procedure|set|prepared|loaded)\b/i], ["a safety or calibration check", /\b(calibrat|safety|gloves|ppe|zero|blank|standard|check)\b/i]]],
  [/deviation on the shop floor/i, [["stop and make it safe", /\b(stop|safe|isolate|hold)\b/i], ["tell the supervisor at once", /\b(supervisor|inform|report|tell|escalat|lead|manager)\b/i], ["record what you saw", /\b(record|document|write|log|note)\b/i], ["never hide it", /\b(never hide|not hide|honest|transparen|do not (adjust|change)|no cover)\b/i]]],
  [/golden rules of accounting/i, [["personal: debit the receiver, credit the giver", /receiver|giver/i], ["real: debit what comes in, credit what goes out", /comes in|goes out/i], ["nominal: debit expenses and losses, credit incomes and gains", /expense|loss|income|gain/i]]],
  [/accounts payable and accounts receivable/i, [["payable is owed to suppliers", /\b(owe|supplier|vendor|pay to)\b/i], ["payable is a liability", /liabilit/i], ["receivable is owed by customers", /\b(customer|client|collect|owed to (us|the company)|receive from)\b/i], ["receivable is an asset", /asset/i]]],
  [/bank reconciliation/i, [["cash book against bank statement", /cash ?book|bank statement|passbook/i], ["matching the two", /\b(match|compar|tally|reconcil)\b/i], ["explaining differences", /\b(difference|uncleared|not yet|outstanding|charges|timing|cheque)\b/i]]],
  [/excel functions/i, [["a lookup", /v ?lookup|x ?lookup|h ?lookup|index|match/i], ["a conditional sum or IF", /sumif|countif|\bif\b/i], ["pivot tables", /pivot/i], ["what you used one for", /\b(used (it|them)? ?(to|for)|for example|to find|to total|report|data)\b/i]]],
  [/mismatch at day end/i, [["recheck your own entries", /\b(recheck|re-check|check (my|the)|verify|own entries|again)\b/i], ["trace the transactions", /\b(trace|track|transaction|entry by entry|go through)\b/i], ["document it", /\b(document|record|note|write)\b/i], ["report to your lead", /\b(report|inform|tell|lead|manager|supervisor|escalat)\b/i], ["never adjust figures to match", /\b(never adjust|not adjust|do not (change|adjust)|honest|no manipulat)\b/i]]],
];

const FILLERS = /\b(basically|actually|literally|you know|i mean|sort of|kind of|umm+|uhh*|err+|hmm+|okay so|so yeah|like i said)\b/gi;
const RISKY: [RegExp, string][] = [
  [/\bany (job|role|work) (is|will be) (fine|ok|okay)\b/i, "Do not say any job is fine. Name this role and why it suits you."],
  [/\bi (don'?t|do not) know\b/i, "Replace “I don’t know” with how you would find out or what you do know about it."],
  [/\b(higher studies|m\.?s abroad|m\.?tech next year|civil services|govt job|government job)\b/i, "Do not mention plans to leave for studies or another exam. Panels hear it as a short stay."],
  [/\b(no|don'?t have any) weakness/i, "Everyone has a weakness. Pick a real, fixable one and say what you are doing about it."],
  [/\b(only|just) (for )?(the )?(salary|money|package)\b/i, "Do not lead with salary. Lead with the work and what you want to learn."],
];

const count = (text: string, re: RegExp) => (text.match(re) ?? []).length;
export const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
const pct = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 100);

function pointsFor(question: string, w: Pick<Walkin, "company" | "role" | "skills">): Point[] {
  const known = POINTS.find(([q]) => q.test(question))?.[1];
  if (known) return known;
  // An unknown question (for example one reported from the drive): a good answer still
  // names a skill from the listing, gives an example, and ties back to the role.
  const skills = w.skills.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).filter(Boolean);
  return [
    ...(skills.length ? ([["a skill this job asks for", new RegExp(`(${skills.join("|")})`, "i")]] as Point[]) : []),
    ["an example from your own work", /\b(for example|for instance|project|internship|when i|in college|i (built|did|worked|handled))\b/i],
    ["a reason", /\b(because|so that|since|therefore|which is why)\b/i],
    ["a link to this role", /\b(role|job|company|team|customer|client|work)\b/i],
  ];
}

/** The flashcard text for this question, when Valky has one. */
function outlineFor(question: string, w: Walkin) {
  const key = question.trim().toLowerCase();
  return flashcardsFor(w).find((c) => c.question.trim().toLowerCase() === key)?.answer ?? "Make your point in one line, give the reason, back it with one example from a project or college, and close by linking it to the role.";
}

export function reviewAnswer(question: string, answer: string, w: Walkin): Review {
  const text = answer.trim();
  const words = wordCount(text);
  const sentences = text.split(/[.!?]+\s|\n+/).filter((s) => s.trim().length > 3).length;
  const points = pointsFor(question, w);
  const hit = points.filter(([, re]) => re.test(text));
  const missed = points.filter(([, re]) => !re.test(text)).map(([label]) => label);

  const connectors = count(text, /\b(because|so|therefore|for example|for instance|first|second|then|after that|finally|as a result|which|but|however)\b/gi);
  const star = count(text, /\b(situation|task|my role|i (did|built|led|handled|took|decided|fixed|learned|learnt)|result|outcome|in the end)\b/gi);
  const structure = Math.min(1, (Math.min(sentences, 4) / 4) * 0.5 + Math.min(connectors, 3) / 3 * 0.3 + Math.min(star, 2) / 2 * 0.2);

  const hasNumber = /\d/.test(text);
  const hasExample = /\b(for example|for instance|project|internship|when i|in college|i (built|worked|led|handled|made|wrote))\b/i.test(text);
  const namesSkill = w.skills.some((s) => s && text.toLowerCase().includes(s.toLowerCase()));
  const specifics = (hasNumber ? 0.35 : 0) + (hasExample ? 0.4 : 0) + (namesSkill ? 0.25 : 0);

  const fillers = count(text, FILLERS);
  const risky = RISKY.filter(([re]) => re.test(text)).map(([, advice]) => advice);
  const lengthFit = words < 12 ? 0.15 : words < 30 ? 0.5 : words <= 140 ? 1 : words <= 200 ? 0.7 : 0.45;
  const delivery = Math.max(0, lengthFit - Math.min(fillers, 4) * 0.1 - risky.length * 0.25);

  const content = points.length ? hit.length / points.length : 0.5;
  let score = Math.round(1 + 9 * (content * 0.45 + structure * 0.2 + specifics * 0.2 + delivery * 0.15));
  if (words < 12) score = Math.min(score, 3);
  else if (words < 25) score = Math.min(score, 6);
  if (risky.length) score = Math.min(score, 6);
  score = Math.max(1, Math.min(10, score));

  const good: string[] = [];
  if (hit.length) good.push(`Covered: ${hit.map(([l]) => l).join(", ")}.`);
  if (hasExample) good.push("Backed by a real example.");
  if (hasNumber) good.push("Used a number, which makes it believable.");
  if (words >= 30 && words <= 140) good.push("Right length: about what a panel listens to.");

  const fix: string[] = [...risky];
  if (words < 12) fix.push("Too short to judge. Aim for three or four sentences: your point, a reason, and an example.");
  if (missed.length) fix.push(`Add: ${missed.slice(0, 3).join("; ")}.`);
  if (!hasExample && words >= 12) fix.push("Add one concrete example from a project, internship or college.");
  if (!hasNumber && words >= 25) fix.push("Add one number (marks, users, days, team size).");
  if (fillers >= 2) fix.push(`Drop the fillers (${fillers} found): pause silently instead of saying “basically” or “actually”.`);
  if (words > 140) fix.push("Tighten it. A panel loses interest after about a minute.");
  if (sentences < 3 && words >= 12) fix.push("Break it into three or four clear sentences.");
  if (fix.length === 0) fix.push("Strong answer. Now say it aloud in under a minute without reading.");

  return {
    score,
    tip: fix[0],
    parts: [
      { label: "Key points", value: pct(content) },
      { label: "Structure", value: pct(structure) },
      { label: "Specifics", value: pct(specifics) },
      { label: "Delivery", value: pct(delivery) },
    ],
    good,
    fix,
    missed,
    outline: outlineFor(question, w),
    words,
  };
}

/** The wrap-up after a five-question coach round. */
export function roundSummary(reviews: Review[]): string {
  if (reviews.length === 0) return "";
  const avg = (label: ReviewPart["label"]) => reviews.reduce((sum, r) => sum + (r.parts.find((p) => p.label === label)?.value ?? 0), 0) / reviews.length;
  const ranked = (["Key points", "Structure", "Specifics", "Delivery"] as const).map((label) => ({ label, value: avg(label) })).sort((a, b) => b.value - a.value);
  const advice: Record<ReviewPart["label"], string> = {
    "Key points": "read the flashcards for this role once more, then answer again covering each point",
    Structure: "answer in four steps: point, reason, example, link to the role",
    Specifics: "put one project, one number and one named skill into every answer",
    Delivery: "keep answers to about a minute and replace fillers with a short pause",
  };
  const best = ranked[0];
  const worst = ranked[ranked.length - 1];
  return `Strongest: ${best.label.toLowerCase()} (${Math.round(best.value)}%). To improve next: ${worst.label.toLowerCase()} (${Math.round(worst.value)}%), so ${advice[worst.label]}.`;
}

/* ---------- Speaking (JAM) ---------- */

export type SpeechReview = {
  score: number;
  words: number;
  /** Words per minute over the time actually spoken. */
  wpm: number;
  fillers: number;
  /** Longest silence, in seconds; null when it could not be measured. */
  longestPause: number | null;
  onTopic: boolean;
  good: string[];
  fix: string[];
};

const STOP = new Set(["the", "and", "for", "with", "that", "this", "from", "have", "had", "was", "were", "are", "why", "one", "day", "see", "ever", "got", "can", "again", "myself", "where", "what", "when", "bad", "good", "free", "best", "without"]);

/** Feedback on a minute of speaking, from the browser's transcript of it. */
export function reviewSpeech(topic: string, transcript: string, seconds: number, longestPauseMs: number | null): SpeechReview {
  const text = transcript.trim();
  const words = wordCount(text);
  const wpm = seconds > 0 ? Math.round((words / seconds) * 60) : 0;
  const fillers = count(text, FILLERS);
  const topicWords = topic.toLowerCase().split(/[^a-z]+/).filter((t) => t.length > 3 && !STOP.has(t));
  const lower = text.toLowerCase();
  const onTopic = topicWords.length === 0 || topicWords.some((t) => lower.includes(t.replace(/(ies|s)$/, "")));
  const list = lower.split(/[^a-z']+/).filter((x) => x.length > 3);
  const variety = list.length ? new Set(list).size / list.length : 0;
  const longestPause = longestPauseMs === null ? null : Math.round(longestPauseMs / 100) / 10;

  const pace = wpm >= 100 && wpm <= 160 ? 1 : wpm >= 80 && wpm <= 180 ? 0.7 : wpm >= 50 ? 0.4 : 0.15;
  const flow = longestPause === null ? 0.7 : longestPause <= 2.5 ? 1 : longestPause <= 4 ? 0.65 : 0.3;
  const clean = Math.max(0, 1 - fillers * 0.12);
  const filled = Math.min(1, seconds / 55);
  let score = Math.round(1 + 9 * (pace * 0.3 + flow * 0.2 + clean * 0.15 + filled * 0.2 + (onTopic ? 0.1 : 0) + Math.min(1, variety / 0.6) * 0.05));
  if (words < 20) score = Math.min(score, 3);
  score = Math.max(1, Math.min(10, score));

  const good: string[] = [];
  const fix: string[] = [];
  if (words < 20) fix.push("Very little speech was heard. Hold the phone closer and keep talking for the full minute.");
  if (wpm >= 100 && wpm <= 160) good.push(`Good pace: ${wpm} words a minute.`);
  else if (wpm > 160) fix.push(`Slow down: ${wpm} words a minute is hard to follow. Aim for 110 to 150.`);
  else if (words >= 20) fix.push(`Speak a little faster and keep going: ${wpm} words a minute. Aim for 110 to 150.`);
  if (longestPause !== null) {
    if (longestPause <= 2.5) good.push("No long pauses.");
    else fix.push(`Longest pause was ${longestPause} seconds. When stuck, give an example from your own life to keep going.`);
  }
  if (fillers <= 1 && words >= 20) good.push("Almost no fillers.");
  else if (fillers >= 2) fix.push(`${fillers} fillers. Replace “basically”, “actually” and “you know” with a short silent pause.`);
  if (!onTopic && words >= 20) fix.push(`Stay on the topic: say “${topic}” in your first line and come back to it at the end.`);
  if (seconds < 50 && words >= 20) fix.push(`You stopped at ${Math.round(seconds)} seconds. Use the structure: what it is, two examples, one closing line.`);
  if (fix.length === 0) fix.push("Clean minute. Try a harder topic, or record yourself and listen once.");
  return { score, words, wpm, fillers, longestPause, onTopic, good, fix };
}

/* ---------- Phrase book (English Coach without the AI service) ---------- */

export type Phrase = { say: string; when: string; keys: RegExp };

/**
 * Ready interview sentences for the things freshers most often want to say. Matched on
 * English, Telugu-in-English-letters and Telugu script keywords. This is a phrase book,
 * not a translator: it offers the closest ready sentences with blanks to fill.
 */
export const PHRASES: Phrase[] = [
  { when: "Introducing yourself", say: "Good morning. My name is ___. I completed my ___ from ___ in ___, and I am here for the ___ role.", keys: /\b(naa peru|na peru|my name|myself|introduc|parichayam|about (me|myself))\b|పేరు|పరిచయం/i },
  { when: "You are a fresher", say: "I am a fresher. In my final year I did a project on ___, where I handled ___. I learn quickly and I am ready to start.", keys: /\b(fresher|experience ledu|no experience|anubhavam ledu|first job|kotha)\b|అనుభవం|ఫ్రెషర్/i },
  { when: "Talking about your project", say: "My project was ___. The problem was ___. I built the ___ part using ___, and the result was ___.", keys: /\b(project|final year|mini project|chesanu|chesina)\b|ప్రాజెక్ట్/i },
  { when: "Your strength", say: "My main strength is ___. For example, in college I ___, and the result was ___.", keys: /\b(strength|balam|good at|baaga|plus point)\b|బలం/i },
  { when: "Your weakness", say: "I used to hesitate while speaking in front of a group. I am working on it by practising aloud every day, and I am already more confident.", keys: /\b(weakness|balaheenata|minus|bhayam|nervous|fear|tension|stage fear)\b|బలహీనత|భయం|టెన్షన్/i },
  { when: "English is not your first language", say: "I studied in Telugu medium, so I am still improving my English. I practise speaking every day and I learn quickly.", keys: /\b(english raadu|english radu|telugu medium|english problem|not good in english|english weak|matladatam|fluency)\b|ఇంగ్లీష్|తెలుగు మీడియం/i },
  { when: "Why this company", say: "I want to join because your company works on ___, and the ___ role matches the skills I have built in ___.", keys: /\b(why (this|your) company|why join|enduku|company gurinchi|interest)\b|ఎందుకు/i },
  { when: "Salary question", say: "As a fresher, I am open to the company's standard package for this role. My focus is on learning and performing well.", keys: /\b(salary|jeetam|package|ctc|expect|entha)\b|జీతం|ప్యాకేజీ/i },
  { when: "Night or rotational shifts", say: "Yes, I am comfortable with rotational shifts. I would like to know the shift timings and whether transport is provided.", keys: /\b(shift|night|rotational|raatri|timings)\b|నైట్|షిఫ్ట్/i },
  { when: "Relocation", say: "Yes, I am ready to relocate. I can arrange my stay within a week of joining.", keys: /\b(relocat|vere city|other city|move|shift to|bangalore|chennai|pune)\b|వేరే ఊరు/i },
  { when: "Bond or service agreement", say: "I am open to it. Could you please tell me how long the agreement is and what it covers? I would like to read it before signing.", keys: /\b(bond|agreement|service agreement|sign|contract)\b|బాండ్|అగ్రిమెంట్/i },
  { when: "Year gap or backlogs", say: "I had a gap after my degree because ___. During that time I learned ___ and completed ___, and I am now fully ready to work.", keys: /\b(gap|backlog|year gap|arrear|supply|fail)\b|గ్యాప్|బ్యాక్‌లాగ్/i },
  { when: "You did not hear the question", say: "I am sorry, could you please repeat the question?", keys: /\b(repeat|malli|once more|didn'?t (hear|understand)|artham kaledu|ardham kaledu|vinapadaledu)\b|మళ్ళీ|అర్థం కాలేదు/i },
  { when: "You do not know the answer", say: "I am not sure about that topic, sir. I know ___ which is related, and I will learn this one quickly.", keys: /\b(don'?t know|teliyadu|theliyadu|no idea|not sure|answer raadu|answer radu)\b|తెలియదు/i },
  { when: "Asking for a moment to think", say: "May I take a few seconds to think about it?", keys: /\b(time kavali|think|aalochinchali|one minute|wait|moment)\b|ఆలోచించ/i },
  { when: "Family background", say: "I am from ___. My father is a ___ and my mother is a ___. They have always supported my education.", keys: /\b(family|father|mother|nanna|amma|parents|kutumbam|native|ooru)\b|కుటుంబం|నాన్న|అమ్మ/i },
  { when: "Hobbies", say: "In my free time I ___. It has taught me ___, which also helps me at work.", keys: /\b(hobb|free time|istam|ishtam|interest|pastime|cricket|movies|music)\b|హాబీ|ఇష్టం/i },
  { when: "When can you join", say: "I can join immediately. All my documents are ready.", keys: /\b(join|joining|eppudu|when can|immediate|notice)\b|జాయిన్|ఎప్పుడు/i },
  { when: "Handling an angry customer", say: "I will listen fully, apologise for the trouble, confirm the problem, and tell the customer exactly what I will do next and by when.", keys: /\b(customer|angry|kopam|complaint|shout|irate)\b|కస్టమర్|కోపం/i },
  { when: "Working in a team", say: "In my project team of ___, I handled ___. When we disagreed on ___, I suggested ___ and we finished on time.", keys: /\b(team|group|together|kalisi|teamwork)\b|టీమ్/i },
  { when: "Where you see yourself", say: "In three years I want to be strong in ___ and trusted with bigger responsibilities in this company.", keys: /\b(three years|five years|future|goal|career|bhavishyat|aim)\b|భవిష్యత్|లక్ష్యం/i },
  { when: "Why should we hire you", say: "I have the basics of ___, I have used them in ___, and I am disciplined and quick to learn. I will give this role my full effort.", keys: /\b(hire|select|why you|enduku teesukovali|chance|opportunity ivvandi)\b|అవకాశం/i },
  { when: "Asking the panel a question", say: "Could you tell me what the first three months look like for a new joiner in this role?", keys: /\b(any questions|ask (you|them)|question for|doubts?|adagali)\b|ప్రశ్న/i },
  { when: "Closing the interview", say: "Thank you for your time. I am very interested in this role and I look forward to hearing from you.", keys: /\b(thank|closing|end|bye|dhanyavad|thanks)\b|ధన్యవాదాలు/i },
];

/** The closest ready sentences for what the student typed, best match first. */
export function matchPhrases(text: string, limit = 3): Phrase[] {
  const t = text.trim();
  if (!t) return [];
  return PHRASES.map((p) => ({ p, n: count(t, new RegExp(p.keys.source, "gi")) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, limit)
    .map((x) => x.p);
}
