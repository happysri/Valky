import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import type { StoryProps } from "../types";
import { C, FONT_HEAD, FPS, WIDTH } from "../theme";
import { ensureFonts } from "../fonts";
import { dailyReelBeats } from "../timing";
import { CastCharacter } from "../components/AnimatedCast";
import { CtaCard, ReelCardView, SampleTag, ValkyLogo } from "../components/ValkyUI";

ensureFonts();

/**
 * The short card reel: hook, tomorrow's walk-in cards (company, role, area, time and the
 * fare-saver badge), the caption lines, then the call to action. No dialogue, so it needs
 * no voice; it uses the same script as the cartoon.
 */
export const ValkyDailyReel: React.FC<StoryProps> = ({ script, audio }) => {
  const frame = useCurrentFrame();
  const beats = dailyReelBeats(script);
  const lead = script.cast[0];
  const captions = script.captions.slice(0, 4);
  const hookIn = spring({ frame: frame - 4, fps: FPS, config: { damping: 11, stiffness: 150 } });
  const walkins = script.cards.some((c) => c.kind === "walkin");

  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.canvas} 0%, #EFF6FF 70%, ${C.transitSoft} 100%)` }}>
      <Sequence from={beats.hook.start} durationInFrames={beats.hook.end} name="Hook" layout="none">
        <AbsoluteFill>
          <div style={{ position: "absolute", top: 260, left: 60, right: 60, transform: `scale(${0.7 + 0.3 * hookIn}) rotate(-2deg)` }}>
            <div style={{ background: C.royal, color: "#FFFFFF", borderRadius: 48, padding: "44px 40px", fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 92, lineHeight: 1.1, textAlign: "center", boxShadow: "0 18px 0 rgba(15,23,42,0.22)" }}>{script.hook}</div>
          </div>
          {lead ? (
            <svg width={WIDTH} height={1920} style={{ position: "absolute", inset: 0 }}>
              <CastCharacter member={lead} index={0} x={540} y={1560} frame={frame} scale={1.25} emotion="shocked" gesture="panic" />
            </svg>
          ) : null}
        </AbsoluteFill>
      </Sequence>

      <Sequence from={beats.cards.start} durationInFrames={beats.cards.end - beats.cards.start} name="Cards" layout="none">
        <AbsoluteFill style={{ padding: "250px 56px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 34 }}>
            <ValkyLogo size={84} />
            <div style={{ fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 60, color: C.ink }}>{walkins ? "Tomorrow's walk-ins" : script.angleLabel}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
            {script.cards.slice(0, 3).map((card, i) => (
              <ReelCardView key={i} card={card} frame={frame - beats.cards.start} delay={6 + i * 40} />
            ))}
          </div>
        </AbsoluteFill>
      </Sequence>

      <Sequence from={beats.captions.start} durationInFrames={beats.captions.end - beats.captions.start} name="Captions" layout="none">
        <AbsoluteFill style={{ padding: "300px 60px 0", gap: 30, display: "flex", flexDirection: "column" }}>
          {captions.map((text, i) => {
            const local = frame - beats.captions.start - i * 40;
            const p = spring({ frame: local, fps: FPS, config: { damping: 13 } });
            const first = i === 0;
            return (
              <div key={i} style={{ opacity: interpolate(local, [0, 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }), transform: `translateX(${(1 - p) * -120}px)`, background: first ? C.royal : C.card, color: first ? "#FFFFFF" : C.ink, border: `3px solid ${first ? C.royal : C.line}`, borderRadius: 36, padding: "34px 40px", fontFamily: FONT_HEAD, fontWeight: 800, fontSize: first ? 76 : 66, lineHeight: 1.15, boxShadow: "0 16px 40px rgba(15,23,42,0.10)" }}>
                {text}
              </div>
            );
          })}
        </AbsoluteFill>
      </Sequence>

      <Sequence from={beats.cta.start} durationInFrames={beats.cta.end - beats.cta.start} name="Call to action" layout="none">
        <CtaCard headline={script.cta.headline} line={script.cta.line} frame={frame - beats.cta.start} />
      </Sequence>

      {script.publishable ? null : <SampleTag />}
      {audio.sfx
        ? [beats.cards.start + 6, beats.captions.start + 2, beats.cta.start + 4].map((at, i) => (
            <Sequence key={at} from={at} layout="none">
              <Audio src={staticFile(`sfx/${["pop", "ting", "success"][i]}.mp3`)} volume={0.55} />
            </Sequence>
          ))
        : null}
      {audio.music ? <Audio src={staticFile(audio.music)} volume={(f) => Math.max(audio.musicVolume, 0.4) * Math.min(1, f / 10, Math.max(0, (beats.total - f) / 24))} /> : null}
    </AbsoluteFill>
  );
};
