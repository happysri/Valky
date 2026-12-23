/**
 * Shapes the studio renders. The script itself is defined once, in the app
 * (lib/server/reelTypes.ts), and re-exported here so the API and the studio cannot drift.
 */
import type { ReelScript } from "../../lib/server/reelTypes";
export type * from "../../lib/server/reelTypes";

/** One spoken line as recorded by render_story.py. Times are seconds from the start of that line's audio. */
export type VoiceTrack = {
  /** Index of the act (0 to 3) and of the line inside it. */
  act: number;
  line: number;
  /** Audio file relative to assets/, or null when the line is silent (no voice engine reachable). */
  file: string | null;
  duration: number;
  words: { text: string; start: number; end: number }[];
};

/** A spoken word on the timeline. Frames are absolute (from the start of the video). */
export type WordTiming = { text: string; start: number; end: number };
export type LineTiming = { act: number; line: number; start: number; end: number; words: WordTiming[]; file: string | null };
export type Beat = { start: number; end: number };

/** When everything happens, in frames. Built in src/timing.ts from the voice tracks, or estimated from the text. */
export type Timeline = {
  fps: number;
  total: number;
  acts: Beat[];
  lines: LineTiming[];
  /** "Without Valky vs With Valky" split screen, between the demo and the ending. */
  compare: Beat;
  /** Walk-in or tip cards, when the script carries any. */
  cards: Beat | null;
  cta: Beat;
  sfx: { name: string; frame: number }[];
};

export type AudioProps = {
  /** Music bed relative to assets/, and how loud it plays under the voices (0.15 = 15%). */
  music: string | null;
  musicVolume: number;
  /** Play the effects in assets/sfx at their cue points. */
  sfx: boolean;
};

export type StoryProps = {
  script: ReelScript;
  voice: VoiceTrack[] | null;
  audio: AudioProps;
};
