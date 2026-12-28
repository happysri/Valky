import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { translate } from "@core/translate";
import { useLang, useStore } from "./store";
import { C, R, shadow } from "./theme";

/* ---------- Text ---------- */

type Weight = "regular" | "medium" | "semibold" | "bold" | "heavy";
const WEIGHT: Record<Weight, TextStyle["fontWeight"]> = { regular: "400", medium: "500", semibold: "600", bold: "700", heavy: "800" };

/** Set only for the translation audit build: logs interface text that has no Telugu yet. */
const AUDIT = process.env.EXPO_PUBLIC_TE_AUDIT === "1";
const audited = new Set<string>();

/** Plain text children as one string; null when there is anything else inside (nested text, icons). */
function plain(children: ReactNode): string | null {
  if (typeof children === "string") return children;
  if (typeof children === "number") return String(children);
  if (!Array.isArray(children)) return null;
  let out = "";
  for (const c of children) {
    if (typeof c === "string" || typeof c === "number") out += c;
    else if (c !== null && c !== undefined && c !== false) return null;
  }
  return out;
}

/** Telugu for interface text when Telugu is chosen. Names, numbers and listing data come back unchanged. */
export function useTe() {
  const te = useLang() === "te";
  return (text: string) => (te ? (translate(text) ?? text) : text);
}

/** All text in the app. Wraps by default: role titles and landmarks are never cut short. */
export function Txt({ size = 15, weight = "regular", color = C.ink, style, children, ...rest }: TextProps & { size?: number; weight?: Weight; color?: string }) {
  const te = useLang() === "te";
  let shown = children;
  if (te || AUDIT) {
    const text = plain(children);
    if (text !== null) {
      const hit = translate(text);
      if (te && hit !== null) shown = hit;
      if (AUDIT && hit === null && /[A-Za-z]{2}/.test(text) && !audited.has(text)) {
        audited.add(text);
        console.log("TE_MISS " + JSON.stringify(text));
      }
    }
  }
  // Telugu letters stand taller and hang lower than Latin ones, so lines need more room.
  return (
    <Text {...rest} style={[{ fontSize: size, lineHeight: Math.round(size * (te ? 1.6 : 1.38)), fontWeight: WEIGHT[weight], color }, style]}>
      {shown}
    </Text>
  );
}

/* ---------- Icons ---------- */

const ICONS = {
  back: "M15 5l-7 7 7 7",
  arrow: "M5 12h14M13 6l6 6-6 6",
  home: "M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.2 3.2 0 0 1 0 6.2M18 14.5a6 6 0 0 1 3.5 5.5",
  briefcase: "M4 8h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM9 8V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18",
  calendar: "M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0",
  check: "M5 12.5l4.5 4.5L19 7.5",
  shield: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.500-7-10V6zM9 12l2.200 2.200L15.500 10",
  copy: "M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1",
  chat: "M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z",
  image: "M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM3 16l5-5 4 4 3-3 6 6M15.500 9.500h.01",
  sparkle: "M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800zM19 16l.8 2.200L22 19l-2.200.8L19 22l-.8-2.200L16 19l2.200-.8z",
  pin: "M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z",
  navigate: "M20 4L4 11l7 2 2 7z",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  share: "M12 15V4M8 8l4-4 4 4M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6",
  wifiOff: "M3 3l18 18M8.500 16.500a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4-2.500M19 13a10 10 0 0 0-5.500-2.900M2 9.500a15 15 0 0 1 4.500-3M22 9.500A15 15 0 0 0 10.500 5.100M12 20h.01",
  plus: "M12 5v14M5 12h14",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.800-3.800",
  rain: "M7 15a4 4 0 0 1 .5-8 5.500 5.500 0 0 1 10.500 1.500A3.500 3.500 0 0 1 17 15zM9 18l-1 3M13 18l-1 3M17 18l-1 3",
  warn: "M12 4l9 16H3zM12 10v5M12 17.500h.01",
  phone: "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2",
  cloud: "M7 18a4.500 4.500 0 0 1 .5-9A6 6 0 0 1 19 10.500 3.800 3.800 0 0 1 18 18z",
  x: "M6 6l12 12M18 6L6 18",
  file: "M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 17h6",
  gift: "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-3.500-6-3-5 0M12 7c2-3.500 6-3 5 0",
  ticket: "M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v10",
  route: "M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 17h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6",
  trash: "M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13",
  whatsapp: "M12 3.500a8.500 8.500 0 0 0-7.300 12.800L3.500 20.500l4.300-1.100A8.500 8.500 0 1 0 12 3.500zM9 8.500c0 3.500 3 6.500 6.500 6.500l1-1.500-2-1-1 .8a4 4 0 0 1-2.300-2.300l.8-1-1-2z",
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, color = C.ink, fill = false, stroke = 1.9 }: { name: IconName; size?: number; color?: string; fill?: boolean; stroke?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={ICONS[name]} fill={fill ? color : "none"} stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** The Valky mark (the walking "V" with its pin). `size` is its height. */
export function Logo({ size = 36 }: { size?: number }) {
  return <Image source={require("../assets/valky-mark.png")} accessibilityIgnoresInvertColors style={{ height: size, width: Math.round((size * 455) / 238) }} resizeMode="contain" />;
}

/** The full Valky logo: mark, name and tagline. */
export function LogoFull({ size = 180 }: { size?: number }) {
  return <Image source={require("../assets/valky-logo.png")} accessibilityLabel="Valky: Walk, Verify, Print, Travel" style={{ height: size, width: size, borderRadius: 18 }} resizeMode="contain" />;
}

/* ---------- Layout ---------- */

/** A pushed screen: back arrow, title and one line under it, as in the mockups. */
export function Screen({ title, subtitle, right, children, footer, scroll = true, banner }: { title: string; subtitle?: string; right?: ReactNode; children: ReactNode; footer?: ReactNode; scroll?: boolean; banner?: ReactNode }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.mist }}>
      <View style={{ backgroundColor: banner ? C.verified : C.white, paddingTop: insets.top }}>{banner}</View>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={styles.headerBtn}>
          <Icon name="back" />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Txt size={18} weight="bold">
            {title}
          </Txt>
          {subtitle ? (
            <Txt size={13} color={C.body}>
              {subtitle}
            </Txt>
          ) : null}
        </View>
        {right}
      </View>
      {scroll ? (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28, gap: 14 }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{children}</View>
      )}
      {footer ? <View style={[styles.footer, { paddingBottom: 12 }]}>{footer}</View> : null}
    </View>
  );
}

/** A tab screen: its own title row, no back arrow. */
export function TabScreen({ children, header }: { children: ReactNode; header: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.mist }}>
      <View style={{ backgroundColor: C.white, paddingTop: insets.top, borderBottomWidth: 1, borderBottomColor: C.line }}>{header}</View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28, gap: 14 }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </View>
  );
}

export function Card({ children, style, tone }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: "plain" | "green" | "amber" | "tint" }) {
  const tones = { plain: {}, green: { backgroundColor: C.verifiedSoft, borderColor: "#a7e3c8" }, amber: { backgroundColor: C.amberSoft, borderColor: "#f3d48a" }, tint: { backgroundColor: C.tint, borderColor: "#cfdafc" } };
  return <View style={[styles.card, tones[tone ?? "plain"], style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: string }) {
  return (
    <Txt size={16} weight="bold" style={{ marginTop: 4 }}>
      {children}
    </Txt>
  );
}

/* ---------- Controls ---------- */

type BtnKind = "primary" | "accent" | "ghost" | "green" | "danger";
const BTN: Record<BtnKind, { bg: string; fg: string; border?: string }> = {
  primary: { bg: C.action, fg: "#fff" },
  accent: { bg: C.royal, fg: "#fff" },
  ghost: { bg: C.white, fg: C.ink, border: C.line },
  green: { bg: "#16a34a", fg: "#fff" },
  danger: { bg: C.white, fg: C.red, border: "#fecaca" },
};

export function Btn({ label, onPress, kind = "primary", icon, trailing, disabled, small, style }: { label: string; onPress: () => void; kind?: BtnKind; icon?: IconName; trailing?: IconName; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle> }) {
  const k = BTN[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, { backgroundColor: k.bg, borderColor: k.border ?? k.bg, minHeight: small ? 40 : 50, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }, style]}
    >
      {icon ? <Icon name={icon} size={small ? 17 : 19} color={k.fg} /> : null}
      <Txt size={small ? 14 : 16} weight="bold" color={k.fg} style={{ textAlign: "center", flexShrink: 1 }}>
        {label}
      </Txt>
      {trailing ? <Icon name={trailing} size={small ? 17 : 19} color={k.fg} /> : null}
    </Pressable>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: Boolean(active) }} onPress={onPress} style={[styles.chip, active && { backgroundColor: C.royal, borderColor: C.royal }]}>
      {icon ? <Icon name={icon} size={15} color={active ? "#fff" : C.body} /> : null}
      <Txt size={13.500} weight="semibold" color={active ? "#fff" : C.ink}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function Pill({ label, tone = "green", icon }: { label: string; tone?: "green" | "amber" | "blue" | "red" | "grey"; icon?: IconName }) {
  const t = { green: [C.verifiedSoft, C.verifiedInk], amber: [C.amberSoft, C.amberInk], blue: [C.tint, C.royalDark], red: [C.redSoft, C.red], grey: ["#eef1f6", C.body] }[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t[0] }]}>
      {icon ? <Icon name={icon} size={13} color={t[1]} stroke={2.400} /> : null}
      <Txt size={13} weight="semibold" color={t[1]}>
        {label}
      </Txt>
    </View>
  );
}

/** English or Telugu. Each name is written in its own language, so it is readable whichever is on. */
export function LangSwitch() {
  const { state, set } = useStore();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Language" style={{ flexDirection: "row", gap: 8 }}>
      {([["en", "English"], ["te", "తెలుగు"]] as const).map(([key, name]) => {
        const on = state.lang === key;
        return (
          <Pressable key={key} accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{ selected: on }} onPress={() => set({ lang: key })} style={[styles.chip, on && { backgroundColor: C.royal, borderColor: C.royal }]}>
            <Text style={{ fontSize: 14, lineHeight: 22, fontWeight: "600", color: on ? "#fff" : C.ink }}>{name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Says where a feature's data goes: stays on the phone, or is sent to a cloud AI. */
export function DataNote({ where, children }: { where: "device" | "cloud"; children: string }) {
  const device = where === "device";
  return (
    <View style={[styles.note, { backgroundColor: device ? C.verifiedSoft : C.tint }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Icon name={device ? "phone" : "cloud"} size={15} color={device ? C.verifiedInk : C.royalDark} />
        <Txt size={13} weight="bold" color={device ? C.verifiedInk : C.royalDark}>
          {device ? "On this phone" : "Cloud AI"}
        </Txt>
      </View>
      <Txt size={13} color={C.body}>
        {children}
      </Txt>
    </View>
  );
}

export const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.line },
  headerBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: R.pill },
  footer: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line },
  card: { backgroundColor: C.white, borderRadius: R.lg, borderWidth: 1, borderColor: C.line, padding: 14, ...shadow },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 18, paddingVertical: 10, borderRadius: R.md, borderWidth: 1 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 38, paddingHorizontal: 14, borderRadius: R.pill, borderWidth: 1, borderColor: C.line, backgroundColor: C.white },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", paddingHorizontal: 9, paddingVertical: 4, borderRadius: R.pill },
  note: { gap: 4, padding: 11, borderRadius: R.md },
  input: { minHeight: 48, borderWidth: 1, borderColor: C.line, borderRadius: R.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.ink, backgroundColor: C.white },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
});
