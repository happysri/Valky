/** The Valky mark, drawn for next/og ImageResponse (PWA + Apple icons). */
export function IconMark({ size, maskable = false }: { size: number; maskable?: boolean }) {
  // Maskable icons are cropped by the OS, so the mark stays inside the central safe zone.
  const mark = Math.round(size * (maskable ? 0.46 : 0.58));
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 55%, #1E3A8A 100%)",
        borderRadius: maskable ? 0 : Math.round(size * 0.24),
      }}
    >
      <svg width={mark} height={mark} viewBox="0 0 24 24" fill="none">
        <path d="M5 7l7 11 7-11" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
