import React from "react";
import type { Emotion, Traits } from "../types";
import { C, shade } from "../theme";

/**
 * One SVG rig, any character. Every visible feature comes from `traits`, so the script can
 * describe a new person each day without new artwork. Draws a <g>; place it inside an <svg>.
 *
 * Local space: feet at (0, 0), head top near y = -640. `facing` mirrors the whole figure.
 */

export type Pose = "stand" | "walk" | "run";
export type Gesture = "rest" | "talk" | "point" | "panic" | "phone" | "cheer" | "think" | "wave";
/** The five mouth shapes used for lip sync. */
export type Viseme = "closed" | "small" | "open" | "wide" | "round";

export type CharacterProps = {
  traits: Traits;
  x: number;
  y: number;
  frame: number;
  scale?: number;
  facing?: 1 | -1;
  emotion?: Emotion;
  /** Mouth shape while speaking; null when the character is silent. */
  viseme?: Viseme | null;
  pose?: Pose;
  gesture?: Gesture;
  /** Offsets blinks and idle motion so two characters never move in step. */
  seed?: number;
  opacity?: number;
};

export const OUTFIT_HEX: Record<string, string> = {
  royal_blue: "#1E40AF",
  sky: "#38BDF8",
  white: "#F1F5F9",
  mint: "#6EE7B7",
  coral: "#F97360",
  mustard: "#EAB308",
  maroon: "#9F1239",
  charcoal: "#374151",
  khaki: "#C2A26B",
  lavender: "#A78BFA",
  teal: "#0D9488",
  rose: "#F472B6",
};
export const SKIN_HEX: Record<string, string> = {
  light: "#F6D2B0",
  wheatish: "#E8B88A",
  medium: "#D49A6A",
  tan: "#B97A4E",
  deep: "#8D5A3A",
};
const hex = (table: Record<string, string>, key: string, fallback: string) => (key.startsWith("#") ? key : (table[key] ?? fallback));

/* ---------- Lip sync ---------- */

const VOWEL: Record<string, Viseme> = { a: "open", e: "wide", i: "wide", o: "round", u: "round" };

/** Mouth shapes for one word, in order: closed lips for m/b/p, a vowel shape per vowel, a small shape between. */
export function visemesOf(word: string): Viseme[] {
  const out: Viseme[] = [];
  for (const ch of word.toLowerCase()) {
    const next: Viseme | null = VOWEL[ch] ?? ("mbp".includes(ch) ? "closed" : /[a-z0-9₹]/.test(ch) ? "small" : null);
    if (next && out[out.length - 1] !== next) out.push(next);
  }
  return out.length ? out : ["small", "open"];
}

/** Which mouth shape to show `progress` (0 to 1) of the way through a word. */
export function visemeAt(word: string, progress: number): Viseme {
  const shapes = visemesOf(word);
  return shapes[Math.min(shapes.length - 1, Math.max(0, Math.floor(progress * shapes.length)))];
}

/* ---------- Faces ---------- */

type MouthRest = "smile" | "grin" | "frown" | "o" | "grimace" | "flat" | "wobble";
type Fx = "sweat" | "question" | "sparkle" | "shock" | "sigh" | "none";
type Face = {
  /** Brow height (up is positive) and tilt: positive tilts the inner ends up (worry), negative down (confidence). */
  brow: number;
  worry: number;
  /** One brow higher than the other. */
  skew: number;
  eye: number;
  pupil: number;
  eyes: "open" | "happy";
  mouth: MouthRest;
  fx: Fx;
  shake: number;
  bounce: number;
  tilt: number;
};

const FACES: Record<Emotion, Face> = {
  panicked: { brow: 12, worry: 22, skew: 0, eye: 1.25, pupil: 0.7, eyes: "open", mouth: "wobble", fx: "sweat", shake: 3, bounce: 0, tilt: 0 },
  stressed: { brow: 2, worry: 16, skew: 0, eye: 1.05, pupil: 0.85, eyes: "open", mouth: "grimace", fx: "sweat", shake: 1.5, bounce: 0, tilt: -2 },
  worried: { brow: 6, worry: 18, skew: 0, eye: 1.05, pupil: 0.9, eyes: "open", mouth: "frown", fx: "none", shake: 0, bounce: 0, tilt: -3 },
  confused: { brow: 4, worry: 4, skew: 12, eye: 1, pupil: 0.9, eyes: "open", mouth: "flat", fx: "question", shake: 0, bounce: 0, tilt: 7 },
  shocked: { brow: 20, worry: 6, skew: 0, eye: 1.4, pupil: 0.6, eyes: "open", mouth: "o", fx: "shock", shake: 1, bounce: 0, tilt: 0 },
  relieved: { brow: 4, worry: 8, skew: 0, eye: 1, pupil: 1, eyes: "happy", mouth: "smile", fx: "sigh", shake: 0, bounce: 0, tilt: 3 },
  excited: { brow: 14, worry: 0, skew: 0, eye: 1.15, pupil: 1.1, eyes: "open", mouth: "grin", fx: "sparkle", shake: 0, bounce: 10, tilt: 0 },
  proud: { brow: 2, worry: -10, skew: 0, eye: 0.8, pupil: 1, eyes: "open", mouth: "grin", fx: "none", shake: 0, bounce: 3, tilt: -4 },
  happy: { brow: 6, worry: 0, skew: 0, eye: 1, pupil: 1, eyes: "open", mouth: "smile", fx: "none", shake: 0, bounce: 4, tilt: 2 },
  neutral: { brow: 0, worry: 0, skew: 0, eye: 1, pupil: 1, eyes: "open", mouth: "flat", fx: "none", shake: 0, bounce: 0, tilt: 0 },
};

const INK = "#1B1410";
const HEAD_Y = -505;
const RX = 98;
const RY = 104;

/* ---------- Limbs ---------- */

/** [shoulder, elbow] in degrees. 0 hangs straight down; positive swings forward (the way the character faces). */
type Arm = [number, number];

function arms(gesture: Gesture, pose: Pose, t: number, cycle: number): { front: Arm; back: Arm } {
  if (pose !== "stand") {
    const a = pose === "run" ? 46 : 24;
    const bend = pose === "run" ? 70 : 18;
    return { front: [-a * Math.sin(cycle), bend], back: [a * Math.sin(cycle), bend] };
  }
  const sway = 2 * Math.sin(t / 19);
  const rest: Arm = [-7 - sway, 10];
  switch (gesture) {
    case "talk":
      return { front: [38 + 10 * Math.sin(t / 4.2), 72 + 22 * Math.sin(t / 3.1 + 1)], back: rest };
    case "point":
      return { front: [84 + 2 * Math.sin(t / 6), 6], back: rest };
    case "panic":
      return { front: [150 + 12 * Math.sin(t / 1.8), 24], back: [-150 - 12 * Math.sin(t / 1.8 + 1.4), -24] };
    case "phone":
      return { front: [34 + Math.sin(t / 14), 104], back: rest };
    case "cheer":
      return { front: [158 + 8 * Math.sin(t / 3), 12], back: [-150 - 8 * Math.sin(t / 3 + 1), -12] };
    case "think":
      return { front: [22, 142 + 3 * Math.sin(t / 11)], back: rest };
    case "wave":
      return { front: [140 + 18 * Math.sin(t / 2.6), 30], back: rest };
    default:
      return { front: [8 + sway, 12], back: rest };
  }
}

const UPPER = 92;
const FORE = 86;

function ArmShape({ sx, sy, arm, sleeve, cuff, skin, children }: { sx: number; sy: number; arm: Arm; sleeve: string; cuff: string; skin: string; children?: React.ReactNode }) {
  return (
    <g transform={`translate(${sx} ${sy}) rotate(${-arm[0]})`}>
      <line x1={0} y1={0} x2={0} y2={UPPER} stroke={sleeve} strokeWidth={36} strokeLinecap="round" />
      <g transform={`translate(0 ${UPPER}) rotate(${-arm[1]})`}>
        <line x1={0} y1={0} x2={0} y2={FORE} stroke={cuff} strokeWidth={31} strokeLinecap="round" />
        <circle cx={0} cy={FORE + 8} r={21} fill={skin} stroke={shade(skin, -0.25)} strokeWidth={2.5} />
        <g transform={`translate(0 ${FORE + 8})`}>{children}</g>
      </g>
    </g>
  );
}

/* ---------- Props held in a hand (drawn at the hand, y pointing along the forearm) ---------- */

function HeldProp({ kind }: { kind: Traits["prop"] }) {
  switch (kind) {
    case "resume_folder":
      return (
        <g transform="rotate(8) translate(-36 -6)">
          <rect x={0} y={0} width={72} height={94} rx={8} fill={C.royal} stroke={shade(C.royal, -0.3)} strokeWidth={3} />
          <rect x={8} y={-8} width={56} height={78} rx={4} fill="#FFFFFF" stroke={C.line} strokeWidth={2} />
          {[8, 22, 36, 50].map((y) => (
            <line key={y} x1={16} y1={y} x2={56} y2={y} stroke={C.faint} strokeWidth={4} strokeLinecap="round" />
          ))}
        </g>
      );
    case "clipboard":
      return (
        <g transform="rotate(8) translate(-34 -4)">
          <rect x={0} y={0} width={68} height={90} rx={7} fill="#8B5E34" stroke="#5B3A1C" strokeWidth={3} />
          <rect x={7} y={10} width={54} height={72} rx={3} fill="#FFFFFF" />
          <rect x={22} y={-7} width={24} height={14} rx={4} fill="#94A3B8" />
          {[26, 40, 54, 68].map((y) => (
            <line key={y} x1={14} y1={y} x2={54} y2={y} stroke={C.faint} strokeWidth={4} strokeLinecap="round" />
          ))}
        </g>
      );
    case "smartphone":
      return (
        <g transform="rotate(-14) translate(-19 -58)">
          <rect x={0} y={0} width={38} height={66} rx={8} fill="#0F172A" />
          <rect x={4} y={6} width={30} height={52} rx={4} fill={C.royalSoft} />
          <rect x={8} y={12} width={22} height={7} rx={3} fill={C.royal} />
          <rect x={8} y={24} width={22} height={5} rx={2} fill={C.emerald} />
          <rect x={8} y={34} width={16} height={5} rx={2} fill={C.faint} />
        </g>
      );
    case "stopwatch":
      return (
        <g transform="translate(0 -30)">
          <rect x={-7} y={-40} width={14} height={12} rx={3} fill="#475569" />
          <circle cx={0} cy={0} r={30} fill="#FFFFFF" stroke="#475569" strokeWidth={6} />
          <line x1={0} y1={0} x2={0} y2={-19} stroke={C.red} strokeWidth={5} strokeLinecap="round" />
          <line x1={0} y1={0} x2={12} y2={6} stroke={C.ink} strokeWidth={4} strokeLinecap="round" />
        </g>
      );
    case "auto_wheel":
      return (
        <g transform="translate(0 -6)">
          <circle cx={0} cy={0} r={44} fill="none" stroke="#111827" strokeWidth={11} />
          <circle cx={0} cy={0} r={11} fill="#111827" />
          {[90, 210, 330].map((a) => (
            <line key={a} x1={0} y1={0} x2={40 * Math.cos((a * Math.PI) / 180)} y2={40 * Math.sin((a * Math.PI) / 180)} stroke="#111827" strokeWidth={7} />
          ))}
        </g>
      );
    default:
      return null;
  }
}

/* ---------- Hair ---------- */

function BackHair({ style, color }: { style: Traits["hairStyle"]; color: string }) {
  const y = HEAD_Y;
  switch (style) {
    case "long":
      return <path d={`M -106 ${y - 20} Q -120 ${y + 120} -112 ${y + 190} L 112 ${y + 190} Q 120 ${y + 120} 106 ${y - 20} Z`} fill={color} />;
    case "bob":
      return <path d={`M -112 ${y - 20} Q -128 ${y + 90} -96 ${y + 112} L 96 ${y + 112} Q 128 ${y + 90} 112 ${y - 20} Z`} fill={color} />;
    case "bun":
      return <circle cx={-34} cy={y - 122} r={42} fill={color} />;
    case "ponytail":
      return <path d={`M -70 ${y - 70} Q -190 ${y - 60} -168 ${y + 70} Q -160 ${y + 120} -132 ${y + 130} Q -150 ${y + 30} -84 ${y + 10} Z`} fill={color} />;
    case "braid":
      return (
        <g fill={color}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <ellipse key={i} cx={-104 + (i % 2) * 8} cy={y + 30 + i * 34} rx={22 - i * 1.5} ry={22} />
          ))}
        </g>
      );
    default:
      return null;
  }
}

function FrontHair({ style, color, capColor }: { style: Traits["hairStyle"]; color: string; capColor: string }) {
  const y = HEAD_Y;
  const dome = `M -101 ${y - 6} Q -112 ${y - 124} 0 ${y - 124} Q 112 ${y - 124} 101 ${y - 6}`;
  switch (style) {
    case "bald":
      return <path d={`M -40 ${y - 84} Q -10 ${y - 100} 24 ${y - 90}`} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={7} fill="none" strokeLinecap="round" />;
    case "side_part":
      return <path d={`${dome} Q 84 ${y - 78} 10 ${y - 74} Q -64 ${y - 66} -101 ${y - 6} Z`} fill={color} />;
    case "curly":
      return (
        <g fill={color}>
          {[-88, -58, -22, 16, 52, 84].map((x, i) => (
            <circle key={x} cx={x} cy={y - 78 - (i % 2 ? 22 : 8) + Math.abs(x) * 0.16} r={36} />
          ))}
          <circle cx={-98} cy={y - 34} r={24} />
          <circle cx={98} cy={y - 34} r={24} />
        </g>
      );
    case "spiky":
      return (
        <path
          d={`M -101 ${y - 10} L -106 ${y - 84} L -74 ${y - 72} L -64 ${y - 126} L -26 ${y - 94} L 2 ${y - 138} L 32 ${y - 96} L 68 ${y - 124} L 78 ${y - 74} L 106 ${y - 84} L 101 ${y - 10} Q 50 ${y - 60} 0 ${y - 58} Q -50 ${y - 60} -101 ${y - 10} Z`}
          fill={color}
        />
      );
    case "cap":
      return (
        <g>
          <path d={`M -102 ${y - 26} L -102 ${y - 6} Q -96 ${y - 20} -84 ${y - 26} Z`} fill={color} />
          <path d={`M -104 ${y - 36} Q -108 ${y - 130} 0 ${y - 130} Q 108 ${y - 130} 104 ${y - 36} Z`} fill={capColor} stroke={shade(capColor, -0.3)} strokeWidth={3} />
          <path d={`M 20 ${y - 40} L 150 ${y - 40} Q 156 ${y - 22} 132 ${y - 20} L 20 ${y - 20} Z`} fill={shade(capColor, -0.25)} />
          <rect x={-104} y={y - 46} width={208} height={14} fill={shade(capColor, -0.35)} />
          <circle cx={30} cy={y - 78} r={13} fill="#FACC15" stroke="#A16207" strokeWidth={2.5} />
        </g>
      );
    case "long":
    case "braid":
      return <path d={`${dome} Q 96 ${y - 72} 4 ${y - 104} Q -96 ${y - 72} -101 ${y - 6} Z`} fill={color} />;
    case "bun":
    case "ponytail":
      return <path d={`${dome} Q 84 ${y - 86} 0 ${y - 84} Q -84 ${y - 86} -101 ${y - 6} Z`} fill={color} />;
    case "bob":
      return <path d={`${dome} Q 100 ${y - 60} 30 ${y - 64} Q -50 ${y - 62} -101 ${y - 6} Z`} fill={color} />;
    default:
      return <path d={`${dome} Q 78 ${y - 74} 22 ${y - 72} Q -40 ${y - 76} -101 ${y - 6} Z`} fill={color} />;
  }
}

/* ---------- Mouth ---------- */

function Mouth({ rest, viseme, t }: { rest: MouthRest; viseme: Viseme | null; t: number }) {
  const dark = "#5B1A1A";
  if (viseme) {
    switch (viseme) {
      case "closed":
        return <path d="M -18 0 Q 0 6 18 0" stroke={INK} strokeWidth={5.5} fill="none" strokeLinecap="round" />;
      case "small":
        return <ellipse cx={0} cy={2} rx={13} ry={7.5} fill={dark} stroke={INK} strokeWidth={3} />;
      case "round":
        return <ellipse cx={0} cy={4} rx={11} ry={14} fill={dark} stroke={INK} strokeWidth={3} />;
      case "wide":
        return (
          <g>
            <path d="M -26 -4 Q 0 26 26 -4 Z" fill={dark} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
            <path d="M -21 -3 L 21 -3 L 17 4 L -17 4 Z" fill="#FFFFFF" />
          </g>
        );
      default:
        return (
          <g>
            <ellipse cx={0} cy={6} rx={18} ry={21} fill={dark} stroke={INK} strokeWidth={3} />
            <ellipse cx={0} cy={18} rx={11} ry={8} fill="#E76F6F" />
            <path d="M -13 -8 Q 0 -13 13 -8 L 11 -3 L -11 -3 Z" fill="#FFFFFF" />
          </g>
        );
    }
  }
  switch (rest) {
    case "smile":
      return <path d="M -24 -2 Q 0 22 24 -2" stroke={INK} strokeWidth={5.5} fill="none" strokeLinecap="round" />;
    case "grin":
      return (
        <g>
          <path d="M -28 -4 Q 0 34 28 -4 Z" fill={dark} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <path d="M -23 -3 L 23 -3 L 18 6 L -18 6 Z" fill="#FFFFFF" />
        </g>
      );
    case "frown":
      return <path d="M -20 10 Q 0 -8 20 10" stroke={INK} strokeWidth={5.5} fill="none" strokeLinecap="round" />;
    case "o":
      return <ellipse cx={0} cy={6} rx={13} ry={18} fill={dark} stroke={INK} strokeWidth={3} />;
    case "grimace":
      return (
        <g>
          <rect x={-24} y={-6} width={48} height={20} rx={8} fill="#FFFFFF" stroke={INK} strokeWidth={3.5} />
          <line x1={-24} y1={4} x2={24} y2={4} stroke={INK} strokeWidth={2} />
          {[-12, 0, 12].map((x) => (
            <line key={x} x1={x} y1={-6} x2={x} y2={14} stroke={INK} strokeWidth={2} />
          ))}
        </g>
      );
    case "wobble": {
      const w = 3 * Math.sin(t / 1.6);
      return <path d={`M -24 ${4 + w} Q -12 ${-8 - w} 0 ${4 + w} Q 12 ${16 - w} 24 ${4 + w}`} stroke={INK} strokeWidth={5.5} fill="none" strokeLinecap="round" />;
    }
    default:
      return <path d="M -16 2 L 16 2" stroke={INK} strokeWidth={5.5} strokeLinecap="round" />;
  }
}

/* ---------- Effects around the head ---------- */

function Effects({ fx, t }: { fx: Fx; t: number }) {
  const y = HEAD_Y;
  if (fx === "sweat") {
    return (
      <g fill="#7DD3FC" stroke="#0284C7" strokeWidth={2.5}>
        {[0, 1, 2].map((i) => {
          const p = ((t + i * 9) % 27) / 27;
          const sx = [-118, 122, -96][i];
          return <path key={i} opacity={1 - p * 0.8} transform={`translate(${sx} ${y - 70 + p * 80})`} d="M 0 -16 Q 12 2 0 10 Q -12 2 0 -16 Z" />;
        })}
      </g>
    );
  }
  if (fx === "question") {
    return (
      <text x={86} y={y - 128 + 5 * Math.sin(t / 5)} fontSize={96} fontWeight={800} fill={C.amber} stroke="#FFFFFF" strokeWidth={5} paintOrder="stroke" fontFamily="Plus Jakarta Sans, sans-serif">
        ?
      </text>
    );
  }
  if (fx === "sparkle") {
    return (
      <g fill={C.sun} stroke="#CA8A04" strokeWidth={2}>
        {[
          [-150, y - 90],
          [146, y - 120],
          [120, y + 10],
          [-134, y + 30],
        ].map(([sx, sy], i) => {
          const s = 0.7 + 0.5 * Math.abs(Math.sin(t / 5 + i * 1.7));
          return <path key={i} transform={`translate(${sx} ${sy}) scale(${s})`} d="M 0 -22 L 6 -6 L 22 0 L 6 6 L 0 22 L -6 6 L -22 0 L -6 -6 Z" />;
        })}
      </g>
    );
  }
  if (fx === "shock") {
    return (
      <g stroke={C.red} strokeWidth={8} strokeLinecap="round">
        {[-60, -30, 0, 30, 60].map((a, i) => {
          const r1 = 138 + 6 * Math.sin(t / 2 + i);
          const rad = ((a - 90) * Math.PI) / 180;
          return <line key={a} x1={r1 * Math.cos(rad)} y1={y + r1 * Math.sin(rad)} x2={(r1 + 34) * Math.cos(rad)} y2={y + (r1 + 34) * Math.sin(rad)} />;
        })}
      </g>
    );
  }
  if (fx === "sigh") {
    const p = (t % 50) / 50;
    return (
      <g opacity={Math.max(0, 0.9 - p)} fill="#FFFFFF" stroke={C.faint} strokeWidth={2.5}>
        <ellipse cx={110 + p * 50} cy={y + 60 - p * 12} rx={16 + p * 12} ry={11 + p * 7} />
        <ellipse cx={142 + p * 60} cy={y + 46 - p * 18} rx={10 + p * 8} ry={7 + p * 5} />
      </g>
    );
  }
  return null;
}

/* ---------- The rig ---------- */

export const ProceduralCharacter: React.FC<CharacterProps> = ({
  traits,
  x,
  y,
  frame,
  scale = 1,
  facing = 1,
  emotion = "neutral",
  viseme = null,
  pose = "stand",
  gesture = "rest",
  seed = 0,
  opacity = 1,
}) => {
  const face = FACES[emotion] ?? FACES.neutral;
  const t = frame + seed * 37;
  const female = traits.gender === "female";
  const b = traits.build === "slim" ? 0.88 : traits.build === "stout" ? 1.2 : 1;

  const skin = hex(SKIN_HEX, traits.skinTone, SKIN_HEX.medium);
  const skinLine = shade(skin, -0.28);
  const main = hex(OUTFIT_HEX, traits.outfitColor, OUTFIT_HEX.royal_blue);
  const hair = seed % 3 === 1 ? "#2B1A12" : "#17110E";

  // Outfit: what covers the torso, the arms and the legs.
  const outfit = traits.outfitType;
  const top = outfit === "khaki" ? "#B8935A" : outfit === "guard" ? "#93C5FD" : outfit === "hr_suit" ? "#1F2937" : main;
  const topLine = shade(top, -0.3);
  const legs = outfit === "khaki" ? "#8A6A3B" : outfit === "guard" ? "#1E3A5F" : outfit === "hr_suit" ? "#111827" : outfit === "kurti" ? shade(main, -0.45) : outfit === "hoodie" ? "#334155" : "#1F2937";
  const longSleeve = outfit !== "kurti";
  const cuff = longSleeve ? top : skin;
  const capColor = outfit === "guard" ? "#1E3A5F" : outfit === "khaki" ? "#8A6A3B" : main;

  // Motion.
  const speed = pose === "run" ? 2.1 : 3.4;
  const cycle = t / speed;
  const stride = pose === "run" ? 40 : pose === "walk" ? 24 : 0;
  const legA = stride * Math.sin(cycle);
  const bob = pose === "stand" ? 2.2 * Math.sin(t / 13) + (face.bounce ? -Math.abs(Math.sin(t / 4.5)) * face.bounce : 0) : -Math.abs(Math.cos(cycle)) * (pose === "run" ? 16 : 8);
  const shake = face.shake ? face.shake * Math.sin(t * 2.1) : 0;
  const lean = pose === "run" ? 9 : pose === "walk" ? 3 : 0;
  const a = arms(gesture, pose, t, cycle);

  // Blink about every three seconds, a different moment for each character.
  const blinkT = (t + seed * 23) % 92;
  const blink = blinkT < 4 ? [0.55, 0.1, 0.1, 0.55][blinkT] : 1;
  const eyeOpen = face.eye * blink;
  const look = 5;

  const sw = 78 * b;
  const ww = (traits.build === "stout" ? 84 : 62) * b;
  const sy = -392;
  const hemY = outfit === "kurti" ? -128 : -214;

  const brow = (side: -1 | 1) => {
    const lift = face.brow + (side === 1 ? face.skew : -face.skew * 0.4);
    return (
      <g transform={`translate(${side * 36 + 8} ${HEAD_Y - 44 - lift}) rotate(${side * face.worry})`}>
        <path d="M -19 0 Q 0 -7 19 0" stroke={INK} strokeWidth={female ? 6 : 8} strokeLinecap="round" fill="none" />
      </g>
    );
  };

  const eye = (side: -1 | 1) => {
    const ex = side * 36 + 8;
    const ey = HEAD_Y - 6;
    if (face.eyes === "happy" && blink === 1) {
      return <path d={`M ${ex - 17} ${ey + 4} Q ${ex} ${ey - 16} ${ex + 17} ${ey + 4}`} stroke={INK} strokeWidth={6} fill="none" strokeLinecap="round" />;
    }
    return (
      <g>
        <ellipse cx={ex} cy={ey} rx={17} ry={Math.max(1.6, 20 * eyeOpen)} fill="#FFFFFF" stroke={INK} strokeWidth={3} />
        {eyeOpen > 0.35 ? (
          <g>
            <circle cx={ex + look} cy={ey + 1} r={9.5 * face.pupil} fill={INK} />
            <circle cx={ex + look + 3} cy={ey - 3} r={3} fill="#FFFFFF" />
          </g>
        ) : null}
        {female && eyeOpen > 0.35 ? <path d={`M ${ex + side * 15} ${ey - 12} l ${side * 9} -7`} stroke={INK} strokeWidth={3.5} strokeLinecap="round" /> : null}
      </g>
    );
  };

  return (
    <g transform={`translate(${x + shake} ${y}) scale(${scale * facing} ${scale})`} opacity={opacity}>
      <ellipse cx={0} cy={4} rx={110 * b} ry={16} fill="#000000" opacity={0.16} />

      <g transform={`translate(0 ${bob}) rotate(${lean})`}>
        <BackHair style={traits.hairStyle} color={hair} />

        {/* Back arm (the one away from whoever the character is facing). */}
        <ArmShape sx={-sw + 10} sy={sy} arm={a.back} sleeve={shade(top, -0.12)} cuff={longSleeve ? shade(top, -0.12) : shade(skin, -0.08)} skin={shade(skin, -0.08)}>
          {traits.prop === "resume_folder" || traits.prop === "clipboard" ? <HeldProp kind={traits.prop} /> : null}
        </ArmShape>

        {traits.prop === "backpack" ? (
          <g>
            <rect x={-sw - 34} y={-398} width={70} height={170} rx={26} fill="#F59E0B" stroke="#B45309" strokeWidth={4} />
            <rect x={-sw - 26} y={-330} width={40} height={60} rx={10} fill="#FBBF24" stroke="#B45309" strokeWidth={3} />
          </g>
        ) : null}

        {/* Legs */}
        {([-1, 1] as const).map((side) => (
          <g key={side} transform={`translate(${side * 30 * b} -222) rotate(${side * legA})`}>
            <line x1={0} y1={0} x2={0} y2={198} stroke={side === -1 ? shade(legs, -0.15) : legs} strokeWidth={46} strokeLinecap="round" />
            <path d="M -24 196 Q -26 222 6 222 L 44 222 Q 52 204 24 196 Z" fill={female ? "#7C2D12" : "#111827"} />
          </g>
        ))}

        {/* Torso */}
        <rect x={-21} y={-428} width={42} height={46} rx={14} fill={skin} stroke={skinLine} strokeWidth={2.5} />
        <path
          d={`M ${-sw} ${sy + 6} Q ${-sw} ${sy - 18} ${-sw + 22} ${sy - 18} L ${sw - 22} ${sy - 18} Q ${sw} ${sy - 18} ${sw} ${sy + 6} L ${ww + (outfit === "kurti" ? 16 : 0)} ${hemY} Q 0 ${hemY + 16} ${-ww - (outfit === "kurti" ? 16 : 0)} ${hemY} Z`}
          fill={top}
          stroke={topLine}
          strokeWidth={3.5}
          strokeLinejoin="round"
        />

        {/* Outfit details */}
        {outfit === "formal" ? (
          <g>
            <path d={`M -26 ${sy - 18} L 0 ${sy + 16} L 26 ${sy - 18} L 14 ${sy - 24} L 0 ${sy - 6} L -14 ${sy - 24} Z`} fill={shade(top, 0.35)} stroke={topLine} strokeWidth={2.5} />
            <line x1={0} y1={sy + 16} x2={0} y2={hemY + 4} stroke={topLine} strokeWidth={2.5} />
            {[sy + 50, sy + 90, sy + 130].map((by) => (
              <circle key={by} cx={0} cy={by} r={4.5} fill={shade(top, 0.5)} stroke={topLine} strokeWidth={1.5} />
            ))}
            {!female ? <path d={`M -9 ${sy - 2} L 9 ${sy - 2} L 13 ${sy + 84} L 0 ${sy + 104} L -13 ${sy + 84} Z`} fill={shade(top, -0.5)} /> : null}
            <rect x={-ww - 2} y={hemY - 12} width={ww * 2 + 4} height={14} rx={4} fill="#111827" />
          </g>
        ) : null}
        {outfit === "kurti" ? (
          <g>
            <path d={`M -22 ${sy - 18} Q 0 ${sy + 34} 22 ${sy - 18}`} fill={skin} stroke={topLine} strokeWidth={3} />
            <line x1={0} y1={sy + 8} x2={0} y2={sy + 96} stroke={shade(top, 0.45)} strokeWidth={6} strokeLinecap="round" />
            <path d={`M ${-ww - 16} ${hemY} Q 0 ${hemY + 16} ${ww + 16} ${hemY}`} stroke={shade(top, 0.45)} strokeWidth={7} fill="none" />
            <path d={`M ${sw - 10} ${sy - 18} Q ${sw - 44} ${sy + 60} ${-sw + 6} ${sy + 110}`} stroke={shade(top, 0.5)} strokeWidth={16} fill="none" strokeLinecap="round" opacity={0.9} />
          </g>
        ) : null}
        {outfit === "hoodie" ? (
          <g>
            <path d={`M -44 ${sy - 14} Q 0 ${sy + 30} 44 ${sy - 14} Q 0 ${sy - 34} -44 ${sy - 14} Z`} fill={shade(top, -0.18)} stroke={topLine} strokeWidth={3} />
            <line x1={-12} y1={sy + 8} x2={-14} y2={sy + 64} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
            <line x1={12} y1={sy + 8} x2={14} y2={sy + 64} stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
            <path d={`M -42 ${hemY - 70} L 42 ${hemY - 70} L 52 ${hemY - 18} L -52 ${hemY - 18} Z`} fill={shade(top, -0.12)} stroke={topLine} strokeWidth={3} strokeLinejoin="round" />
            <rect x={-ww - 2} y={hemY - 14} width={ww * 2 + 4} height={16} rx={7} fill={shade(top, -0.25)} />
          </g>
        ) : null}
        {outfit === "blazer" || outfit === "hr_suit" ? (
          <g>
            <path d={`M -24 ${sy - 18} L 0 ${sy + 96} L 24 ${sy - 18} Z`} fill="#FFFFFF" />
            {outfit === "hr_suit" || !female ? <path d={`M -8 ${sy - 4} L 8 ${sy - 4} L 11 ${sy + 70} L 0 ${sy + 88} L -11 ${sy + 70} Z`} fill={outfit === "hr_suit" ? C.royal : shade(top, -0.45)} /> : null}
            <path d={`M -24 ${sy - 18} L -46 ${sy + 30} L -4 ${sy + 100} L 0 ${sy + 96} Z`} fill={shade(top, 0.14)} stroke={topLine} strokeWidth={2.5} strokeLinejoin="round" />
            <path d={`M 24 ${sy - 18} L 46 ${sy + 30} L 4 ${sy + 100} L 0 ${sy + 96} Z`} fill={shade(top, 0.14)} stroke={topLine} strokeWidth={2.5} strokeLinejoin="round" />
            <circle cx={0} cy={sy + 128} r={5} fill={shade(top, 0.5)} />
            {outfit === "hr_suit" ? (
              <g>
                <path d={`M -30 ${sy - 14} L 22 ${sy + 76}`} stroke={C.transit} strokeWidth={4} />
                <rect x={10} y={sy + 72} width={34} height={44} rx={5} fill="#FFFFFF" stroke={C.transit} strokeWidth={3} />
                <circle cx={27} cy={sy + 88} r={7} fill={C.faint} />
                <rect x={17} y={sy + 100} width={20} height={5} rx={2} fill={C.faint} />
              </g>
            ) : null}
          </g>
        ) : null}
        {outfit === "khaki" || outfit === "guard" ? (
          <g>
            <path d={`M -26 ${sy - 18} L 0 ${sy + 14} L 26 ${sy - 18} L 14 ${sy - 24} L 0 ${sy - 6} L -14 ${sy - 24} Z`} fill={shade(top, 0.25)} stroke={topLine} strokeWidth={2.5} />
            <line x1={0} y1={sy + 14} x2={0} y2={hemY + 4} stroke={topLine} strokeWidth={2.5} />
            <rect x={18} y={sy + 34} width={40} height={38} rx={5} fill={shade(top, -0.1)} stroke={topLine} strokeWidth={2.5} />
            <rect x={-58} y={sy + 34} width={40} height={38} rx={5} fill={shade(top, -0.1)} stroke={topLine} strokeWidth={2.5} />
            <rect x={-ww - 2} y={hemY - 14} width={ww * 2 + 4} height={16} rx={4} fill="#111827" />
            <rect x={-12} y={hemY - 16} width={24} height={20} rx={4} fill="#FACC15" stroke="#A16207" strokeWidth={2} />
            {outfit === "guard" ? (
              <g>
                <rect x={-sw + 2} y={sy - 20} width={38} height={13} rx={4} fill="#1E3A5F" />
                <rect x={sw - 40} y={sy - 20} width={38} height={13} rx={4} fill="#1E3A5F" />
                <path d={`M 28 ${sy + 20} l 9 -8 l 9 8 l -3 11 h -12 Z`} fill="#FACC15" stroke="#A16207" strokeWidth={2} />
              </g>
            ) : (
              <path d={`M ${-sw + 4} ${sy - 14} Q ${-sw + 30} ${sy + 60} ${-sw + 14} ${sy + 124}`} stroke="#EF4444" strokeWidth={15} fill="none" strokeLinecap="round" />
            )}
          </g>
        ) : null}
        {traits.prop === "backpack" ? (
          <g stroke="#B45309" strokeWidth={11} fill="none" strokeLinecap="round">
            <path d={`M ${-sw + 20} ${sy - 14} Q ${-sw + 10} ${sy + 70} ${-sw + 22} ${sy + 130}`} />
            <path d={`M ${sw - 20} ${sy - 14} Q ${sw - 10} ${sy + 70} ${sw - 22} ${sy + 130}`} />
          </g>
        ) : null}

        {/* Head */}
        <g transform={`rotate(${face.tilt} 0 ${HEAD_Y + 80})`}>
          <ellipse cx={-RX + 2} cy={HEAD_Y + 6} rx={15} ry={22} fill={skin} stroke={skinLine} strokeWidth={2.5} />
          <ellipse cx={RX - 2} cy={HEAD_Y + 6} rx={15} ry={22} fill={skin} stroke={skinLine} strokeWidth={2.5} />
          {female ? <circle cx={-RX + 1} cy={HEAD_Y + 30} r={6} fill="#FACC15" stroke="#A16207" strokeWidth={1.5} /> : null}
          <ellipse cx={0} cy={HEAD_Y} rx={female ? RX - 3 : RX} ry={RY} fill={skin} stroke={skinLine} strokeWidth={3} />

          {traits.facialHair === "stubble" ? <path d={`M -78 ${HEAD_Y + 30} Q -70 ${HEAD_Y + 100} 0 ${HEAD_Y + 102} Q 70 ${HEAD_Y + 100} 78 ${HEAD_Y + 30} Q 60 ${HEAD_Y + 66} 8 ${HEAD_Y + 68} Q -50 ${HEAD_Y + 66} -78 ${HEAD_Y + 30} Z`} fill={hair} opacity={0.2} /> : null}
          {traits.facialHair === "beard" ? <path d={`M -90 ${HEAD_Y + 10} Q -84 ${HEAD_Y + 112} 0 ${HEAD_Y + 114} Q 84 ${HEAD_Y + 112} 90 ${HEAD_Y + 10} Q 70 ${HEAD_Y + 44} 44 ${HEAD_Y + 34} Q 8 ${HEAD_Y + 22} -28 ${HEAD_Y + 34} Q -60 ${HEAD_Y + 44} -90 ${HEAD_Y + 10} Z`} fill={hair} /> : null}

          <circle cx={-50} cy={HEAD_Y + 34} r={15} fill="#F87171" opacity={0.22} />
          <circle cx={66} cy={HEAD_Y + 34} r={15} fill="#F87171" opacity={0.22} />

          {eye(-1)}
          {eye(1)}
          {brow(-1)}
          {brow(1)}
          <path d={`M 12 ${HEAD_Y + 12} q 10 8 0 14`} stroke={skinLine} strokeWidth={4} fill="none" strokeLinecap="round" />

          {traits.glasses ? (
            <g stroke="#0F172A" strokeWidth={5} fill="#FFFFFF" fillOpacity={0.14}>
              <rect x={-54} y={HEAD_Y - 32} width={50} height={46} rx={14} />
              <rect x={20} y={HEAD_Y - 32} width={50} height={46} rx={14} />
              <line x1={-4} y1={HEAD_Y - 10} x2={20} y2={HEAD_Y - 10} />
              <line x1={-54} y1={HEAD_Y - 14} x2={-RX + 6} y2={HEAD_Y - 20} />
            </g>
          ) : null}

          <g transform={`translate(10 ${HEAD_Y + 52})`}>
            <Mouth rest={face.mouth} viseme={viseme} t={t} />
          </g>
          {traits.facialHair === "moustache" || traits.facialHair === "beard" ? (
            <path d={`M -22 ${HEAD_Y + 38} Q -6 ${HEAD_Y + 24} 10 ${HEAD_Y + 34} Q 26 ${HEAD_Y + 24} 42 ${HEAD_Y + 38} Q 26 ${HEAD_Y + 44} 10 ${HEAD_Y + 40} Q -6 ${HEAD_Y + 44} -22 ${HEAD_Y + 38} Z`} fill={hair} />
          ) : null}
          {female && traits.outfitType === "kurti" ? <circle cx={8} cy={HEAD_Y - 58} r={5} fill="#B91C1C" /> : null}

          <FrontHair style={traits.hairStyle} color={hair} capColor={capColor} />
          <Effects fx={face.fx} t={t} />
        </g>

        {/* Front arm, over everything, with whatever it holds. */}
        <ArmShape sx={sw - 10} sy={sy} arm={a.front} sleeve={top} cuff={cuff} skin={skin}>
          {traits.prop === "smartphone" || traits.prop === "stopwatch" || traits.prop === "auto_wheel" ? <HeldProp kind={traits.prop} /> : null}
        </ArmShape>
      </g>
    </g>
  );
};
