import React from "react";
import { AbsoluteFill, Composition, Still, useCurrentFrame } from "remotion";
import sample from "../fixtures/sample-script.json";
import type { ReelScript, StoryProps } from "./types";
import { C, FPS, HEIGHT, WIDTH } from "./theme";
import { buildTimeline, dailyReelBeats } from "./timing";
import { ValkyCartoonStory } from "./compositions/ValkyCartoonStory";
import { ValkyDailyReel } from "./compositions/ValkyDailyReel";
import { AutoAnna, GateSecurity, Karthik, Priya, Raju } from "./components/AnimatedCast";

// Studio preview: the fixture script, no voice (timing estimated from the text), music at 15%.
const defaults: StoryProps = {
  script: sample as unknown as ReelScript,
  voice: null,
  audio: { music: "music/bg-beat.mp3", musicVolume: 0.15, sfx: true },
};

/** The five house characters side by side: a quick check of the rig. */
const CastSheet: React.FC = () => {
  const frame = useCurrentFrame() + 20;
  return (
    <AbsoluteFill style={{ background: C.canvas }}>
      <svg width={WIDTH} height={HEIGHT}>
        <Raju x={200} y={900} frame={frame} scale={0.62} emotion="panicked" gesture="panic" />
        <Priya x={540} y={900} frame={frame} scale={0.62} emotion="excited" gesture="point" viseme="wide" />
        <Karthik x={880} y={900} frame={frame} scale={0.62} emotion="proud" gesture="phone" facing={-1} />
        <AutoAnna x={330} y={1700} frame={frame} scale={0.62} emotion="confused" gesture="think" viseme="round" />
        <GateSecurity x={760} y={1700} frame={frame} scale={0.62} emotion="relieved" gesture="wave" facing={-1} />
      </svg>
    </AbsoluteFill>
  );
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="ValkyCartoonStory"
      component={ValkyCartoonStory}
      width={WIDTH}
      height={HEIGHT}
      fps={FPS}
      durationInFrames={900}
      defaultProps={defaults}
      calculateMetadata={({ props }) => ({ durationInFrames: buildTimeline(props.script, props.voice, FPS).total })}
    />
    <Composition
      id="ValkyDailyReel"
      component={ValkyDailyReel}
      width={WIDTH}
      height={HEIGHT}
      fps={FPS}
      durationInFrames={450}
      defaultProps={defaults}
      calculateMetadata={({ props }) => ({ durationInFrames: dailyReelBeats(props.script).total })}
    />
    <Still id="CastSheet" component={CastSheet} width={WIDTH} height={HEIGHT} />
  </>
);
