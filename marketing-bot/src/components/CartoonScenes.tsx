import React from "react";
import { C, FONT_HEAD, shade } from "../theme";
import { Karthik, Raju } from "./AnimatedCast";
import type { Viseme } from "./ProceduralCharacter";

/**
 * Set pieces drawn as SVG groups: the auto-rickshaw with its fare meter, the Metro train,
 * the office gate with its board, the print shop and the tiffin stall. Each has its origin at
 * the middle of its base, so `x, y` is where it stands on the ground.
 *
 * Nothing here carries a real brand: boards say what the place is, never whose it is.
 */

type Placed = { x: number; y: number; scale?: number; flip?: boolean };
const place = ({ x, y, scale = 1, flip }: Placed) => `translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`;

const Label: React.FC<{ x: number; y: number; size: number; fill: string; children: React.ReactNode; weight?: number; anchor?: "start" | "middle" | "end" }> = ({ x, y, size, fill, children, weight = 800, anchor = "middle" }) => (
  <text x={x} y={y} fontSize={size} fontWeight={weight} fill={fill} textAnchor={anchor} fontFamily={FONT_HEAD}>
    {children}
  </text>
);

const Wheel: React.FC<{ cx: number; cy: number; r: number; spin: number }> = ({ cx, cy, r, spin }) => (
  <g transform={`translate(${cx} ${cy})`}>
    <circle r={r} fill="#111827" />
    <circle r={r * 0.5} fill="#9CA3AF" />
    <g transform={`rotate(${spin})`} stroke="#4B5563" strokeWidth={r * 0.12}>
      <line x1={-r * 0.5} y1={0} x2={r * 0.5} y2={0} />
      <line x1={0} y1={-r * 0.5} x2={0} y2={r * 0.5} />
    </g>
  </g>
);

/* ---------- Auto-rickshaw with a fare meter ---------- */

export const AutoRickshaw: React.FC<Placed & { frame: number; fare?: number; moving?: boolean; showMeter?: boolean }> = ({ frame, fare = 180, moving = false, showMeter = true, ...p }) => {
  const spin = moving ? frame * 14 : 0;
  const jiggle = moving ? Math.sin(frame / 1.7) * 2 : Math.sin(frame / 2.2) * 0.8;
  const blink = Math.floor(frame / 9) % 2 === 0;
  // Lettering must still read left to right when the vehicle is mirrored.
  const upright = p.flip ? "scale(-1 1)" : "";
  return (
    <g transform={place(p)}>
      <ellipse cx={0} cy={2} rx={230} ry={16} fill="#000000" opacity={0.18} />
      <g transform={`translate(0 ${jiggle})`}>
        {/* Canopy */}
        <path d="M -196 -196 Q -196 -306 -96 -312 L 60 -312 Q 128 -308 168 -196 Z" fill="#FACC15" stroke="#A16207" strokeWidth={5} strokeLinejoin="round" />
        {/* Body */}
        <path d="M -210 -196 L 176 -196 Q 214 -150 214 -92 L 214 -62 L -210 -62 Z" fill="#15803D" stroke="#14532D" strokeWidth={5} strokeLinejoin="round" />
        <rect x={-210} y={-124} width={424} height={16} fill="#FACC15" />
        {/* Open sides and windshield */}
        <path d="M -150 -196 L -150 -292 L 30 -292 L 30 -196 Z" fill="#1F2937" opacity={0.55} />
        <path d="M 44 -292 Q 108 -288 146 -196 L 44 -196 Z" fill="#BAE6FD" stroke="#0F172A" strokeWidth={4} />
        <line x1={-62} y1={-292} x2={-62} y2={-196} stroke="#A16207" strokeWidth={7} />
        {/* Seat */}
        <rect x={-142} y={-214} width={72} height={26} rx={8} fill="#7C2D12" />
        {/* Headlight and number plate */}
        <circle cx={204} cy={-140} r={14} fill="#FEF9C3" stroke="#A16207" strokeWidth={3} />
        <rect x={-196} y={-98} width={84} height={26} rx={4} fill="#FEF08A" stroke="#111827" strokeWidth={2.5} />
        <g transform={`translate(-154 -78) ${upright}`}>
          <Label x={0} y={0} size={17} fill="#111827">
            AUTO 1234
          </Label>
        </g>
        <Wheel cx={-124} cy={-40} r={42} spin={spin} />
        <Wheel cx={150} cy={-40} r={42} spin={spin} />
        <path d="M -176 -62 Q -124 -116 -72 -62 Z" fill="#14532D" />
        <path d="M 98 -62 Q 150 -116 202 -62 Z" fill="#14532D" />

        {showMeter ? (
          <g transform={`translate(-40 -372) ${upright}`}>
            <line x1={0} y1={56} x2={0} y2={84} stroke="#111827" strokeWidth={8} />
            <rect x={-104} y={-44} width={208} height={100} rx={16} fill="#111827" stroke="#FACC15" strokeWidth={5} />
            <Label x={0} y={-14} size={22} fill="#9CA3AF" weight={700}>
              METER
            </Label>
            <Label x={0} y={38} size={52} fill={blink ? "#F87171" : "#EF4444"}>
              {`₹${fare}`}
            </Label>
          </g>
        ) : null}
      </g>
    </g>
  );
};

/* ---------- Metro train ---------- */

export const MetroTrain: React.FC<Placed & { frame: number; coaches?: number; doorsOpen?: number }> = ({ frame, coaches = 2, doorsOpen = 0, ...p }) => {
  const W = 620;
  return (
    <g transform={place(p)}>
      {Array.from({ length: coaches }).map((_, i) => {
        const x0 = -((coaches * W) / 2) + i * W;
        return (
          <g key={i} transform={`translate(${x0} 0)`}>
            <rect x={6} y={-300} width={W - 12} height={280} rx={34} fill="#F8FAFC" stroke="#94A3B8" strokeWidth={5} />
            <rect x={6} y={-112} width={W - 12} height={26} fill={C.transit} />
            <rect x={6} y={-84} width={W - 12} height={10} fill={C.royal} />
            {[60, 250, 440].map((wx) => (
              <rect key={wx} x={wx} y={-256} width={120} height={104} rx={14} fill="#0F172A" opacity={0.82} />
            ))}
            {[60, 250, 440].map((wx) => (
              <rect key={`g${wx}`} x={wx + 8} y={-248} width={38} height={88} rx={8} fill="#7DD3FC" opacity={0.25} />
            ))}
            {[196, 386].map((dx) => (
              <g key={dx}>
                <rect x={dx} y={-268} width={44} height={226} rx={6} fill="#CBD5E1" stroke="#64748B" strokeWidth={3} />
                <rect x={dx + 3 - doorsOpen * 10} y={-262} width={19} height={214} rx={4} fill="#E2E8F0" />
                <rect x={dx + 22 + doorsOpen * 10} y={-262} width={19} height={214} rx={4} fill="#E2E8F0" />
              </g>
            ))}
            <rect x={30} y={-22} width={W - 60} height={18} rx={6} fill="#334155" />
          </g>
        );
      })}
      <rect x={-(coaches * W) / 2 + 8} y={-318} width={coaches * W - 16} height={20} rx={10} fill="#CBD5E1" />
      <circle cx={(coaches * W) / 2 - 28} cy={-66} r={9} fill={Math.floor(frame / 12) % 2 ? "#FDE047" : "#FACC15"} />
    </g>
  );
};

/* ---------- Office gate ---------- */

export const OfficeGate: React.FC<Placed & { frame: number; slotsFull?: boolean; barrier?: number }> = ({ frame, slotsFull = true, barrier = 0, ...p }) => {
  const sign = slotsFull ? { bg: C.red, top: "SLOTS", bottom: "FULL", note: "Gate closed" } : { bg: C.emerald, top: "WALK-IN", bottom: "OPEN", note: "Tokens at the gate" };
  const sway = slotsFull ? Math.sin(frame / 7) * 1.5 : 0;
  return (
    <g transform={place(p)}>
      {/* Compound wall and pillars */}
      <rect x={-520} y={-150} width={1040} height={150} fill="#E2E8F0" stroke="#94A3B8" strokeWidth={4} />
      {[-470, -360, 360, 470].map((wx) => (
        <rect key={wx} x={wx - 30} y={-126} width={60} height={86} rx={6} fill="#CBD5E1" />
      ))}
      <rect x={-250} y={-330} width={64} height={330} rx={8} fill="#475569" />
      <rect x={186} y={-330} width={64} height={330} rx={8} fill="#475569" />
      <rect x={-270} y={-352} width={104} height={26} rx={6} fill="#334155" />
      <rect x={166} y={-352} width={104} height={26} rx={6} fill="#334155" />
      {/* Sliding gate */}
      <g opacity={slotsFull ? 1 : 0.9} transform={`translate(${slotsFull ? 0 : -250} 0)`}>
        <rect x={-186} y={-250} width={372} height={250} fill="none" stroke="#1F2937" strokeWidth={9} />
        {Array.from({ length: 9 }).map((_, i) => (
          <line key={i} x1={-148 + i * 37} y1={-250} x2={-148 + i * 37} y2={0} stroke="#1F2937" strokeWidth={7} />
        ))}
        <line x1={-186} y1={-125} x2={186} y2={-125} stroke="#1F2937" strokeWidth={7} />
      </g>
      {/* Security cabin */}
      <g transform="translate(366 0)">
        <rect x={-88} y={-290} width={176} height={290} rx={10} fill="#F1F5F9" stroke="#64748B" strokeWidth={5} />
        <path d="M -104 -290 L 104 -290 L 88 -326 L -88 -326 Z" fill={C.royal} />
        <rect x={-62} y={-242} width={124} height={96} rx={8} fill="#BAE6FD" stroke="#64748B" strokeWidth={4} />
        <Label x={0} y={-104} size={24} fill={C.body}>
          SECURITY
        </Label>
      </g>
      {/* Boom barrier */}
      <g transform={`translate(-212 -96) rotate(${-barrier * 70})`}>
        <rect x={0} y={-9} width={400} height={18} rx={9} fill="#FFFFFF" stroke="#94A3B8" strokeWidth={2} />
        {[20, 110, 200, 290].map((bx) => (
          <rect key={bx} x={bx} y={-9} width={45} height={18} fill={C.red} />
        ))}
      </g>
      {/* The board hangs over the gate, between the pillars, where no one stands in front of it. */}
      <g transform={`translate(0 -470) rotate(${sway})`}>
        <rect x={-150} y={150} width={14} height={60} fill="#475569" />
        <rect x={136} y={150} width={14} height={60} fill="#475569" />
        <rect x={-126} y={-80} width={252} height={236} rx={22} fill={sign.bg} stroke="#FFFFFF" strokeWidth={8} />
        <Label x={0} y={0} size={58} fill="#FFFFFF">
          {sign.top}
        </Label>
        <Label x={0} y={66} size={64} fill="#FFFFFF">
          {sign.bottom}
        </Label>
        <Label x={0} y={120} size={24} fill="#FFFFFF" weight={700}>
          {sign.note}
        </Label>
      </g>
    </g>
  );
};

/* ---------- Print shop ---------- */

export const PrintShop: React.FC<Placed & { frame: number; rate?: number }> = ({ frame, rate = 2, ...p }) => {
  const sheet = (frame % 40) / 40;
  return (
    <g transform={place(p)}>
      <rect x={-330} y={-560} width={660} height={560} fill="#FEF3C7" stroke="#D6B36A" strokeWidth={5} />
      <rect x={-300} y={-420} width={600} height={420} fill="#3F2A14" opacity={0.9} />
      {/* Name board: what the shop does, not a brand */}
      <rect x={-330} y={-640} width={660} height={104} rx={10} fill={C.royal} stroke="#FFFFFF" strokeWidth={6} />
      <Label x={0} y={-570} size={62} fill="#FFFFFF">
        PRINT SHOP
      </Label>
      {/* Awning */}
      {Array.from({ length: 11 }).map((_, i) => (
        <path key={i} d={`M ${-330 + i * 60} -536 h 60 v 56 q -30 26 -60 0 Z`} fill={i % 2 ? "#FFFFFF" : C.transit} stroke="#0369A1" strokeWidth={2} />
      ))}
      {/* Shelves */}
      {[-380, -300].map((sy) => (
        <g key={sy}>
          <rect x={-270} y={sy} width={540} height={10} fill="#8B5E34" />
          {[-250, -190, -120, 60, 130, 200].map((bx, i) => (
            <rect key={bx} x={bx} y={sy - 52} width={46} height={52} rx={3} fill={["#F87171", "#60A5FA", "#FBBF24", "#34D399", "#A78BFA", "#F472B6"][i]} />
          ))}
        </g>
      ))}
      {/* Counter with a printer */}
      <rect x={-316} y={-170} width={632} height={170} fill="#B45309" stroke="#7C2D12" strokeWidth={5} />
      <rect x={-316} y={-184} width={632} height={22} rx={6} fill="#D97706" />
      <g transform="translate(-150 -184)">
        <rect x={-92} y={-86} width={184} height={86} rx={12} fill="#E5E7EB" stroke="#6B7280" strokeWidth={4} />
        <rect x={-70} y={-108} width={140} height={26} rx={5} fill="#9CA3AF" />
        <rect x={-58} y={-70 + sheet * 10} width={116} height={52} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={2} />
        <circle cx={70} cy={-66} r={6} fill={Math.floor(frame / 8) % 2 ? C.emerald : "#065F46"} />
      </g>
      <g transform="translate(120 -184)">
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={-64 + i * 3} y={-18 - i * 9} width={128} height={10} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={1.5} />
        ))}
      </g>
      {/* Price board */}
      <g transform="translate(236 -470)">
        <rect x={-92} y={-74} width={184} height={150} rx={16} fill={C.sun} stroke="#A16207" strokeWidth={6} />
        <Label x={0} y={-26} size={30} fill="#713F12">
          PRINT
        </Label>
        <Label x={0} y={34} size={66} fill="#713F12">
          {`₹${rate}`}
        </Label>
        <Label x={0} y={64} size={24} fill="#713F12" weight={700}>
          per page
        </Label>
      </g>
    </g>
  );
};

/* ---------- Tiffin stall ---------- */

export const TiffinStall: React.FC<Placed & { frame: number; price?: number }> = ({ frame, price = 60, ...p }) => (
  <g transform={place(p)}>
    <rect x={-300} y={-600} width={600} height={90} rx={12} fill="#B91C1C" stroke="#FFFFFF" strokeWidth={6} />
    <Label x={0} y={-538} size={58} fill="#FFFFFF">
      TIFFIN CENTRE
    </Label>
    <rect x={-282} y={-512} width={16} height={512} fill="#6B7280" />
    <rect x={266} y={-512} width={16} height={512} fill="#6B7280" />
    {Array.from({ length: 10 }).map((_, i) => (
      <path key={i} d={`M ${-300 + i * 60} -512 h 60 v 50 q -30 24 -60 0 Z`} fill={i % 2 ? "#FDE68A" : "#F97316"} stroke="#C2410C" strokeWidth={2} />
    ))}
    {/* Cart */}
    <rect x={-290} y={-220} width={580} height={190} rx={12} fill="#0E7490" stroke="#164E63" strokeWidth={5} />
    <rect x={-300} y={-240} width={600} height={30} rx={8} fill="#CBD5E1" stroke="#64748B" strokeWidth={3} />
    <circle cx={-200} cy={-22} r={34} fill="#111827" />
    <circle cx={200} cy={-22} r={34} fill="#111827" />
    {/* Steamer, vessels and plates */}
    <g transform="translate(-170 -240)">
      <rect x={-64} y={-92} width={128} height={92} rx={10} fill="#D1D5DB" stroke="#6B7280" strokeWidth={4} />
      <ellipse cx={0} cy={-92} rx={64} ry={14} fill="#E5E7EB" stroke="#6B7280" strokeWidth={4} />
      {[0, 1, 2].map((i) => {
        const q = ((frame + i * 14) % 42) / 42;
        return <path key={i} d={`M ${-28 + i * 28} ${-110 - q * 70} q 12 -16 0 -32 q -12 -16 0 -32`} stroke="#FFFFFF" strokeWidth={7} fill="none" strokeLinecap="round" opacity={0.8 * (1 - q)} />;
      })}
    </g>
    <g transform="translate(20 -240)">
      <ellipse cx={0} cy={-8} rx={74} ry={16} fill="#E5E7EB" stroke="#6B7280" strokeWidth={3} />
      {[-36, -8, 20].map((ix) => (
        <ellipse key={ix} cx={ix} cy={-18} rx={20} ry={10} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth={2} />
      ))}
      <circle cx={48} cy={-14} r={12} fill="#F97316" />
    </g>
    <g transform="translate(190 -240)">
      <path d="M -44 -6 L 44 -6 L 34 -64 L -34 -64 Z" fill="#B45309" stroke="#7C2D12" strokeWidth={4} />
      <ellipse cx={0} cy={-64} rx={34} ry={9} fill="#FDE68A" />
    </g>
    {/* Price board */}
    <g transform="translate(0 -124)">
      <rect x={-150} y={-62} width={300} height={124} rx={16} fill={C.sun} stroke="#A16207" strokeWidth={6} />
      <Label x={0} y={-14} size={34} fill="#713F12">
        FULL MEALS
      </Label>
      <Label x={0} y={44} size={58} fill="#713F12">
        {`₹${price}`}
      </Label>
    </g>
    {/* Stools */}
    {[-390, 390].map((sx) => (
      <g key={sx} transform={`translate(${sx} 0)`}>
        <rect x={-40} y={-84} width={80} height={16} rx={6} fill={shade("#2563EB", 0.1)} />
        <line x1={-30} y1={-70} x2={-36} y2={0} stroke="#1E3A8A" strokeWidth={8} />
        <line x1={30} y1={-70} x2={36} y2={0} stroke="#1E3A8A" strokeWidth={8} />
      </g>
    ))}
  </g>
);

/* ---------- Small traffic for the far road ---------- */

export const Car: React.FC<Placed & { frame: number; color?: string }> = ({ frame, color = "#EF4444", ...p }) => (
  <g transform={place(p)}>
    <path d="M -110 -34 Q -110 -62 -80 -64 L -52 -64 Q -34 -108 4 -108 L 46 -108 Q 74 -104 90 -64 Q 118 -60 118 -34 L 118 -22 L -110 -22 Z" fill={color} stroke={shade(color, -0.35)} strokeWidth={4} strokeLinejoin="round" />
    <path d="M -38 -66 Q -24 -96 4 -96 L 16 -96 L 16 -66 Z" fill="#BAE6FD" />
    <path d="M 28 -66 L 28 -96 L 44 -96 Q 62 -92 72 -66 Z" fill="#BAE6FD" />
    <Wheel cx={-60} cy={-20} r={22} spin={frame * 16} />
    <Wheel cx={66} cy={-20} r={22} spin={frame * 16} />
  </g>
);

export const Bike: React.FC<Placed & { frame: number; color?: string }> = ({ frame, color = "#0EA5E9", ...p }) => (
  <g transform={place(p)}>
    <Wheel cx={-48} cy={-22} r={22} spin={frame * 16} />
    <Wheel cx={52} cy={-22} r={22} spin={frame * 16} />
    <path d="M -48 -22 L -12 -62 L 30 -62 L 52 -22" stroke={color} strokeWidth={10} fill="none" strokeLinejoin="round" />
    <rect x={-30} y={-78} width={46} height={14} rx={6} fill="#111827" />
    <line x1={30} y1={-62} x2={40} y2={-92} stroke="#111827" strokeWidth={6} />
    <circle cx={-6} cy={-128} r={18} fill="#FACC15" stroke="#A16207" strokeWidth={3} />
    <path d="M -18 -78 Q -22 -112 -4 -112 Q 14 -112 20 -84 L 36 -88" stroke="#334155" strokeWidth={16} fill="none" strokeLinecap="round" />
  </g>
);

export const Bus: React.FC<Placed & { frame: number; color?: string }> = ({ frame, color = "#16A34A", ...p }) => (
  <g transform={place(p)}>
    <rect x={-190} y={-150} width={380} height={130} rx={18} fill={color} stroke={shade(color, -0.35)} strokeWidth={4} />
    <rect x={-190} y={-66} width={380} height={12} fill="#FFFFFF" opacity={0.8} />
    {[-168, -98, -28, 42, 112].map((wx) => (
      <rect key={wx} x={wx} y={-134} width={56} height={52} rx={6} fill="#BAE6FD" />
    ))}
    <Wheel cx={-116} cy={-20} r={26} spin={frame * 14} />
    <Wheel cx={116} cy={-20} r={26} spin={frame * 14} />
  </g>
);

/* ---------- A ready-made two-way exchange, for quick previews ---------- */

/** Raju and his friend by an auto: the smallest complete scene, with no script needed. */
export const CartoonDuo: React.FC<{ frame: number; speaking: "raju" | "friend" | null; viseme?: Viseme; fare?: number }> = ({ frame, speaking, viseme = "open", fare = 180 }) => (
  <g>
    <AutoRickshaw x={760} y={1300} frame={frame} fare={fare} scale={0.9} flip />
    <Raju x={300} y={1340} frame={frame} scale={0.9} emotion={speaking === "raju" ? "panicked" : "worried"} viseme={speaking === "raju" ? viseme : null} gesture={speaking === "raju" ? "talk" : "rest"} />
    <Karthik x={560} y={1340} frame={frame} scale={0.9} facing={-1} emotion={speaking === "friend" ? "excited" : "happy"} viseme={speaking === "friend" ? viseme : null} gesture={speaking === "friend" ? "point" : "phone"} />
  </g>
);
