import type { LineTiming, ReelScript, Timeline, VoiceTrack, WordTiming } from "./types";

/** Captions and lip sync follow the words on screen (Latin script), whatever script the voice read. */
export const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean);

const INTRO = 10;
const ENTRANCE = 12;
const GAP = 7;
const COMPARE = 72;
const CTA = 102;

/** Spreads words over a span in proportion to their length: used when the voice engine gave no usable word times. */
function spread(words: string[], from: number, to: number): WordTiming[] {
  const weights = words.map((w) => w.length + 2);
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  let at = from;
  return words.map((text, i) => {
    const span = ((to - from) * weights[i]) / sum;
    const word = { text, start: Math.round(at), end: Math.round(at + span) };
    at += span;
    return word;
  });
}

/**
 * Lays the whole reel out on one clock. With voice tracks, every line lasts as long as its audio;
 * without them the length is estimated from the word count so a silent preview still reads well.
 */
export function buildTimeline(script: ReelScript, voice: VoiceTrack[] | null, fps: number): Timeline {
  const lines: LineTiming[] = [];
  const acts: Timeline["acts"] = [];
  const sfx: Timeline["sfx"] = [];
  let compare = { start: 0, end: 0 };
  let t = INTRO;

  script.acts.forEach((act, a) => {
    const actStart = a === 0 ? 0 : t;
    if (a > 0) sfx.push({ name: "whoosh", frame: Math.max(0, actStart - 4) });
    t += ENTRANCE;
    act.lines.forEach((line, l) => {
      const shown = wordsOf(line.dialogue);
      const track = voice?.find((v) => v.act === a && v.line === l) ?? null;
      // A recording ends with a stretch of silence; the line is over shortly after its last word.
      const spoken = track && track.words.length ? Math.min(track.duration, track.words[track.words.length - 1].end + 0.3) : (track?.duration ?? 0);
      const length = spoken > 0 ? Math.ceil(spoken * fps) + 4 : Math.max(48, Math.round(shown.length * 0.38 * fps) + 12);
      const start = t;
      const end = t + length;
      let words: WordTiming[];
      if (track && track.words.length === shown.length) {
        words = shown.map((text, i) => ({ text, start: start + Math.round(track.words[i].start * fps), end: start + Math.round(track.words[i].end * fps) }));
      } else if (track && track.words.length > 0) {
        // The voice split the line differently (numbers, another script): keep its overall span.
        words = spread(shown, start + track.words[0].start * fps, start + track.words[track.words.length - 1].end * fps);
      } else {
        words = spread(shown, start + 2, end - 6);
      }
      lines.push({ act: a, line: l, start, end, words, file: track?.file ?? null });
      if (line.sfx !== "none") sfx.push({ name: line.sfx, frame: start + 2 });
      t = end + GAP;
    });
    acts.push({ start: actStart, end: t });
    if (a === 2) {
      compare = { start: t, end: t + COMPARE };
      sfx.push({ name: "whoosh", frame: t });
      t += COMPARE;
    }
  });

  let cards: Timeline["cards"] = null;
  if (script.cards.length > 0) {
    cards = { start: t, end: t + 44 + script.cards.length * 34 };
    sfx.push({ name: "pop", frame: t + 6 });
    t = cards.end;
  }
  const cta = { start: t, end: t + CTA };
  sfx.push({ name: "success", frame: t + 4 });
  return { fps, total: cta.end, acts, lines, compare, cards, cta, sfx };
}

/** Length of the short card reel (hook, cards, captions, call to action). */
export function dailyReelBeats(script: ReelScript) {
  const hook = { start: 0, end: 84 };
  const cards = { start: hook.end, end: hook.end + 50 + script.cards.length * 44 };
  const captions = { start: cards.end, end: cards.end + Math.max(1, Math.min(4, script.captions.length)) * 40 + 10 };
  const cta = { start: captions.end, end: captions.end + CTA };
  return { hook, cards, captions, cta, total: cta.end };
}
