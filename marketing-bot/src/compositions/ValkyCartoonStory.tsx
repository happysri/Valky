import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Act, CastMember, Emotion, LineTiming, ReelScript, StoryProps, Timeline } from "../types";
import { C, CHARACTER_SCALE, FONT_HEAD, GROUND_Y, WIDTH } from "../theme";
import { ensureFonts } from "../fonts";
import { buildTimeline } from "../timing";
import { CastCharacter } from "../components/AnimatedCast";
import { OUTFIT_HEX, visemeAt, type Gesture, type Viseme } from "../components/ProceduralCharacter";
import { Camera, DynamicScene, FloatingValkyUI, SplitScreen, WIDE, closeOn, moveCam, project, type Cam } from "../components/DynamicScene";
import { Callout, CtaCard, HookBanner, Karaoke, ReelCardView, SampleTag, SpeechBubble, ValkyLogo } from "../components/ValkyUI";

ensureFonts();

/**
 * The daily cartoon: four acts (Hook Problem, Escalation, Valky App Demo, Happy Ending),
 * then the split screen, the cards and the call to action. Everything on screen comes from
 * the script; nothing is hard-coded to one story.
 */

const HEAD_TOP = GROUND_Y - 640 * CHARACTER_SCALE;
const FACE_Y = GROUND_Y - 500 * CHARACTER_SCALE;

/** Who is on stage in an act, left to right: everyone who speaks, plus the lead if only someone else does. */
function stage(script: ReelScript, act: Act) {
  const lead = script.cast[0];
  const ids = new Set(act.lines.map((l) => l.speaker));
  if (lead && ids.size === 1 && !ids.has(lead.id)) ids.add(lead.id);
  const members = script.cast.filter((m) => ids.has(m.id)).slice(0, 3);
  const slots = members.length === 1 ? [540] : members.length === 2 ? [300, 780] : [210, 540, 870];
  // The first on stage faces right; the others face back towards them.
  return members.map((member, i) => ({ member, index: script.cast.indexOf(member), x: slots[i], facing: (i === 0 ? 1 : -1) as 1 | -1 }));
}

/** The fare on the auto's meter: the one the story quotes, so the picture and the dialogue agree. */
function autoFare(script: ReelScript) {
  const row = script.overlay.rows.find((r) => /auto/i.test(r.label));
  const quoted = row ? Number(row.value.replace(/[^0-9]/g, "")) : 0;
  return quoted || script.stats.tomorrow.top[0]?.fare?.auto || script.stats.example.auto;
}

const GESTURE: Partial<Record<Emotion, Gesture>> = { panicked: "panic", shocked: "panic", excited: "cheer", confused: "think", proud: "talk", happy: "talk" };

function mouthFor(line: LineTiming, frame: number): Viseme {
  const word = line.words.find((w) => frame >= w.start && frame < w.end);
  if (!word) return "closed";
  return visemeAt(word.text, (frame - word.start) / Math.max(1, word.end - word.start));
}

const ActView: React.FC<{ script: ReelScript; timeline: Timeline; actIndex: number; frame: number }> = ({ script, timeline, actIndex, frame }) => {
  const act = script.acts[actIndex];
  const beat = timeline.acts[actIndex];
  const lines = timeline.lines.filter((l) => l.act === actIndex);
  const people = stage(script, act);
  const local = frame - beat.start;

  // The line on air (held until the next one starts) and whether its voice is still sounding.
  let current = -1;
  lines.forEach((l, i) => {
    if (frame >= l.start) current = i;
  });
  const timing = current >= 0 ? lines[current] : null;
  const line = timing ? act.lines[timing.line] : null;
  const speaking = !!timing && frame < timing.end;

  // In the demo act one line shows the phone: the one the script marks, or the first.
  const phoneLine = actIndex === 2 ? Math.max(0, act.lines.findIndex((l) => l.shot === "phone")) : -1;
  const phoneOn = phoneLine >= 0 && !!timing && timing.line === phoneLine;
  const phoneDone = phoneLine >= 0 && !!timing && timing.line > phoneLine;

  // Camera: one framing per line, eased from the previous one.
  const framing = (i: number): Cam => {
    if (i < 0) return WIDE;
    const l = act.lines[lines[i].line];
    const who = people.find((p) => p.member.id === l.speaker);
    if (!who || l.shot !== "close" || (actIndex === 2 && lines[i].line === phoneLine)) return WIDE;
    return closeOn(who.x, FACE_Y + 150);
  };
  const cam = timing ? moveCam(framing(current - 1), framing(current), frame - timing.start) : WIDE;

  // The auto stands between its driver and whoever he is talking to, so its meter shows in the gap between heads.
  const driver = people.find((p) => p.member.role === "auto_driver");
  const neighbour = driver ? people.filter((p) => p !== driver).sort((m, n) => Math.abs(m.x - driver.x) - Math.abs(n.x - driver.x))[0] : undefined;
  const autoX = driver ? (neighbour ? (driver.x + neighbour.x) / 2 : driver.x + 260) : null;

  const enter = interpolate(local, [0, 13], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const speaker = line ? people.find((p) => p.member.id === line.speaker) : undefined;

  return (
    <AbsoluteFill>
      <Camera cam={cam}>
        <DynamicScene scene={act.scene} weather={act.weather} timeOfDay={act.timeOfDay} frame={local} good={actIndex >= 2} autoX={autoX} fare={autoFare(script)}>
          {people.map((p) => {
            const mine = lines.filter((l, i) => i <= current && act.lines[l.line].speaker === p.member.id);
            const last = mine.length ? act.lines[mine[mine.length - 1].line] : null;
            const upcoming = act.lines.find((l) => l.speaker === p.member.id);
            const isSpeaker = speaking && line?.speaker === p.member.id;
            const emotion: Emotion = last?.emotion ?? (actIndex >= 2 ? "happy" : upcoming?.emotion === "proud" ? "neutral" : (upcoming?.emotion ?? "neutral"));
            const walking = enter > 0.02;
            const offstage = (p.facing === 1 ? -1 : 1) * 520 * enter;
            const gesture: Gesture = isSpeaker ? (phoneOn ? "point" : (GESTURE[emotion] ?? "talk")) : p.member.traits?.prop === "smartphone" ? "phone" : "rest";
            return (
              <CastCharacter
                key={p.member.id}
                member={p.member}
                index={p.index}
                x={p.x + offstage}
                y={GROUND_Y}
                frame={frame}
                scale={CHARACTER_SCALE}
                facing={p.facing}
                emotion={emotion}
                viseme={isSpeaker && timing ? mouthFor(timing, frame) : null}
                pose={walking ? "walk" : "stand"}
                gesture={gesture}
              />
            );
          })}
        </DynamicScene>
      </Camera>

      {/* Screen-space layers: these do not move with the camera. */}
      {actIndex === 0 ? <HookBanner text={script.hook} frame={frame} until={Math.min(96, (lines[0]?.end ?? 90) + 6)} /> : null}

      {phoneOn && timing ? <FloatingValkyUI overlay={script.overlay} frame={frame - timing.start} mode="phone" /> : null}
      {phoneDone && timing ? <FloatingValkyUI overlay={script.overlay} frame={frame - lines[phoneLine + 1].start} mode="badge" /> : null}

      {speaking && timing && line && speaker && !phoneOn ? (
        <SpeechBubble
          text={line.dialogue}
          name={speaker.member.name}
          x={project(cam, speaker.x, HEAD_TOP).x}
          bottom={Math.max(520, project(cam, speaker.x, HEAD_TOP).y - 44)}
          frame={frame - timing.start}
          accent={OUTFIT_HEX[speaker.member.traits?.outfitColor ?? ""] === "#F1F5F9" ? C.royal : (OUTFIT_HEX[speaker.member.traits?.outfitColor ?? ""] ?? C.royal)}
        />
      ) : null}

      {timing && line && line.callout && frame - timing.start < 36 ? (
        <Callout text={line.callout} x={speaker && speaker.x > 540 ? 300 : 780} y={phoneOn ? 1290 : 470} frame={frame - timing.start} />
      ) : null}

      {speaking && timing ? <Karaoke words={timing.words} frame={frame} top={1490} /> : null}
    </AbsoluteFill>
  );
};

const CardsBeat: React.FC<{ script: ReelScript; frame: number }> = ({ script, frame }) => {
  const walkins = script.cards.some((c) => c.kind === "walkin");
  const title = walkins ? "Tomorrow's walk-ins" : "Quick tips";
  const day = new Date(`${script.date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.canvas} 0%, #EFF6FF 100%)`, padding: "250px 56px 0", opacity: Math.min(1, frame / 5) }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 34 }}>
        <ValkyLogo size={84} />
        <div>
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 60, color: C.ink, lineHeight: 1.05 }}>{title}</div>
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 32, color: C.muted }}>{walkins ? `${day} · ${script.stats.city}${script.publishable ? "" : " · sample listings"}` : script.angleLabel}</div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
        {script.cards.slice(0, 3).map((card, i) => (
          <ReelCardView key={i} card={card} frame={frame} delay={8 + i * 12} />
        ))}
      </div>
      <svg width={WIDTH} height={1920} style={{ position: "absolute", inset: 0 }}>
        {script.cast.slice(0, 2).map((member, i) => (
          <CastCharacter key={member.id} member={member} index={i} x={i ? 830 : 250} y={1850} frame={frame + 30} scale={0.66} facing={i ? -1 : 1} emotion={i ? "happy" : "excited"} gesture={i ? "phone" : "cheer"} />
        ))}
      </svg>
    </AbsoluteFill>
  );
};

/** A quick diagonal wipe that hides the cut between two places. */
const Wipe: React.FC<{ at: number; frame: number }> = ({ at, frame }) => {
  const d = frame - at;
  if (d < -7 || d > 7) return null;
  const x = interpolate(d, [-7, 7], [-130, 130]);
  return <div style={{ position: "absolute", top: -100, bottom: -100, left: "-20%", width: "140%", background: `linear-gradient(90deg, ${C.royal}, ${C.transit})`, transform: `translateX(${x}%) skewX(-12deg)` }} />;
};

export function storyTimeline(props: StoryProps, fps: number) {
  return buildTimeline(props.script, props.voice, fps);
}

export const ValkyCartoonStory: React.FC<StoryProps> = ({ script, voice, audio }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const timeline = useMemo(() => buildTimeline(script, voice, fps), [script, voice, fps]);
  const lead: CastMember | undefined = script.cast[0];
  const cuts = [...timeline.acts.slice(1).map((a) => a.start), timeline.compare.start, timeline.compare.end, timeline.cards?.start ?? -99, timeline.cta.start];

  return (
    <AbsoluteFill style={{ background: C.canvas }}>
      {timeline.acts.map((beat, i) => (
        <Sequence key={i} from={beat.start} durationInFrames={beat.end - beat.start} name={`Act ${i + 1}: ${script.acts[i].title}`} layout="none">
          <ActView script={script} timeline={timeline} actIndex={i} frame={frame} />
        </Sequence>
      ))}

      <Sequence from={timeline.compare.start} durationInFrames={timeline.compare.end - timeline.compare.start} name="Without / With Valky" layout="none">
        {lead ? <SplitScreen without={script.compare.without} withValky={script.compare.with} traits={lead.traits} frame={frame - timeline.compare.start} /> : null}
      </Sequence>

      {timeline.cards ? (
        <Sequence from={timeline.cards.start} durationInFrames={timeline.cards.end - timeline.cards.start} name="Cards" layout="none">
          <CardsBeat script={script} frame={frame - timeline.cards.start} />
        </Sequence>
      ) : null}

      <Sequence from={timeline.cta.start} durationInFrames={timeline.cta.end - timeline.cta.start} name="Call to action" layout="none">
        <CtaCard headline={script.cta.headline} line={script.cta.line} frame={frame - timeline.cta.start} />
      </Sequence>

      {cuts.map((at) => (
        <Wipe key={at} at={at} frame={frame} />
      ))}
      {script.publishable ? null : <SampleTag />}

      {/* Sound: each voice line at its cue, effects at theirs, and the music bed underneath. */}
      {timeline.lines.map((l) =>
        l.file ? (
          <Sequence key={`${l.act}-${l.line}`} from={l.start} layout="none">
            <Audio src={staticFile(l.file)} />
          </Sequence>
        ) : null,
      )}
      {audio.sfx
        ? timeline.sfx.map((s, i) => (
            <Sequence key={`sfx-${i}`} from={s.frame} layout="none">
              <Audio src={staticFile(`sfx/${s.name}.mp3`)} volume={0.55} />
            </Sequence>
          ))
        : null}
      {audio.music ? <Audio src={staticFile(audio.music)} volume={(f) => audio.musicVolume * Math.min(1, f / 10, Math.max(0, (timeline.total - f) / 24))} /> : null}
    </AbsoluteFill>
  );
};
