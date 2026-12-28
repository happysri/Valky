import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { hasServer } from "@/api";
import { GradArt } from "@/art";
import { FlowScreen, TextLink } from "@/flow";
import { C, R } from "@/theme";
import { Btn, Icon, LangSwitch, LogoFull, Txt, type IconName } from "@/ui";

const POINTS: { icon: IconName; title: string; body: string }[] = [
  { icon: "shield", title: "Zero-fee, checked drives", body: "Walk-ins screened for registration and consultancy fees." },
  { icon: "route", title: "Leave-by time and cheapest fare", body: "Metro, bike and auto compared from your PG or hostel." },
  { icon: "ticket", title: "Drive card that works offline", body: "Your pass, QR and checklist open with no signal." },
];

/** First launch: what Valky is, in one screen, and the way in. */
export default function Welcome() {
  const router = useRouter();
  return (
    <FlowScreen
      step={0}
      footer={
        <>
          <Btn label="Get Started" trailing="arrow" onPress={() => router.push(hasServer ? "/auth/phone" : "/start/profile")} />
          {hasServer ? <TextLink label="Continue without an account" onPress={() => router.push("/start/profile")} /> : null}
        </>
      }
    >
      <View style={{ alignItems: "center", gap: 10 }}>
        <LogoFull size={168} />
        <LangSwitch />
      </View>

      <LinearGradient colors={["#3b5bdb", "#5f5fe0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: R.xl, padding: 18, flexDirection: "row", alignItems: "flex-end", overflow: "hidden" }}>
        <View style={{ flex: 1, gap: 6, paddingBottom: 4 }}>
          <Txt size={23} weight="heavy" color="#fff" accessibilityRole="header">
            Walk-in interviews, planned for you
          </Txt>
          <Txt size={13.500} weight="semibold" color="rgba(255,255,255,0.9)">
            Walk • Verify • Print • Travel
          </Txt>
        </View>
        <GradArt width={96} height={108} />
      </LinearGradient>

      <View style={{ gap: 14 }}>
        {POINTS.map((p) => (
          <View key={p.title} style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <View style={{ width: 44, height: 44, borderRadius: R.md, backgroundColor: C.tint, alignItems: "center", justifyContent: "center" }}>
              <Icon name={p.icon} color={C.royal} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt size={15.500} weight="bold">
                {p.title}
              </Txt>
              <Txt size={13.500} color={C.body}>
                {p.body}
              </Txt>
            </View>
          </View>
        ))}
      </View>

      <Txt size={13} color={C.mute} style={{ textAlign: "center" }}>
        Valky never charges candidates to attend a drive.
      </Txt>
    </FlowScreen>
  );
}
