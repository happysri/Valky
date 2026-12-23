import React from "react";
import { AbsoluteFill, interpolate, spring } from "remotion";
import type { Overlay, SceneKey, TimeOfDay, Traits, Weather } from "../types";
import { C, FONT_HEAD, FPS, GROUND_Y, HEIGHT, WIDTH, rand, shade } from "../theme";
import { AutoRickshaw, Bike, Bus, Car, MetroTrain, OfficeGate, PrintShop, TiffinStall } from "./CartoonScenes";
import { ProceduralCharacter } from "./ProceduralCharacter";
import { MiniBadge, PhoneOverlay, ValkyLogo } from "./ValkyUI";

/**
 * Backgrounds built from parts, so one script field (`scene`) plus weather and time of day
 * gives a different place every day. Also the pieces that sit around a scene: the camera,
 * the floating Valky screen and the "Without Valky / With Valky" split.
 */

/* ---------- Camera ---------- */

export type Cam = { s: number; fx: number; fy: number };
export const WIDE: Cam = { s: 1, fx: WIDTH / 2, fy: HEIGHT / 2 };

const clampFocus = (c: Cam): Cam => {
  const hw = WIDTH / 2 / c.s;
  const hh = HEIGHT / 2 / c.s;
  return { s: c.s, fx: Math.max(hw, Math.min(WIDTH - hw, c.fx)), fy: Math.max(hh, Math.min(HEIGHT - hh, c.fy)) };
};
export const closeOn = (x: number, y: number, s = 1.34): Cam => clampFocus({ s, fx: x, fy: y });
export const mixCam = (a: Cam, b: Cam, p: number): Cam => ({ s: a.s + (b.s - a.s) * p, fx: a.fx + (b.fx - a.fx) * p, fy: a.fy + (b.fy - a.fy) * p });
/** Where a point of the scene lands on screen through this camera. */
export const project = (c: Cam, x: number, y: number) => ({ x: WIDTH / 2 + c.s * (x - c.fx), y: HEIGHT / 2 + c.s * (y - c.fy) });
/** Spring move from one framing to the next, `since` frames after the cut. */
export const moveCam = (from: Cam, to: Cam, since: number) => mixCam(from, to, spring({ frame: since, fps: FPS, config: { damping: 26, stiffness: 120, mass: 0.9 } }));

export const Camera: React.FC<{ cam: Cam; children: React.ReactNode }> = ({ cam, children }) => (
  <AbsoluteFill style={{ transformOrigin: "0 0", transform: `translate(${WIDTH / 2}px, ${HEIGHT / 2}px) scale(${cam.s}) translate(${-cam.fx}px, ${-cam.fy}px)` }}>{children}</AbsoluteFill>
);

/* ---------- Sky, weather, city ---------- */

const SKY: Record<TimeOfDay, { top: string; bottom: string; far: string; near: string; lit: boolean }> = {
  morning: { top: "#7DD3FC", bottom: "#FEF3C7", far: "#BFD9EE", near: "#9DBFDD", lit: false },
  day: { top: "#38BDF8", bottom: "#E0F2FE", far: "#B4D4EC", near: "#8FB6D8", lit: false },
  evening: { top: "#7C3AED", bottom: "#FDBA74", far: "#8B6FB8", near: "#6B4F9A", lit: true },
  night: { top: "#0B1026", bottom: "#1E2A4A", far: "#1D2947", near: "#141D36", lit: true },
};

const Sky: React.FC<{ id: string; time: TimeOfDay; frame: number; weather: Weather }> = ({ id, time, frame, weather }) => {
  const sky = SKY[time];
  const dull = weather !== "clear";
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={dull ? shade(sky.top, -0.25) : sky.top} />
          <stop offset="1" stopColor={dull ? shade(sky.bottom, -0.18) : sky.bottom} />
        </linearGradient>
      </defs>
      <rect width={WIDTH} height={1300} fill={`url(#${id})`} />
      {time === "night" ? (
        <g>
          {Array.from({ length: 46 }).map((_, i) => (
            <circle key={i} cx={rand(i) * WIDTH} cy={rand(i + 90) * 820} r={1.5 + rand(i + 7) * 2.5} fill="#FFFFFF" opacity={0.35 + 0.5 * Math.abs(Math.sin(frame / 14 + i))} />
          ))}
          {!dull ? (
            <g>
              <circle cx={850} cy={360} r={74} fill="#FEF9C3" />
              <circle cx={880} cy={338} r={64} fill={sky.top} />
            </g>
          ) : null}
        </g>
      ) : !dull ? (
        <g>
          <circle cx={850} cy={time === "evening" ? 860 : 370} r={130} fill={time === "evening" ? "#FB923C" : "#FEF08A"} opacity={0.35} />
          <circle cx={850} cy={time === "evening" ? 860 : 370} r={84} fill={time === "evening" ? "#FDBA74" : "#FDE047"} />
        </g>
      ) : null}
    </g>
  );
};

const Cloud: React.FC<{ x: number; y: number; s: number; fill: string }> = ({ x, y, s, fill }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill={fill}>
    <ellipse cx={0} cy={0} rx={110} ry={42} />
    <ellipse cx={-56} cy={-26} rx={58} ry={40} />
    <ellipse cx={30} cy={-40} rx={70} ry={50} />
    <ellipse cx={92} cy={-12} rx={52} ry={34} />
  </g>
);

export const Clouds: React.FC<{ frame: number; weather: Weather; time: TimeOfDay }> = ({ frame, weather, time }) => {
  const fill = weather === "rain" ? "#64748B" : weather === "cloudy" ? "#CBD5E1" : time === "night" ? "#334155" : "#FFFFFF";
  const count = weather === "clear" ? 3 : 6;
  return (
    <g opacity={weather === "clear" ? 0.9 : 0.96}>
      {Array.from({ length: count }).map((_, i) => {
        const span = WIDTH + 500;
        const x = ((rand(i + 3) * span + frame * (0.5 + rand(i) * 0.7)) % span) - 250;
        return <Cloud key={i} x={x} y={300 + rand(i + 11) * 330} s={0.8 + rand(i + 5) * 0.9} fill={fill} />;
      })}
    </g>
  );
};

export const Rain: React.FC<{ frame: number }> = ({ frame }) => (
  <g>
    <rect width={WIDTH} height={HEIGHT} fill="#0F172A" opacity={0.2} />
    <g stroke="#DBEAFE" strokeWidth={4} strokeLinecap="round" opacity={0.75}>
      {Array.from({ length: 110 }).map((_, i) => {
        const speed = 46 + rand(i) * 26;
        const y = ((rand(i + 40) * HEIGHT + frame * speed) % (HEIGHT + 200)) - 100;
        const x = ((rand(i + 200) * (WIDTH + 300) - frame * 9) % (WIDTH + 300) + WIDTH + 300) % (WIDTH + 300) - 100;
        return <line key={i} x1={x} y1={y} x2={x - 12} y2={y + 54} />;
      })}
    </g>
    <g stroke="#DBEAFE" strokeWidth={3} fill="none" opacity={0.6}>
      {Array.from({ length: 12 }).map((_, i) => {
        const q = ((frame + i * 5) % 18) / 18;
        return <ellipse key={i} cx={rand(i + 500) * WIDTH} cy={1290 + rand(i + 600) * 520} rx={8 + q * 28} ry={2 + q * 8} opacity={1 - q} />;
      })}
    </g>
  </g>
);

const Skyline: React.FC<{ seed: number; base: number; color: string; lit: boolean; tall?: number }> = ({ seed, base, color, lit, tall = 1 }) => {
  const blocks: React.ReactNode[] = [];
  let x = -30;
  let i = 0;
  while (x < WIDTH + 30) {
    const w = 96 + rand(seed + i) * 90;
    const h = (190 + rand(seed + i + 50) * 360) * tall;
    const glass = rand(seed + i + 9) > 0.5;
    blocks.push(
      <g key={i}>
        <rect x={x} y={base - h} width={w} height={h} fill={color} rx={glass ? 8 : 2} />
        {Array.from({ length: Math.floor(h / 46) }).map((_, r) =>
          Array.from({ length: Math.floor(w / 34) }).map((__, c) => {
            const on = rand(seed + i * 31 + r * 7 + c) > (lit ? 0.45 : 0.25);
            return on ? <rect key={`${r}-${c}`} x={x + 12 + c * 34} y={base - h + 16 + r * 46} width={18} height={26} rx={3} fill={lit ? "#FDE68A" : "#FFFFFF"} opacity={lit ? 0.85 : 0.38} /> : null;
          }),
        )}
      </g>,
    );
    x += w + 10;
    i += 1;
  }
  return <g>{blocks}</g>;
};

/** Pavement where the characters stand, the road in front of it, and optionally a far road with traffic. */
const Street: React.FC<{ frame: number; farRoad?: boolean; traffic?: "flow" | "jam" | "none"; night: boolean }> = ({ frame, farRoad = true, traffic = "flow", night }) => {
  const vehicles = [
    { kind: "car", color: "#EF4444", lane: 0 },
    { kind: "bus", color: "#16A34A", lane: 1 },
    { kind: "bike", color: "#0EA5E9", lane: 0 },
    { kind: "car", color: "#F59E0B", lane: 1 },
    { kind: "auto", color: "", lane: 0 },
    { kind: "car", color: "#6366F1", lane: 1 },
  ];
  const span = WIDTH + 700;
  return (
    <g>
      {farRoad ? (
        <g>
          <rect x={0} y={1130} width={WIDTH} height={130} fill="#475569" />
          {Array.from({ length: 9 }).map((_, i) => (
            <rect key={i} x={i * 130 + 20} y={1192} width={70} height={7} fill="#E2E8F0" opacity={0.7} />
          ))}
          {traffic !== "none"
            ? vehicles.map((v, i) => {
                const speed = traffic === "jam" ? 1.1 + (i % 3) * 0.35 : 5 + (i % 3) * 2.2;
                const dir = v.lane === 0 ? 1 : -1;
                const start = (i * span) / vehicles.length;
                const pos = (((start + frame * speed) % span) + span) % span;
                const x = dir === 1 ? pos - 350 : WIDTH + 350 - pos;
                const y = v.lane === 0 ? 1188 : 1246;
                const p = { x, y, frame, scale: 0.56, flip: dir === -1 };
                if (v.kind === "bus") return <Bus key={i} {...p} color={v.color} />;
                if (v.kind === "bike") return <Bike key={i} {...p} color={v.color} />;
                if (v.kind === "auto") return <AutoRickshaw key={i} {...p} scale={0.3} moving showMeter={false} />;
                return <Car key={i} {...p} color={v.color} />;
              })
            : null}
        </g>
      ) : null}
      <rect x={0} y={1258} width={WIDTH} height={200} fill={night ? "#64748B" : "#CBD5E1"} />
      {Array.from({ length: 10 }).map((_, i) => (
        <line key={i} x1={i * 120 + 30} y1={1258} x2={i * 120 - 30} y2={1458} stroke={night ? "#556277" : "#B4C0CF"} strokeWidth={3} />
      ))}
      <rect x={0} y={1452} width={WIDTH} height={16} fill={night ? "#94A3B8" : "#F1F5F9"} />
      <rect x={0} y={1468} width={WIDTH} height={HEIGHT - 1468} fill="#334155" />
      {Array.from({ length: 5 }).map((_, i) => (
        <rect key={i} x={i * 250 + 30} y={1688} width={130} height={14} rx={4} fill="#E2E8F0" opacity={0.45} />
      ))}
    </g>
  );
};

const SignText: React.FC<{ x: number; y: number; size: number; fill?: string; children: React.ReactNode }> = ({ x, y, size, fill = "#FFFFFF", children }) => (
  <text x={x} y={y} fontSize={size} fontWeight={800} fill={fill} textAnchor="middle" fontFamily={FONT_HEAD}>
    {children}
  </text>
);

const WallClock: React.FC<{ x: number; y: number; frame: number; hour: number }> = ({ x, y, frame, hour }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={62} fill="#FFFFFF" stroke="#334155" strokeWidth={9} />
    {Array.from({ length: 12 }).map((_, i) => (
      <line key={i} x1={0} y1={-50} x2={0} y2={-42} stroke="#334155" strokeWidth={4} transform={`rotate(${i * 30})`} />
    ))}
    <line x1={0} y1={0} x2={0} y2={-30} stroke="#0F172A" strokeWidth={7} strokeLinecap="round" transform={`rotate(${hour * 30})`} />
    <line x1={0} y1={0} x2={0} y2={-44} stroke="#0F172A" strokeWidth={5} strokeLinecap="round" transform={`rotate(${frame * 0.5})`} />
    <line x1={0} y1={0} x2={0} y2={-48} stroke={C.red} strokeWidth={2.5} transform={`rotate(${frame * 6})`} />
  </g>
);

/* ---------- The nine places ---------- */

type Ctx = { frame: number; time: TimeOfDay; weather: Weather; good: boolean; fare: number; id: string };

function outdoor(ctx: Ctx, body: React.ReactNode, opts: { skyline?: boolean; farRoad?: boolean; traffic?: "flow" | "jam" | "none"; tall?: number } = {}) {
  const sky = SKY[ctx.time];
  return (
    <g>
      <Sky id={ctx.id} time={ctx.time} frame={ctx.frame} weather={ctx.weather} />
      <Clouds frame={ctx.frame} weather={ctx.weather} time={ctx.time} />
      {opts.skyline === false ? null : (
        <g>
          <Skyline seed={3} base={1140} color={sky.far} lit={sky.lit} tall={(opts.tall ?? 1) * 1.15} />
          <Skyline seed={41} base={1140} color={sky.near} lit={sky.lit} tall={(opts.tall ?? 1) * 0.7} />
        </g>
      )}
      <Street frame={ctx.frame} farRoad={opts.farRoad} traffic={opts.traffic} night={ctx.time === "night"} />
      {body}
    </g>
  );
}

const SCENE_DRAW: Record<SceneKey, (ctx: Ctx) => React.ReactNode> = {
  rainy_it_park_gate: (ctx) =>
    outdoor(
      ctx,
      <g>
        {/* The tech park tower behind the gate */}
        <rect x={250} y={380} width={580} height={770} rx={18} fill={ctx.time === "night" ? "#1E3A5F" : "#60A5FA"} />
        {Array.from({ length: 11 }).map((_, r) =>
          Array.from({ length: 7 }).map((__, c) => (
            <rect key={`${r}-${c}`} x={276 + c * 78} y={410 + r * 66} width={60} height={46} rx={5} fill={rand(r * 9 + c) > 0.6 && SKY[ctx.time].lit ? "#FDE68A" : "#DBEAFE"} opacity={0.75} />
          )),
        )}
        <rect x={420} y={300} width={240} height={86} rx={12} fill="#0F172A" />
        <SignText x={540} y={358} size={46}>
          IT PARK
        </SignText>
        <OfficeGate x={540} y={1262} frame={ctx.frame} slotsFull={!ctx.good} barrier={ctx.good ? 1 : 0} scale={0.98} />
      </g>,
      { farRoad: false },
    ),

  crowded_metro_platform: (ctx) => {
    const sky = SKY[ctx.time];
    const arrive = interpolate(ctx.frame, [0, 40], [900, 0], { extrapolateRight: "clamp", easing: (t) => 1 - Math.pow(1 - t, 3) });
    return (
      <g>
        <Sky id={ctx.id} time={ctx.time} frame={ctx.frame} weather={ctx.weather} />
        <Clouds frame={ctx.frame} weather={ctx.weather} time={ctx.time} />
        <Skyline seed={17} base={1000} color={sky.far} lit={sky.lit} tall={0.8} />
        {/* Canopy */}
        <path d="M -20 470 L 1100 400 L 1100 452 L -20 522 Z" fill="#E2E8F0" stroke="#94A3B8" strokeWidth={5} />
        {[150, 540, 930].map((px) => (
          <rect key={px} x={px - 16} y={470} width={32} height={800} fill="#94A3B8" />
        ))}
        <g transform="translate(540 590)">
          <rect x={-250} y={-60} width={500} height={120} rx={16} fill={C.royal} stroke="#FFFFFF" strokeWidth={6} />
          <SignText x={0} y={-8} size={44}>
            METRO · PLATFORM 1
          </SignText>
          <SignText x={0} y={40} size={32} fill="#BFDBFE">
            Next train: 2 min
          </SignText>
        </g>
        <rect x={0} y={1226} width={WIDTH} height={40} fill="#475569" />
        <MetroTrain x={540 + arrive} y={1236} frame={ctx.frame} coaches={3} doorsOpen={ctx.frame > 50 ? 1 : 0} />
        {/* Commuters waiting, as silhouettes */}
        {[60, 150, 930, 1010, 470, 620].map((cx, i) => (
          <g key={cx} transform={`translate(${cx} ${1268 + (i % 2) * 6}) scale(${0.8 + (i % 3) * 0.06})`} fill={["#475569", "#64748B", "#334155"][i % 3]} opacity={0.82}>
            <circle cx={0} cy={-214 + Math.sin(ctx.frame / 12 + i) * 2} r={30} />
            <rect x={-34} y={-184} width={68} height={184} rx={26} />
          </g>
        ))}
        {/* Platform */}
        <rect x={0} y={1266} width={WIDTH} height={HEIGHT - 1266} fill="#D6DCE5" />
        <rect x={0} y={1280} width={WIDTH} height={26} fill="#FACC15" />
        {Array.from({ length: 6 }).map((_, i) => (
          <line key={i} x1={0} y1={1380 + i * 100} x2={WIDTH} y2={1380 + i * 100} stroke="#BFC7D3" strokeWidth={3} />
        ))}
      </g>
    );
  },

  midnight_pg_room: (ctx) => {
    const glow = 0.55 + 0.1 * Math.sin(ctx.frame / 6);
    const night = ctx.time === "night" || ctx.time === "evening";
    return (
      <g>
        <rect width={WIDTH} height={1300} fill={night ? "#27324D" : "#DCE7F5"} />
        {/* Window */}
        <g transform="translate(700 330)">
          <rect x={0} y={0} width={300} height={330} rx={12} fill={night ? "#0B1026" : "#7DD3FC"} stroke="#94A3B8" strokeWidth={12} />
          {night ? <circle cx={210} cy={90} r={44} fill="#FEF9C3" /> : <circle cx={210} cy={90} r={50} fill="#FDE047" />}
          {night ? [40, 90, 150, 250].map((sx, i) => <circle key={sx} cx={sx} cy={60 + i * 50} r={4} fill="#FFFFFF" />) : null}
          <line x1={150} y1={0} x2={150} y2={330} stroke="#94A3B8" strokeWidth={10} />
          <line x1={0} y1={165} x2={300} y2={165} stroke="#94A3B8" strokeWidth={10} />
        </g>
        <WallClock x={540} y={380} frame={ctx.frame} hour={night ? 0.2 : 7} />
        {/* Bunk bed */}
        <g transform="translate(60 0)">
          <rect x={0} y={620} width={24} height={650} fill="#7C4A21" />
          <rect x={430} y={620} width={24} height={650} fill="#7C4A21" />
          {[760, 1080].map((by) => (
            <g key={by}>
              <rect x={0} y={by} width={454} height={34} fill="#92400E" />
              <rect x={20} y={by - 54} width={414} height={56} rx={18} fill={by === 760 ? "#93C5FD" : "#FCA5A5"} />
              <rect x={30} y={by - 82} width={110} height={44} rx={18} fill="#FFFFFF" />
            </g>
          ))}
          {[840, 920, 1000].map((ly) => (
            <rect key={ly} x={430} y={ly} width={70} height={12} fill="#7C4A21" />
          ))}
        </g>
        {/* Desk with a glowing laptop */}
        <g transform="translate(790 0)">
          <rect x={-190} y={1010} width={420} height={26} rx={6} fill="#92400E" />
          <rect x={-170} y={1036} width={22} height={236} fill="#7C4A21" />
          <rect x={190} y={1036} width={22} height={236} fill="#7C4A21" />
          <ellipse cx={0} cy={930} rx={250} ry={170} fill="#60A5FA" opacity={night ? glow * 0.28 : 0} />
          <rect x={-100} y={880} width={200} height={130} rx={10} fill="#0F172A" />
          <rect x={-88} y={892} width={176} height={106} rx={4} fill="#BFDBFE" opacity={0.6 + glow * 0.4} />
          <rect x={-70} y={910} width={90} height={10} rx={4} fill={C.royal} />
          <rect x={-70} y={930} width={130} height={8} rx={4} fill="#64748B" />
          <rect x={-70} y={948} width={110} height={8} rx={4} fill="#64748B" />
          <rect x={126} y={962} width={50} height={48} rx={8} fill="#F97316" />
          <rect x={-180} y={978} width={60} height={32} rx={4} fill="#FDE68A" />
        </g>
        {/* Clothes line and a poster */}
        <path d="M 60 560 Q 300 610 560 560" stroke="#94A3B8" strokeWidth={4} fill="none" />
        {[150, 250, 360, 450].map((hx, i) => (
          <rect key={hx} x={hx} y={580 + (i % 2) * 8} width={64} height={78} rx={8} fill={["#F87171", "#34D399", "#FBBF24", "#A78BFA"][i]} />
        ))}
        <g transform="translate(90 330)">
          <rect width={220} height={170} rx={10} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={5} />
          <SignText x={110} y={72} size={34} fill={C.royal}>
            INTERVIEW
          </SignText>
          <SignText x={110} y={122} size={34} fill={C.red}>
            TOMORROW!
          </SignText>
        </g>
        {/* Floor */}
        <rect x={0} y={1270} width={WIDTH} height={HEIGHT - 1270} fill={night ? "#3B2A1D" : "#B08968"} />
        {Array.from({ length: 6 }).map((_, i) => (
          <line key={i} x1={0} y1={1340 + i * 100} x2={WIDTH} y2={1340 + i * 100} stroke="#000000" strokeOpacity={0.12} strokeWidth={4} />
        ))}
        <rect x={0} y={1258} width={WIDTH} height={18} fill={night ? "#1F2937" : "#F8FAFC"} />
        {night ? <rect width={WIDTH} height={HEIGHT} fill="#0B1026" opacity={0.16} /> : null}
      </g>
    );
  },

  railway_station_arrival: (ctx) =>
    outdoor(
      ctx,
      <g>
        <rect x={90} y={560} width={900} height={700} fill="#FDE68A" stroke="#B45309" strokeWidth={6} />
        <path d="M 60 560 L 540 420 L 1020 560 Z" fill="#B91C1C" stroke="#7F1D1D" strokeWidth={6} />
        <WallClock x={540} y={516} frame={ctx.frame} hour={6} />
        <rect x={190} y={610} width={700} height={110} rx={12} fill="#1E3A8A" stroke="#FFFFFF" strokeWidth={6} />
        <SignText x={540} y={688} size={62}>
          RAILWAY STATION
        </SignText>
        {[220, 540, 860].map((ax) => (
          <path key={ax} d={`M ${ax - 110} 1260 L ${ax - 110} 900 Q ${ax} 770 ${ax + 110} 900 L ${ax + 110} 1260 Z`} fill="#78350F" opacity={0.85} />
        ))}
        {[220, 860].map((ax) => (
          <rect key={`w${ax}`} x={ax - 70} y={950} width={140} height={150} rx={10} fill="#FEF3C7" opacity={0.3} />
        ))}
        <g transform="translate(540 1010)">
          <rect x={-90} y={-46} width={180} height={92} rx={12} fill={C.emerald} />
          <SignText x={0} y={14} size={44}>
            EXIT
          </SignText>
        </g>
        {/* Luggage on the pavement */}
        <g transform="translate(930 1330)">
          <rect x={-56} y={-130} width={112} height={130} rx={14} fill="#7C3AED" stroke="#4C1D95" strokeWidth={5} />
          <rect x={-22} y={-160} width={44} height={34} rx={8} fill="none" stroke="#4C1D95" strokeWidth={7} />
          <rect x={-56} y={-84} width={112} height={12} fill="#4C1D95" />
        </g>
        <g transform="translate(118 1330)">
          <rect x={-46} y={-84} width={92} height={84} rx={18} fill="#F97316" stroke="#9A3412" strokeWidth={5} />
          <path d="M -24 -84 Q 0 -124 24 -84" stroke="#9A3412" strokeWidth={7} fill="none" />
        </g>
      </g>,
      { skyline: false, farRoad: false },
    ),

  street_print_shop: (ctx) =>
    outdoor(
      ctx,
      <g>
        {[-10, 880].map((sx, i) => (
          <g key={sx} transform={`translate(${sx} 0)`}>
            <rect x={0} y={640} width={210} height={620} fill={i ? "#FECACA" : "#BBF7D0"} stroke="#94A3B8" strokeWidth={4} />
            <rect x={20} y={850} width={170} height={410} fill="#94A3B8" />
            {Array.from({ length: 9 }).map((_, r) => (
              <line key={r} x1={20} y1={870 + r * 44} x2={190} y2={870 + r * 44} stroke="#64748B" strokeWidth={4} />
            ))}
            <rect x={14} y={700} width={182} height={90} rx={8} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={4} />
            <SignText x={105} y={760} size={36} fill={C.body}>
              {i ? "TEA" : "STORE"}
            </SignText>
          </g>
        ))}
        <PrintShop x={540} y={1262} frame={ctx.frame} scale={0.98} />
      </g>,
      { farRoad: false, tall: 1.1 },
    ),

  budget_tiffin_center: (ctx) =>
    outdoor(
      ctx,
      <g>
        <TiffinStall x={540} y={1272} frame={ctx.frame} scale={1.04} />
      </g>,
      { farRoad: false },
    ),

  hr_interview_cabin: (ctx) => (
    <g>
      <rect width={WIDTH} height={1300} fill="#EEF2F7" />
      <rect x={0} y={1010} width={WIDTH} height={260} fill="#DDE4EE" />
      {/* Window with blinds */}
      <g transform="translate(90 300)">
        <rect width={380} height={420} rx={10} fill={ctx.time === "night" ? "#1E293B" : "#BAE6FD"} stroke="#94A3B8" strokeWidth={12} />
        {Array.from({ length: 9 }).map((_, i) => (
          <rect key={i} x={6} y={14 + i * 44} width={368} height={20} fill="#F8FAFC" opacity={0.85} />
        ))}
      </g>
      <WallClock x={820} y={380} frame={ctx.frame} hour={10} />
      {[610, 930].map((fx, i) => (
        <g key={fx} transform={`translate(${fx} 520)`}>
          <rect x={-70} y={0} width={140} height={110} rx={6} fill="#FFFFFF" stroke="#B45309" strokeWidth={8} />
          <circle cx={0} cy={44} r={22} fill={i ? C.emerald : C.royal} opacity={0.8} />
          <rect x={-40} y={78} width={80} height={10} rx={4} fill="#CBD5E1" />
        </g>
      ))}
      {/* Desk, seen from the front, between the two speakers */}
      <g transform="translate(540 1262)">
        <rect x={-250} y={-250} width={500} height={34} rx={8} fill="#92400E" />
        <rect x={-232} y={-216} width={464} height={216} fill="#B45309" stroke="#7C2D12" strokeWidth={5} />
        <rect x={-200} y={-180} width={400} height={150} rx={8} fill="#A16207" opacity={0.4} />
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={-190 + i * 3} y={-262 - i * 9} width={150} height={10} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1.5} />
        ))}
        <rect x={60} y={-330} width={150} height={80} rx={8} fill="#0F172A" />
        <rect x={120} y={-252} width={30} height={8} fill="#475569" />
        <g transform="translate(-30 -250)">
          <rect x={-70} y={-36} width={140} height={36} rx={6} fill="#0F172A" />
          <SignText x={0} y={-9} size={24}>
            HR · INTERVIEW
          </SignText>
        </g>
      </g>
      {/* Plant */}
      <g transform="translate(1000 1262)">
        <path d="M -40 0 L 40 0 L 30 -90 L -30 -90 Z" fill="#B45309" />
        {[-34, 0, 34].map((lx) => (
          <ellipse key={lx} cx={lx} cy={-170} rx={30} ry={90} fill="#16A34A" transform={`rotate(${lx / 2} ${lx} -90)`} />
        ))}
      </g>
      <rect x={0} y={1258} width={WIDTH} height={16} fill="#FFFFFF" />
      <rect x={0} y={1272} width={WIDTH} height={HEIGHT - 1272} fill="#94A3B8" />
      {Array.from({ length: 9 }).map((_, i) => (
        <line key={i} x1={i * 135} y1={1272} x2={i * 135 - 120} y2={HEIGHT} stroke="#7C8BA1" strokeWidth={3} />
      ))}
    </g>
  ),

  traffic_signal: (ctx) => {
    const count = Math.max(0, 28 - Math.floor(ctx.frame / 15));
    return outdoor(
      ctx,
      <g>
        {/* Zebra crossing on the near road */}
        {Array.from({ length: 8 }).map((_, i) => (
          <rect key={i} x={40 + i * 130} y={1500} width={78} height={150} fill="#F8FAFC" opacity={0.5} />
        ))}
        {/* Signal */}
        <g transform="translate(960 1262)">
          <rect x={-12} y={-760} width={24} height={760} fill="#334155" />
          <rect x={-66} y={-1010} width={132} height={270} rx={26} fill="#111827" stroke="#475569" strokeWidth={5} />
          <circle cx={0} cy={-950} r={32} fill={C.red} />
          <circle cx={0} cy={-950} r={46} fill={C.red} opacity={0.25 + 0.15 * Math.sin(ctx.frame / 4)} />
          <circle cx={0} cy={-874} r={32} fill="#3F3F1A" />
          <circle cx={0} cy={-798} r={32} fill="#12301F" />
          <rect x={-66} y={-726} width={132} height={86} rx={14} fill="#111827" stroke="#475569" strokeWidth={5} />
          <SignText x={0} y={-664} size={58} fill="#F87171">
            {String(count).padStart(2, "0")}
          </SignText>
        </g>
      </g>,
      { traffic: "jam" },
    );
  },

  hitech_city_traffic: (ctx) => {
    const sky = SKY[ctx.time];
    return outdoor(
      ctx,
      <g>
        {/* Glass towers */}
        {[
          { x: 40, w: 250, h: 760, c: "#38BDF8" },
          { x: 330, w: 210, h: 600, c: "#60A5FA" },
          { x: 780, w: 260, h: 700, c: "#22D3EE" },
        ].map((b, i) => (
          <g key={i}>
            <rect x={b.x} y={1140 - b.h} width={b.w} height={b.h} rx={16} fill={ctx.time === "night" ? "#1E3A5F" : b.c} />
            <path d={`M ${b.x} ${1140 - b.h + 16} L ${b.x + b.w * 0.45} ${1140 - b.h + 16} L ${b.x} ${1140 - b.h * 0.3} Z`} fill="#FFFFFF" opacity={0.16} />
            {Array.from({ length: Math.floor(b.h / 60) }).map((_, r) => (
              <line key={r} x1={b.x} y1={1140 - b.h + 40 + r * 60} x2={b.x + b.w} y2={1140 - b.h + 40 + r * 60} stroke={sky.lit ? "#FDE68A" : "#FFFFFF"} strokeOpacity={sky.lit ? 0.5 : 0.35} strokeWidth={5} />
            ))}
          </g>
        ))}
        {/* Flyover with slow traffic */}
        {[150, 540, 930].map((px) => (
          <rect key={px} x={px - 26} y={960} width={52} height={180} fill="#94A3B8" />
        ))}
        {[0, 1, 2, 3].map((i) => {
          const span = WIDTH + 500;
          const x = ((i * span) / 4 + ctx.frame * 1.6) % span - 250;
          return i % 2 ? <Bus key={i} x={x} y={934} frame={ctx.frame} scale={0.44} color="#F97316" /> : <Car key={i} x={x} y={934} frame={ctx.frame} scale={0.5} color={["#E11D48", "#2563EB"][i / 2]} />;
        })}
        <rect x={-10} y={930} width={WIDTH + 20} height={44} rx={8} fill="#CBD5E1" stroke="#94A3B8" strokeWidth={4} />
        <rect x={-10} y={900} width={WIDTH + 20} height={14} fill="#E2E8F0" />
      </g>,
      { traffic: "jam", skyline: true, tall: 0.8 },
    );
  },
};

export type DynamicSceneProps = {
  scene: SceneKey;
  weather: Weather;
  timeOfDay: TimeOfDay;
  frame: number;
  /** False while the story is going wrong (gate shut, board says full), true once it is solved. */
  good?: boolean;
  /** Draw the big auto-rickshaw at this x, with this fare on its meter. */
  autoX?: number | null;
  fare?: number;
  /** Characters, drawn in front of the place and behind the weather. */
  children?: React.ReactNode;
};

const INDOOR: SceneKey[] = ["midnight_pg_room", "hr_interview_cabin"];

export const DynamicScene: React.FC<DynamicSceneProps> = ({ scene, weather, timeOfDay, frame, good = false, autoX = null, fare = 180, children }) => {
  const id = `sky-${scene}-${timeOfDay}-${weather}`;
  const draw = SCENE_DRAW[scene] ?? SCENE_DRAW.traffic_signal;
  const indoor = INDOOR.includes(scene);
  const tint = indoor ? null : timeOfDay === "night" ? { c: "#0B1026", o: 0.3 } : timeOfDay === "evening" ? { c: "#7C2D12", o: 0.1 } : null;
  return (
    <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={{ position: "absolute", inset: 0 }}>
      {draw({ frame, time: timeOfDay, weather, good, fare, id })}
      {autoX !== null ? <AutoRickshaw x={autoX} y={GROUND_Y - 24} frame={frame} fare={fare} scale={0.92} flip={autoX > WIDTH / 2} /> : null}
      {children}
      {tint ? <rect width={WIDTH} height={HEIGHT} fill={tint.c} opacity={tint.o} style={{ mixBlendMode: "multiply" }} /> : null}
      {weather === "rain" && !indoor ? <Rain frame={frame} /> : null}
    </svg>
  );
};

/* ---------- Floating Valky screen ---------- */

/** The app's screen for the demo act: full phone while it is being shown, then a small badge that stays. */
export const FloatingValkyUI: React.FC<{ overlay: Overlay; frame: number; mode: "phone" | "badge" }> = ({ overlay, frame, mode }) => {
  if (mode === "badge") {
    return (
      <div style={{ position: "absolute", top: 236, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <MiniBadge text={overlay.badge ?? overlay.title} frame={frame} />
      </div>
    );
  }
  const p = spring({ frame, fps: FPS, config: { damping: 15, stiffness: 110, mass: 0.9 } });
  return (
    <AbsoluteFill style={{ alignItems: "center" }}>
      <AbsoluteFill style={{ background: "rgba(15,23,42,0.38)", opacity: Math.min(1, p) }} />
      <div style={{ position: "absolute", top: 236, transform: `translateY(${(1 - p) * 1500 + Math.sin(frame / 11) * 8}px) rotate(${(1 - p) * 10 + Math.sin(frame / 17) * 0.8}deg)` }}>
        <PhoneOverlay overlay={overlay} frame={frame} width={720} />
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Without Valky / With Valky ---------- */

export const SplitScreen: React.FC<{ without: string[]; withValky: string[]; traits: Traits; frame: number }> = ({ without, withValky, traits, frame }) => {
  const p = spring({ frame, fps: FPS, config: { damping: 18, stiffness: 130 } });
  const vs = spring({ frame: frame - 10, fps: FPS, config: { damping: 9, stiffness: 170 } });
  const half = (side: "bad" | "good") => {
    const bad = side === "bad";
    const rows = (bad ? without : withValky).slice(0, 3);
    return (
      <div style={{ position: "absolute", top: 0, bottom: 0, width: WIDTH / 2, left: bad ? 0 : WIDTH / 2, background: bad ? C.redSoft : C.emeraldSoft, transform: `translateX(${(bad ? -1 : 1) * (1 - p) * 560}px)`, overflow: "hidden" }}>
        <div style={{ position: "absolute", top: 250, left: 24, right: 24, textAlign: "center" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 12, background: bad ? C.red : C.emerald, color: "#FFFFFF", fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 44, padding: "16px 28px", borderRadius: 28 }}>
            {bad ? null : <ValkyLogo size={50} />}
            {bad ? "Without Valky" : "With Valky"}
          </div>
        </div>
        <div style={{ position: "absolute", top: 420, left: 30, right: 30, display: "flex", flexDirection: "column", gap: 18 }}>
          {rows.map((row, i) => {
            const q = spring({ frame: frame - 14 - i * 6, fps: FPS, config: { damping: 14 } });
            return (
              <div key={i} style={{ background: "#FFFFFF", border: `4px solid ${bad ? "#FCA5A5" : "#6EE7B7"}`, borderRadius: 28, padding: "20px 22px", fontFamily: FONT_HEAD, fontWeight: 800, fontSize: row.length > 16 ? 38 : 52, lineHeight: 1.15, color: bad ? C.red : C.emerald, textAlign: "center", transform: `scale(${q})` }}>
                {row}
              </div>
            );
          })}
        </div>
        <svg width={WIDTH / 2} height={HEIGHT} style={{ position: "absolute", inset: 0 }}>
          <ProceduralCharacter traits={traits} x={270} y={1600} frame={frame} scale={1.3} facing={bad ? 1 : -1} emotion={bad ? "panicked" : "excited"} gesture={bad ? "panic" : "cheer"} seed={bad ? 1 : 6} />
        </svg>
      </div>
    );
  };
  return (
    <AbsoluteFill>
      {half("bad")}
      {half("good")}
      <div style={{ position: "absolute", left: WIDTH / 2 - 8, top: 0, bottom: 0, width: 16, background: "#FFFFFF", opacity: p }} />
      <div style={{ position: "absolute", left: WIDTH / 2 - 80, top: 800, width: 160, height: 160, borderRadius: 80, background: C.ink, color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 68, border: "8px solid #FFFFFF", transform: `scale(${vs}) rotate(${-8 + Math.sin(frame / 6) * 3}deg)` }}>VS</div>
    </AbsoluteFill>
  );
};
