/** "Help me frame in simple English": shared by the form and the API. */

export const FRAME_MAX = 600;
export type FrameKind = "answer" | "pitch";

/**
 * Sentence starters for when the AI helper is unavailable. They cannot translate,
 * but they give a nervous speaker the shape of a good answer to fill in.
 */
export const FRAME_STARTERS: Record<FrameKind, string[]> = {
  pitch: [
    "Good morning. My name is ___ and I completed my ___ from ___.",
    "I am good at ___ and ___.",
    "In my final year, I built ___ which ___.",
    "I am here because I want to start my career in ___ and learn from this team.",
  ],
  answer: [
    "In my final year / internship, I had to ___.",
    "The problem was ___.",
    "So I ___ (say what you did, step by step).",
    "In the end, ___ and I learned ___.",
  ],
};
