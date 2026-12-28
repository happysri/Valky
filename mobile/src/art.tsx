/**
 * Valky's own illustrations, drawn as vectors so they stay sharp and add nothing to the
 * download. One friendly flat style: round heads, simple shapes, the app's palette.
 * No third-party logos appear anywhere; chat bubbles and vehicles are generic.
 */
import Svg, { Circle, Ellipse, G, Path, Rect, Line, Polygon } from "react-native-svg";
import { C } from "./theme";

type Box = { width?: number; height?: number };

/** Head and shoulders of a student. Drawn inside a 60 x 80 box at (x, y). */
function Person({ x = 0, y = 0, shirt = C.action, glasses = false, pack = C.royal, flip = false, cap = false }: { x?: number; y?: number; shirt?: string; glasses?: boolean; pack?: string; flip?: boolean; cap?: boolean }) {
  return (
    <G transform={`translate(${x} ${y})${flip ? " translate(60 0) scale(-1 1)" : ""}`}>
      {/* backpack */}
      <Rect x={8} y={38} width={44} height={40} rx={12} fill={pack} />
      {/* body */}
      <Path d="M10 80c0-20 8-32 20-32s20 12 20 32z" fill={shirt} />
      <Path d="M18 52v26M42 52v26" stroke={pack} strokeWidth={4} strokeLinecap="round" />
      {/* neck and head */}
      <Rect x={25} y={38} width={10} height={10} rx={3} fill="#b9794c" />
      <Circle cx={30} cy={26} r={15} fill={C.skin} />
      {/* hair */}
      <Path d="M15 24c-1-12 8-17 16-17s15 5 14 15c-4-5-10-7-16-7-5 0-9 3-14 9z" fill={C.hair} />
      {/* face */}
      <Circle cx={24.500} cy={27} r={1.700} fill={C.hair} />
      <Circle cx={35.500} cy={27} r={1.700} fill={C.hair} />
      <Path d="M25 33c3 3 7 3 10 0" stroke={C.hair} strokeWidth={1.800} strokeLinecap="round" fill="none" />
      {glasses ? (
        <G stroke={C.hair} strokeWidth={1.600} fill="none">
          <Circle cx={24.500} cy={27} r={4.500} />
          <Circle cx={35.500} cy={27} r={4.500} />
          <Line x1={29} y1={27} x2={31} y2={27} />
        </G>
      ) : null}
      {cap ? (
        <G>
          <Polygon points="30,3 52,11 30,19 8,11" fill="#1e293b" />
          <Rect x={20} y={13} width={20} height={7} rx={2} fill="#1e293b" />
          <Path d="M50 11v10" stroke={C.amber} strokeWidth={2} strokeLinecap="round" />
          <Circle cx={50} cy={22} r={2.200} fill={C.amber} />
        </G>
      ) : null}
    </G>
  );
}

const Spark = ({ x, y, s = 1, color = "#fff" }: { x: number; y: number; s?: number; color?: string }) => (
  <Path transform={`translate(${x} ${y}) scale(${s})`} d="M0-6l1.600 4.400L6 0l-4.400 1.600L0 6l-1.600-4.400L-6 0l4.400-1.600z" fill={color} />
);

/** Paste Drive: a student forwarding chat messages that turn into a route. */
export function PasteArt({ width = 320, height = 120 }: Box) {
  return (
    <Svg width={width} height={height} viewBox="0 0 320 120">
      <Circle cx={250} cy={62} r={46} fill="#fde7c7" />
      <Spark x={292} y={22} s={1.100} color="#fbbf24" />
      <Spark x={205} y={98} s={0.800} color="#fbbf24" />
      <Person x={24} y={30} shirt={C.action} pack={C.royal} />
      {/* phone in hand */}
      <Rect x={74} y={68} width={15} height={26} rx={3.500} fill="#1e293b" />
      <Rect x={76.500} y={71} width={10} height={18} rx={1.500} fill="#93c5fd" />
      {/* generic chat bubbles */}
      <G>
        <Path d="M112 34h30a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8h-18l-9 7v-7h-3a8 8 0 0 1-8-8v-8a8 8 0 0 1 8-8z" fill="#22c55e" />
        <Path d="M116 44h22M116 50h14" stroke="#fff" strokeWidth={2.600} strokeLinecap="round" />
        <Path d="M128 74h24a7 7 0 0 1 7 7v6a7 7 0 0 1-7 7h-3v6l-8-6h-13a7 7 0 0 1-7-7v-6a7 7 0 0 1 7-7z" fill="#38bdf8" />
        <Path d="M131 84h18" stroke="#fff" strokeWidth={2.600} strokeLinecap="round" />
      </G>
      {/* arrow */}
      <Path d="M164 62c14-10 26-10 38-4" stroke="#16a34a" strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M196 50l9 8-11 5" stroke="#16a34a" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* compass under a magnifier */}
      <Circle cx={250} cy={60} r={28} fill="#fff" stroke={C.amber} strokeWidth={6} />
      <Polygon points="250,40 257,60 250,80 243,60" fill="#cbd5e1" />
      <Polygon points="250,40 257,60 243,60" fill={C.red} />
      <Circle cx={250} cy={60} r={3.500} fill="#1e293b" />
      <Path d="M270 82l16 17" stroke="#b45309" strokeWidth={8} strokeLinecap="round" />
    </Svg>
  );
}

/** Refer & Earn: two friends, a high five. */
export function HighFiveArt({ width = 300, height = 130 }: Box) {
  return (
    <Svg width={width} height={height} viewBox="0 0 300 130">
      <Circle cx={150} cy={74} r={62} fill="#ffffff" opacity={0.120} />
      <Spark x={52} y={30} s={1.200} />
      <Spark x={252} y={44} />
      <Spark x={228} y={104} s={0.700} />
      <Path d="M150 6v14M136 12l6 12M164 12l-6 12" stroke="#fde68a" strokeWidth={3.500} strokeLinecap="round" />
      <Person x={66} y={46} shirt={C.action} pack="#1e3a8a" />
      <Person x={174} y={46} shirt="#38bdf8" pack={C.action} flip />
      {/* raised arms meeting */}
      <Path d="M112 96c14-14 24-34 34-52" stroke={C.skin} strokeWidth={11} strokeLinecap="round" fill="none" />
      <Path d="M188 96c-14-14-24-34-34-52" stroke={C.skin} strokeWidth={11} strokeLinecap="round" fill="none" />
      <Path d="M112 96c8-8 14-18 20-28" stroke={C.action} strokeWidth={12} strokeLinecap="round" fill="none" />
      <Path d="M188 96c-8-8-14-18-20-28" stroke="#38bdf8" strokeWidth={12} strokeLinecap="round" fill="none" />
      {/* papers */}
      <Rect x={84} y={98} width={18} height={24} rx={2} fill="#fff" transform="rotate(-8 93 110)" />
      <Rect x={198} y={98} width={18} height={24} rx={2} fill="#fde68a" transform="rotate(8 207 110)" />
    </Svg>
  );
}

/** Print Pack: a graduate at a printer. */
export function PrinterArt({ width = 130, height = 100 }: Box) {
  return (
    <Svg width={width} height={height} viewBox="0 0 130 100">
      <Rect x={84} y={8} width={34} height={24} rx={3} fill="#fde7c7" />
      <Path d="M90 16h22M90 22h14" stroke="#f1b97a" strokeWidth={2.500} strokeLinecap="round" />
      <Person x={54} y={12} shirt={C.action} pack={C.royal} cap />
      {/* printer */}
      <Rect x={6} y={52} width={56} height={34} rx={6} fill="#e2e8f0" />
      <Rect x={14} y={38} width={40} height={18} rx={2} fill="#fff" stroke="#cbd5e1" strokeWidth={1.500} />
      <Path d="M20 44h28M20 49h20" stroke="#94a3b8" strokeWidth={2} strokeLinecap="round" />
      <Rect x={12} y={62} width={44} height={6} rx={3} fill="#94a3b8" />
      <Circle cx={52} cy={76} r={2.600} fill="#22c55e" />
      <Rect x={16} y={84} width={36} height={12} rx={2} fill="#fff" stroke="#cbd5e1" strokeWidth={1.500} />
    </Svg>
  );
}

/** My Day header: a student with glasses and folders. */
export function StudentArt({ width = 96, height = 110 }: Box) {
  return (
    <Svg width={width} height={height} viewBox="0 0 96 110">
      <Circle cx={52} cy={62} r={46} fill="#ffffff" opacity={0.160} />
      <G transform="translate(8 6) scale(1.250)">
        <Person shirt="#f8fafc" pack="#b45309" glasses />
        <Rect x={4} y={56} width={22} height={24} rx={2.500} fill={C.amber} transform="rotate(-10 15 68)" />
        <Rect x={8} y={58} width={18} height={20} rx={2} fill="#fde68a" transform="rotate(-4 17 68)" />
      </G>
    </Svg>
  );
}

/** Drive Card: a graduate giving a thumbs up. */
export function GradArt({ width = 76, height = 86 }: Box) {
  return (
    <Svg width={width} height={height} viewBox="0 0 76 86">
      <G transform="translate(4 4)">
        <Person shirt="#1e3a8a" pack={C.action} cap />
        <Path d="M50 62c6-2 10-8 12-16" stroke={C.skin} strokeWidth={8} strokeLinecap="round" fill="none" />
        <Path d="M62 46v-8" stroke={C.skin} strokeWidth={6} strokeLinecap="round" />
      </G>
    </Svg>
  );
}

/** The walking mascot on the fare-saver card. */
export function MascotArt({ width = 62, height = 70 }: Box) {
  return (
    <Svg width={width} height={height} viewBox="0 0 62 70">
      <Ellipse cx={31} cy={66} rx={18} ry={3} fill="#e7c873" />
      <Path d="M22 54l-4 9M40 54l5 9" stroke="#b45309" strokeWidth={4.500} strokeLinecap="round" />
      <Rect x={10} y={30} width={14} height={20} rx={6} fill={C.royal} />
      <Circle cx={32} cy={32} r={22} fill="#fbbf24" />
      <Circle cx={32} cy={36} r={13} fill="#fde68a" />
      <Circle cx={25} cy={27} r={3} fill="#1e293b" />
      <Circle cx={39} cy={27} r={3} fill="#1e293b" />
      <Circle cx={26} cy={26} r={1} fill="#fff" />
      <Circle cx={40} cy={26} r={1} fill="#fff" />
      <Path d="M27 35c3 4 7 4 10 0" stroke="#1e293b" strokeWidth={2.200} strokeLinecap="round" fill="none" />
      <Path d="M52 30l7-7" stroke="#fbbf24" strokeWidth={6} strokeLinecap="round" />
    </Svg>
  );
}

/* ---------- Ways to travel ---------- */

export function TrainArt({ size = 52 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 52 52">
      <Rect x={5} y={12} width={42} height={26} rx={8} fill="#dbe4f5" />
      <Path d="M5 22h42v8a8 8 0 0 1-8 8H13a8 8 0 0 1-8-8z" fill={C.royal} />
      <Rect x={10} y={16} width={10} height={9} rx={2} fill="#7dd3fc" />
      <Rect x={22} y={16} width={10} height={9} rx={2} fill="#7dd3fc" />
      <Rect x={34} y={16} width={9} height={9} rx={2} fill="#7dd3fc" />
      <Path d="M5 31h42" stroke="#fff" strokeWidth={2} />
      <Circle cx={15} cy={40} r={3.500} fill="#334155" />
      <Circle cx={37} cy={40} r={3.500} fill="#334155" />
      <Path d="M2 45h48" stroke="#94a3b8" strokeWidth={2.500} strokeLinecap="round" />
    </Svg>
  );
}

export function BikeArt({ size = 52 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 52 52">
      <Circle cx={12} cy={38} r={7} fill="#334155" />
      <Circle cx={12} cy={38} r={3} fill="#cbd5e1" />
      <Circle cx={41} cy={38} r={7} fill="#334155" />
      <Circle cx={41} cy={38} r={3} fill="#cbd5e1" />
      <Path d="M9 36c2-9 10-10 16-8l6 8h8c0-7-4-11-8-12l-2-7h-6" fill="#facc15" />
      <Path d="M27 17h7" stroke="#334155" strokeWidth={3} strokeLinecap="round" />
      <Circle cx={22} cy={12} r={6} fill="#facc15" />
      <Path d="M17 12a5 5 0 0 1 10 0z" fill="#1e293b" />
      <Path d="M22 18c-4 2-5 6-4 10h9l-1-8z" fill={C.royal} />
    </Svg>
  );
}

export function AutoArt({ size = 52 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 52 52">
      <Path d="M8 36V24c0-9 7-13 16-13h10c6 0 10 5 11 13l1 12z" fill="#facc15" />
      <Path d="M8 28h38v8H8z" fill="#16a34a" />
      <Path d="M16 16h9v10H13c0-5 1-8 3-10zM28 16h7c3 1 5 5 6 10H28z" fill="#bae6fd" />
      <Path d="M24 12h12" stroke="#1e293b" strokeWidth={3} strokeLinecap="round" />
      <Circle cx={15} cy={39} r={5.500} fill="#334155" />
      <Circle cx={15} cy={39} r={2.200} fill="#cbd5e1" />
      <Circle cx={39} cy={39} r={5.500} fill="#334155" />
      <Circle cx={39} cy={39} r={2.200} fill="#cbd5e1" />
    </Svg>
  );
}

export function CabArt({ size = 52 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 52 52">
      <Path d="M6 36v-7l6-3 5-9h18l6 9 5 3v7z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth={1.500} />
      <Path d="M19 19h6v7h-9zM28 19h6l3 7h-9z" fill="#bae6fd" />
      <Rect x={22} y={12} width={8} height={5} rx={1.500} fill="#facc15" />
      <Circle cx={15} cy={38} r={5} fill="#334155" />
      <Circle cx={37} cy={38} r={5} fill="#334155" />
    </Svg>
  );
}

/* ---------- Timeline badges ---------- */

export type BadgeKind = "ready" | "leave" | "report" | "travel" | "meal" | "home";
const BADGE: Record<BadgeKind, string> = { ready: "#f5b82e", leave: "#12a594", report: C.royal, travel: "#12a594", meal: "#f08a24", home: "#7c6ee6" };
export const badgeColor = (k: BadgeKind) => BADGE[k];

export function Badge({ kind, size = 44 }: { kind: BadgeKind; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 44 44">
      <Circle cx={22} cy={22} r={22} fill={BADGE[kind]} />
      {kind === "ready" ? (
        <G>
          <Rect x={12} y={15} width={14} height={17} rx={2} fill="#fff" />
          <Path d="M15 20h8M15 24h8M15 28h5" stroke="#f5b82e" strokeWidth={1.800} strokeLinecap="round" />
          <Rect x={22} y={12} width={11} height={14} rx={2} fill="#fde68a" stroke="#fff" strokeWidth={1.500} />
        </G>
      ) : null}
      {kind === "leave" || kind === "travel" ? (
        <G>
          <Rect x={12} y={11} width={20} height={18} rx={5} fill="#fff" />
          <Rect x={15} y={14} width={14} height={6} rx={1.500} fill="#7dd3fc" />
          <Circle cx={17} cy={24} r={1.700} fill="#12a594" />
          <Circle cx={27} cy={24} r={1.700} fill="#12a594" />
          <Path d="M16 29l-3 5M28 29l3 5" stroke="#fff" strokeWidth={2.400} strokeLinecap="round" />
        </G>
      ) : null}
      {kind === "report" ? (
        <G>
          <Rect x={13} y={11} width={12} height={22} rx={1.500} fill="#fff" />
          <Rect x={25} y={18} width={7} height={15} rx={1.500} fill="#c7d2fe" />
          <Path d="M16 15h2M20 15h2M16 19h2M20 19h2M16 23h2M20 23h2M16 27h2M20 27h2" stroke={C.royal} strokeWidth={1.800} strokeLinecap="round" />
        </G>
      ) : null}
      {kind === "meal" ? (
        <G>
          <Path d="M11 22h22a11 11 0 0 1-22 0z" fill="#fff" />
          <Path d="M16 18c0-2 2-2 2-4M22 18c0-2 2-2 2-4M28 18c0-2 2-2 2-4" stroke="#fff" strokeWidth={2} strokeLinecap="round" fill="none" />
        </G>
      ) : null}
      {kind === "home" ? <Path d="M11 22l11-10 11 10v10a1 1 0 0 1-1 1h-6v-7h-8v7h-6a1 1 0 0 1-1-1z" fill="#fff" /> : null}
    </Svg>
  );
}

/* ---------- Document thumbnails ---------- */

export function DocThumb({ kind, size = 84 }: { kind: "resume" | "id" | "photo" | "attire"; size?: number }) {
  const bg = { resume: C.royal, id: "#14a89a", photo: "#f6b93b", attire: "#e2e8f0" }[kind];
  return (
    <Svg width={size} height={size} viewBox="0 0 84 84">
      <Rect width={84} height={84} rx={12} fill={bg} />
      {kind === "resume" ? (
        <G>
          <Rect x={22} y={12} width={40} height={60} rx={4} fill="#fff" />
          <Circle cx={32} cy={24} r={5} fill="#f1a36b" />
          <Path d="M41 21h15M41 27h10M28 37h28M28 43h28M28 49h20M28 57h28M28 63h14" stroke="#cbd5e1" strokeWidth={2.600} strokeLinecap="round" />
        </G>
      ) : null}
      {kind === "id" ? (
        <G>
          <Rect x={10} y={22} width={64} height={40} rx={5} fill="#fff" />
          <Rect x={16} y={30} width={18} height={22} rx={3} fill="#bfdbfe" />
          <Circle cx={25} cy={38} r={4.500} fill={C.skin} />
          <Path d="M18 52c1-6 13-6 14 0z" fill={C.royal} />
          <Path d="M40 32h26M40 38h20M40 44h24" stroke="#cbd5e1" strokeWidth={2.600} strokeLinecap="round" />
          <Rect x={54} y={48} width={12} height={9} rx={1} fill="#334155" />
        </G>
      ) : null}
      {kind === "photo" ? (
        <G>
          <Rect x={20} y={12} width={44} height={60} rx={4} fill="#fff" />
          <Rect x={25} y={17} width={34} height={50} rx={2} fill="#bfdbfe" />
          <Circle cx={42} cy={36} r={9} fill={C.skin} />
          <Path d="M33 33c0-8 18-8 18 0-5-3-13-3-18 0z" fill={C.hair} />
          <Path d="M27 67c1-14 29-14 30 0z" fill="#1e3a8a" />
        </G>
      ) : null}
      {kind === "attire" ? (
        <G>
          <Path d="M24 20l10-6 8 8 8-8 10 6 6 14-10 4v32H28V38l-10-4z" fill="#fff" stroke="#94a3b8" strokeWidth={1.500} />
          <Path d="M42 22l-4 10 4 24 4-24z" fill={C.royal} />
        </G>
      ) : null}
    </Svg>
  );
}

/** A small poster with a QR-like tile, for the notice-board card. */
export function PosterArt({ width = 78, height = 100 }: Box) {
  return (
    <Svg width={width} height={height} viewBox="0 0 78 100">
      <G transform="rotate(6 39 50)">
        <Rect x={8} y={4} width={62} height={90} rx={6} fill="#fff" stroke="#e2c98a" strokeWidth={1.500} />
        <Path d="M8 78l62-10v20a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z" fill="#7c6ee6" />
        <Path d="M22 18l6 10 6-10" stroke={C.royal} strokeWidth={3.500} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M40 20h18M40 26h12" stroke="#cbd5e1" strokeWidth={2.500} strokeLinecap="round" />
        <Rect x={24} y={38} width={30} height={30} rx={2} fill="#fff" stroke="#334155" strokeWidth={1.500} />
        <Path d="M28 42h7v7h-7zM43 42h7v7h-7zM28 57h7v7h-7zM40 53h3v3h-3zM45 58h5v6h-5zM38 44h2M38 60h3" fill="#334155" stroke="#334155" strokeWidth={1} />
      </G>
    </Svg>
  );
}
