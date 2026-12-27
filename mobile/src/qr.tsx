import makeQr from "qrcode-generator";
import { useMemo } from "react";
import Svg, { Path, Rect } from "react-native-svg";

/** A QR code drawn on the phone itself: no network, no image download. */
export function QR({ value, size = 64, color = "#0f172a" }: { value: string; size?: number; color?: string }) {
  const { d, n } = useMemo(() => {
    const qr = makeQr(0, "M");
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return { d, n };
  }, [value]);
  return (
    <Svg width={size} height={size} viewBox={`-1 -1 ${n + 2} ${n + 2}`} accessibilityLabel={`QR code for ${value}`}>
      <Rect x={-1} y={-1} width={n + 2} height={n + 2} fill="#fff" />
      <Path d={d} fill={color} />
    </Svg>
  );
}
