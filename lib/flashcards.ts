import type { RoleType, Walkin } from "./types";

export type Flashcard = { question: string; answer: string; tag: "HR" | "Role" };

/** Five HR cards every panel asks, personalised with the company and role. */
function hrCards(w: Walkin): Flashcard[] {
  return [
    {
      tag: "HR",
      question: "Tell me about yourself.",
      answer:
        "Keep it to 60 seconds: your degree and college, the two skills most relevant to this role, one project you are proud of, and why you are here today. End on the role, not on your hobbies.",
    },
    {
      tag: "HR",
      question: `Why do you want to join ${w.company}?`,
      answer: `Link what ${w.company} does to what you want to learn. Name the role (${w.role}) and one skill from the job that you already have. Avoid “any job is fine” answers.`,
    },
    {
      tag: "HR",
      question: "What are your strengths and one weakness?",
      answer:
        "Give two strengths with a short proof each (a project, a result, a mark). For the weakness, pick a real but fixable one and say what you are doing about it.",
    },
    {
      tag: "HR",
      question: "Where do you see yourself in three years?",
      answer:
        "Show you plan to grow in this line of work: stronger in the core skills of the role, trusted with bigger tasks, mentoring new joiners. Do not say you plan to leave for higher studies.",
    },
    {
      tag: "HR",
      question: "Are you comfortable with shifts, relocation or a service agreement?",
      answer:
        "Decide before you walk in. If yes, say so plainly. If you have a limit, state it politely and early. Ask how long the agreement is and what it covers; never sign on the spot without reading it.",
    },
  ];
}

const ROLE_CARDS: Record<RoleType, Omit<Flashcard, "tag">[]> = {
  it: [
    { question: "Explain OOP in simple words.", answer: "Four ideas: encapsulation (data and methods together), inheritance (reuse from a parent class), polymorphism (same call, different behaviour) and abstraction (hide detail). Give one tiny example from your own project." },
    { question: "What is the difference between a primary key and a foreign key?", answer: "A primary key uniquely identifies a row in its own table and cannot be null. A foreign key points to a primary key in another table and enforces the relationship between them." },
    { question: "Walk me through your final-year project.", answer: "Problem, your role, the stack, one hard bug and how you fixed it, and the result in numbers. Be ready to draw the flow and to answer “why that technology?”." },
    { question: "How would you find a bug you cannot reproduce?", answer: "Collect facts first: logs, inputs, environment. Narrow it down by changing one thing at a time, add logging around the suspect area, and write a test once you catch it." },
    { question: "What is Git and why do teams use it?", answer: "Version control: it tracks every change, lets people work on branches in parallel and merge safely, and lets you go back when something breaks. Mention commit, branch, merge and pull request." },
  ],
  nonit: [
    { question: "How do you handle an unhappy customer?", answer: "Listen fully without interrupting, repeat the problem back, apologise for the trouble, offer what you can do now, and say when you will follow up. Stay calm; never argue." },
    { question: "How do you organise a busy day?", answer: "List the tasks, mark what is urgent and what is important, do the urgent-and-important first, and tell your lead early if something will slip." },
    { question: "Sell me this pen.", answer: "Ask what they need before you pitch. Then match one feature to that need, state a clear benefit, and ask for the sale. The panel is testing listening, not talking." },
    { question: "Tell me about a time you worked in a team.", answer: "Use Situation, Task, Action, Result. Say what you personally did, how you handled one disagreement, and what the team achieved." },
    { question: "Are you comfortable with targets and standing shifts?", answer: "Be honest. If yes, give one example of meeting a deadline or target, even from college or a part-time job." },
  ],
  voice: [
    { question: "Introduce yourself in English for one minute.", answer: "Speak slowly and clearly. Name, education, family in one line, strengths, why this role. Practise aloud; the panel is scoring fluency and clarity more than content." },
    { question: "A caller is shouting at you. What do you do?", answer: "Stay calm, let them finish, acknowledge the frustration, apologise for the inconvenience, confirm the issue, and offer the next step. Never raise your voice or blame the customer." },
    { question: "Are you comfortable with night or rotational shifts?", answer: "Most voice processes need them. Answer yes or no clearly, and mention transport or family support if it helps your case." },
    { question: "Speak for a minute about your favourite movie or city.", answer: "This is a fluency test. Use a simple structure: what it is, two reasons you like it, one memory. Avoid long pauses and fillers like “basically” and “actually”." },
    { question: "What is the difference between customer service and customer support?", answer: "Service is the overall experience and relationship. Support is solving a specific problem when something goes wrong. Good support is part of good service." },
  ],
  core: [
    { question: "What does GMP mean and why does it matter?", answer: "Good Manufacturing Practice: written procedures, clean areas, trained people and records for every step, so each batch is safe and the same as the last. Say “if it is not documented, it is not done”." },
    { question: "What is the difference between QA and QC?", answer: "QC tests the product (samples, instruments, results). QA builds and checks the system that prevents defects (procedures, audits, batch record review). QC finds problems; QA prevents them." },
    { question: "Tell me about a lab instrument or machine you have used.", answer: "Name one you have really handled (HPLC, UV spectrophotometer, lathe, multimeter). Give its purpose, the steps you followed, one safety or calibration check, and one reading you took." },
    { question: "What would you do if you noticed a deviation on the shop floor?", answer: "Stop, make it safe, tell the supervisor at once, and record exactly what you saw. Never hide it or fix the record to match. Panels want to hear “report and document”." },
    { question: "Are you comfortable with shifts, gowning and standing work?", answer: "Plants run in shifts and clean areas need gowning and long hours on your feet. Answer honestly and mention any lab, workshop or internship experience that shows you have done it." },
  ],
  finance: [
    { question: "What are the golden rules of accounting?", answer: "Personal account: debit the receiver, credit the giver. Real account: debit what comes in, credit what goes out. Nominal account: debit expenses and losses, credit incomes and gains." },
    { question: "What is the difference between accounts payable and accounts receivable?", answer: "Payable is money the company owes its suppliers (a liability). Receivable is money customers owe the company (an asset)." },
    { question: "What is a bank reconciliation?", answer: "Matching the company’s cash book with the bank statement and explaining the differences, such as cheques not yet cleared or bank charges not yet recorded." },
    { question: "Which Excel functions do you use most?", answer: "Name ones you can demonstrate: VLOOKUP or XLOOKUP, SUMIF, IF, pivot tables, and removing duplicates. Be ready to explain one in a sentence." },
    { question: "You find a ₹500 mismatch at day end. What do you do?", answer: "Recheck your own entries first, trace the transactions for that period, document what you find, and report it to your lead. Never adjust figures to make them match." },
  ],
};

/** Ten cards: five HR, five for the role type. Stored in the app, so they work offline. */
export function flashcardsFor(w: Walkin): Flashcard[] {
  return [...hrCards(w), ...ROLE_CARDS[w.roleType].map((c) => ({ ...c, tag: "Role" as const }))];
}

/** Five questions for the offline practice round: one opener, three role questions, one situational. */
export function practiceQuestions(w: Walkin): string[] {
  const hr = hrCards(w);
  const role = ROLE_CARDS[w.roleType];
  return [hr[0].question, role[0].question, role[2].question, role[3].question, hr[4].question];
}

/**
 * Rule-based scoring for the offline practice round. It checks length, structure
 * and specifics; it cannot judge whether the content is correct.
 */
export function practiceScore(answer: string): { score: number; tip: string } {
  const words = answer.trim().split(/\s+/).filter(Boolean).length;
  const hasNumber = /\d/.test(answer);
  const hasExample = /\b(for example|for instance|project|built|when i|i led|i worked|internship|because)\b/i.test(answer);

  let score = words < 12 ? 3 : words < 30 ? 5 : words <= 130 ? 7 : 6;
  if (hasNumber) score += 1;
  if (hasExample) score += 1;
  score = Math.max(1, Math.min(9, score));

  const tip =
    words < 12
      ? "Too short. Aim for three or four sentences: your point, a reason, and an example."
      : !hasExample
        ? "Add a concrete example from a project, internship or college to back up your point."
        : !hasNumber
          ? "Add one number (marks, users, days, team size) to make the answer more convincing."
          : words > 130
            ? "Good detail, but tighten it. A panel loses interest after about a minute."
            : "Clear and specific. Practise saying it aloud in under a minute.";
  return { score, tip };
}
