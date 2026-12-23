import React from "react";
import { interpolate, spring } from "remotion";
import type { Overlay, ReelCard, WordTiming } from "../types";
import { C, FONT_BODY, FONT_HEAD, FPS } from "../theme";

/**
 * Everything drawn in Valky's own look: the phone screen of the demo act, walk-in cards,
 * speech bubbles, karaoke captions, sound-effect badges and the closing card.
 * Company marks are monograms (initials on a tile), never a logo.
 */

const pop = (frame: number, delay = 0, damping = 14) => spring({ frame: frame - delay, fps: FPS, config: { damping, stiffness: 160, mass: 0.7 } });
const ease = (frame: number, delay = 0) => spring({ frame: frame - delay, fps: FPS, config: { damping: 200 } });

export const ValkyLogo: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: "block", borderRadius: size * 0.28, flexShrink: 0 }}>
    <defs>
      <linearGradient id="valky-mark" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={C.royal} />
        <stop offset="1" stopColor={C.transit} />
      </linearGradient>
    </defs>
    <rect width="24" height="24" fill="url(#valky-mark)" />
    <path d="M5 7l7 11 7-11" stroke="#FFFFFF" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const TONE: Record<Overlay["rows"][number]["tone"], { bg: string; fg: string; edge: string }> = {
  plain: { bg: C.card, fg: C.ink, edge: C.line },
  good: { bg: C.emeraldSoft, fg: C.emerald, edge: "#6EE7B7" },
  warn: { bg: C.amberSoft, fg: C.amber, edge: "#FCD34D" },
  brand: { bg: C.royalSoft, fg: C.royal, edge: "#93C5FD" },
};

/* ---------- The Valky screen (demo act) ---------- */

export const PhoneOverlay: React.FC<{ overlay: Overlay; frame: number; width?: number }> = ({ overlay, frame, width = 640 }) => {
  const rows = overlay.rows.slice(0, 5);
  return (
    <div style={{ width, borderRadius: 64, background: "#0F172A", padding: 16, boxShadow: "0 40px 90px rgba(15,23,42,0.45)" }}>
      <div style={{ borderRadius: 50, background: C.canvas, padding: "30px 30px 34px", fontFamily: FONT_BODY, position: "relative", overflow: "hidden" }}>
        <div style={{ width: 150, height: 12, borderRadius: 6, background: "#CBD5E1", margin: "0 auto 26px" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 22 }}>
          <ValkyLogo size={62} />
          <div>
            <div style={{ fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 30, color: C.royal, lineHeight: 1 }}>Valky</div>
            <div style={{ fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 42, color: C.ink, lineHeight: 1.15 }}>{overlay.title}</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {rows.map((row, i) => {
            const p = pop(frame, 8 + i * 6);
            const tone = TONE[row.tone];
            const stacked = row.value.length > 14;
            return (
              <div
                key={i}
                style={{
                  background: tone.bg,
                  border: `3px solid ${tone.edge}`,
                  borderRadius: 26,
                  padding: "18px 24px",
                  display: "flex",
                  flexDirection: stacked ? "column" : "row",
                  alignItems: stacked ? "flex-start" : "center",
                  justifyContent: "space-between",
                  gap: stacked ? 4 : 16,
                  opacity: Math.min(1, p * 1.4),
                  transform: `translateX(${(1 - p) * 60}px)`,
                }}
              >
                <div style={{ fontSize: stacked ? 26 : 34, fontWeight: 700, color: stacked ? C.muted : C.body }}>{row.label}</div>
                <div style={{ fontFamily: FONT_HEAD, fontSize: stacked ? 34 : 46, fontWeight: 800, color: tone.fg, lineHeight: 1.15 }}>{row.value}</div>
              </div>
            );
          })}
        </div>
        {overlay.badge ? (
          <div style={{ marginTop: 22, display: "flex", justifyContent: "center" }}>
            <div
              style={{
                background: C.emerald,
                color: "#FFFFFF",
                fontFamily: FONT_HEAD,
                fontWeight: 800,
                fontSize: 44,
                padding: "14px 36px",
                borderRadius: 999,
                transform: `scale(${pop(frame, 12 + rows.length * 6, 9)})`,
              }}
            >
              {overlay.badge}
            </div>
          </div>
        ) : null}
        {overlay.footnote ? <div style={{ marginTop: 18, textAlign: "center", fontSize: 25, fontWeight: 500, color: C.muted }}>{overlay.footnote}</div> : null}
      </div>
    </div>
  );
};

/** The demo's result, docked small once the phone has been shown. */
export const MiniBadge: React.FC<{ text: string; frame: number }> = ({ text, frame }) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 14,
      background: C.card,
      border: `3px solid ${C.line}`,
      borderRadius: 999,
      padding: "12px 28px 12px 12px",
      boxShadow: "0 14px 34px rgba(15,23,42,0.18)",
      transform: `scale(${pop(frame, 0, 11)}) translateY(${Math.sin(frame / 9) * 5}px)`,
    }}
  >
    <ValkyLogo size={58} />
    <span style={{ fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 40, color: C.emerald }}>{text}</span>
  </div>
);

/* ---------- Cards ---------- */

export const ReelCardView: React.FC<{ card: ReelCard; frame: number; delay: number }> = ({ card, frame, delay }) => {
  const p = pop(frame, delay);
  const shell: React.CSSProperties = {
    background: C.card,
    border: `3px solid ${C.line}`,
    borderRadius: 40,
    padding: "30px 34px",
    boxShadow: "0 18px 44px rgba(15,23,42,0.10)",
    opacity: Math.min(1, p * 1.5),
    transform: `translateY(${(1 - p) * 120}px)`,
    fontFamily: FONT_BODY,
  };
  if (card.kind === "tip") {
    return (
      <div style={shell}>
        <div style={{ fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 46, color: C.ink, lineHeight: 1.15 }}>{card.title}</div>
        <div style={{ fontSize: 34, fontWeight: 500, color: C.body, marginTop: 10, lineHeight: 1.3 }}>{card.body}</div>
        {card.badge ? <Pill bg={C.emeraldSoft} fg={C.emerald} text={card.badge} style={{ marginTop: 18 }} /> : null}
      </div>
    );
  }
  return (
    <div style={shell}>
      <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
        <div style={{ width: 112, height: 112, borderRadius: 30, background: C.royalSoft, color: C.royal, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 48, flexShrink: 0 }}>
          {card.monogram}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 44, color: C.ink, lineHeight: 1.12 }}>{card.company}</div>
          <div style={{ fontSize: 32, fontWeight: 500, color: C.body, marginTop: 6, lineHeight: 1.2 }}>{card.role}</div>
        </div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 22 }}>
        <Pill bg={C.canvas} fg={C.body} text={card.area} />
        <Pill bg={C.canvas} fg={C.body} text={card.time} />
        <Pill bg={C.royalSoft} fg={C.royal} text={card.verified === "Direct" ? "Direct from employer" : "Verified"} />
        {card.badge ? <Pill bg={C.emeraldSoft} fg={C.emerald} text={card.badge} strong /> : null}
      </div>
    </div>
  );
};

const Pill: React.FC<{ bg: string; fg: string; text: string; strong?: boolean; style?: React.CSSProperties }> = ({ bg, fg, text, strong, style }) => (
  <span style={{ display: "inline-block", background: bg, color: fg, border: `2px solid ${strong ? fg : C.line}`, borderRadius: 999, padding: "8px 22px", fontSize: 29, fontWeight: strong ? 800 : 700, fontFamily: FONT_BODY, ...style }}>{text}</span>
);

/* ---------- Speech bubble ---------- */

export const SpeechBubble: React.FC<{ text: string; name: string; x: number; bottom: number; frame: number; accent: string }> = ({ text, name, x, bottom, frame, accent }) => {
  const width = Math.min(660, Math.max(330, text.length * 17 + 90));
  const left = Math.max(40, Math.min(1080 - width - 40, x - width / 2));
  const tail = Math.max(50, Math.min(width - 50, x - left));
  const p = pop(frame, 0, 13);
  return (
    <div style={{ position: "absolute", left, top: 0, width, transform: `translateY(${bottom}px) translateY(-100%) scale(${0.6 + 0.4 * p})`, transformOrigin: `${tail}px 100%`, opacity: Math.min(1, p * 2) }}>
      <div style={{ background: "#FFFFFF", border: `5px solid ${C.ink}`, borderRadius: 38, padding: "20px 28px 24px", boxShadow: "0 12px 0 rgba(15,23,42,0.16)" }}>
        <div style={{ fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 25, letterSpacing: 0.6, textTransform: "uppercase", color: accent, marginBottom: 4 }}>{name}</div>
        <div style={{ fontFamily: FONT_HEAD, fontWeight: 700, fontSize: 39, lineHeight: 1.2, color: C.ink }}>{text}</div>
      </div>
      <svg width={60} height={38} viewBox="0 0 60 38" style={{ position: "absolute", left: tail - 30, bottom: -32 }}>
        <path d="M 6 0 L 30 34 L 54 0" fill="#FFFFFF" stroke={C.ink} strokeWidth={5} strokeLinejoin="round" />
        <rect x={7} y={-4} width={46} height={8} fill="#FFFFFF" />
      </svg>
    </div>
  );
};

/* ---------- Karaoke captions ---------- */

/** Splits a line into short caption cards so each fills the width without wrapping badly. */
export function captionChunks(words: WordTiming[]): WordTiming[][] {
  const chunks: WordTiming[][] = [];
  let current: WordTiming[] = [];
  let letters = 0;
  for (const w of words) {
    if (current.length && (current.length >= 3 || letters + w.text.length > 17)) {
      chunks.push(current);
      current = [];
      letters = 0;
    }
    current.push(w);
    letters += w.text.length + 1;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

export const Karaoke: React.FC<{ words: WordTiming[]; frame: number; top: number }> = ({ words, frame, top }) => {
  const chunks = captionChunks(words);
  if (!chunks.length) return null;
  let index = chunks.findIndex((c, i) => frame < (chunks[i + 1]?.[0].start ?? Infinity));
  if (index < 0) index = chunks.length - 1;
  const chunk = chunks[index];
  const since = frame - chunk[0].start;
  return (
    <div style={{ position: "absolute", left: 40, right: 40, top, display: "flex", justifyContent: "center", flexWrap: "wrap", gap: "10px 16px", transform: `scale(${0.92 + 0.08 * pop(since, 0, 12)})` }}>
      {chunk.map((w, i) => {
        const active = frame >= w.start && frame < Math.max(w.end, chunk[i + 1]?.start ?? w.end);
        const said = frame >= w.start;
        return (
          <span
            key={i}
            style={{
              fontFamily: FONT_HEAD,
              fontWeight: 800,
              fontSize: 78,
              lineHeight: 1.1,
              padding: "6px 20px",
              borderRadius: 22,
              color: active ? "#FFFFFF" : said ? "#FFFFFF" : "rgba(255,255,255,0.72)",
              background: active ? C.royal : "transparent",
              WebkitTextStroke: active ? "0" : `10px ${C.ink}`,
              paintOrder: "stroke fill",
              transform: active ? "scale(1.08) rotate(-1.5deg)" : "none",
              textShadow: active ? "none" : "0 6px 0 rgba(15,23,42,0.35)",
              boxShadow: active ? "0 8px 0 rgba(15,23,42,0.35)" : "none",
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};

/* ---------- Sound-effect badge ---------- */

export const Callout: React.FC<{ text: string; x: number; y: number; frame: number }> = ({ text, x, y, frame }) => {
  const p = pop(frame, 0, 8);
  const out = interpolate(frame, [26, 34], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const w = text.length * 34 + 110;
  const spikes = 14;
  const points = Array.from({ length: spikes * 2 })
    .map((_, i) => {
      const r = i % 2 ? 1 : 0.8;
      const a = (i / (spikes * 2)) * Math.PI * 2;
      return `${(w / 2) * (1 + r * Math.cos(a))},${80 * (1 + r * Math.sin(a))}`;
    })
    .join(" ");
  return (
    <div style={{ position: "absolute", left: x - w / 2, top: y - 80, width: w, height: 160, transform: `scale(${p * out}) rotate(${-8 + Math.sin(frame / 2) * 2}deg)`, opacity: out }}>
      <svg width={w} height={160} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <polygon points={points} fill={C.sun} stroke={C.ink} strokeWidth={6} strokeLinejoin="round" />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 46, color: C.ink, whiteSpace: "nowrap" }}>{text}</div>
    </div>
  );
};

/* ---------- Hook, sample tag, closing card ---------- */

export const HookBanner: React.FC<{ text: string; frame: number; until: number }> = ({ text, frame, until }) => {
  const p = pop(frame, 2, 11);
  const out = interpolate(frame, [until - 8, until], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 50, right: 50, top: 210, opacity: out, transform: `scale(${0.7 + 0.3 * p}) rotate(-2deg)` }}>
      <div style={{ background: C.royal, border: "6px solid #FFFFFF", borderRadius: 40, padding: "26px 34px", boxShadow: "0 16px 0 rgba(15,23,42,0.28)", textAlign: "center", fontFamily: FONT_HEAD, fontWeight: 800, fontSize: text.length > 34 ? 62 : 74, lineHeight: 1.12, color: "#FFFFFF" }}>
        {text}
      </div>
    </div>
  );
};

/** Shown on every frame of a reel built from demonstration listings, so it cannot pass as real. */
export const SampleTag: React.FC = () => (
  <div style={{ position: "absolute", top: 150, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
    <div style={{ background: "rgba(15,23,42,0.78)", color: "#FFFFFF", fontFamily: FONT_BODY, fontWeight: 700, fontSize: 24, letterSpacing: 1, padding: "8px 22px", borderRadius: 999 }}>SAMPLE DATA · NOT FOR PUBLISHING</div>
  </div>
);

export const CtaCard: React.FC<{ headline: string; line: string; frame: number }> = ({ headline, line, frame }) => {
  const a = pop(frame, 4, 10);
  const b = ease(frame, 16);
  const c = ease(frame, 28);
  return (
    <div style={{ position: "absolute", inset: 0, background: `linear-gradient(170deg, ${C.canvas} 0%, #EFF6FF 60%, ${C.transitSoft} 100%)`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 40, opacity: Math.min(1, frame / 6) }}>
      <div style={{ transform: `scale(${a})` }}>
        <ValkyLogo size={260} />
      </div>
      <div style={{ fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 112, color: C.ink, opacity: b, transform: `translateY(${(1 - b) * 40}px)`, textAlign: "center", lineHeight: 1.05 }}>{headline}</div>
      <div style={{ background: C.royal, color: "#FFFFFF", fontFamily: FONT_HEAD, fontWeight: 800, fontSize: 56, padding: "26px 52px", borderRadius: 999, opacity: c, transform: `scale(${0.8 + 0.2 * c + 0.02 * Math.sin(frame / 5)})`, boxShadow: "0 18px 40px rgba(30,64,175,0.35)" }}>{line}</div>
      <div style={{ display: "flex", gap: 14, opacity: c, marginTop: 10 }}>
        {["Walk", "Verify", "Print", "Travel"].map((word, i) => (
          <span key={word} style={{ fontFamily: FONT_BODY, fontWeight: 700, fontSize: 34, color: [C.emerald, C.royal, C.amber, C.transit][i], background: C.card, border: `2px solid ${C.line}`, borderRadius: 999, padding: "10px 26px" }}>
            {word}
          </span>
        ))}
      </div>
    </div>
  );
};
