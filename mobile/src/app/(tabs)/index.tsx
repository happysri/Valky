import { LinearGradient } from "expo-linear-gradient";
import { useRouter, type Href } from "expo-router";
import { Pressable, View } from "react-native";
import { clock } from "@core/scheduler";
import { StudentArt, Badge, type BadgeKind } from "@/art";
import { useDay } from "@/data";
import { useStore } from "@/store";
import { C, R } from "@/theme";
import { Btn, Card, Icon, Logo, SectionTitle, TabScreen, Txt, type IconName } from "@/ui";

const TOOLS: { title: string; sub: string; icon: IconName; href: Href; tone: string }[] = [
  { title: "Paste Drive", sub: "Forward → route & plan", icon: "chat", href: "/paste", tone: "#fff1e6" },
  { title: "Route & Fares", sub: "Cheapest way there", icon: "route", href: "/route", tone: "#e7f8f0" },
  { title: "Resume Studio", sub: "ATS fixes & Print Pack", icon: "file", href: "/resume", tone: "#edf2ff" },
  { title: "Drive Card", sub: "Works without internet", icon: "ticket", href: "/gatepass", tone: "#e7f8f0" },
  { title: "Refer & Earn", sub: "Free resume credits", icon: "gift", href: "/refer", tone: "#f1edff" },
  { title: "Print & Food", sub: "₹2/page, meals under ₹80", icon: "pin", href: "/nearby", tone: "#fff7df" },
];

export default function Home() {
  const router = useRouter();
  const { state } = useStore();
  const day = useDay();
  const plan = day.plan;
  const date = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });
  const first = (state.name || state.user?.name || "").split(" ")[0];
  const steps = [Boolean(state.resume.name && state.resume.skills), state.saved.length > 0, Boolean(state.home) && state.saved.length > 0, state.passes.length > 0];
  const done = steps.filter(Boolean).length;

  const headline = day.mode === "saved" ? "your day is planned" : day.mode === "suggested" ? "here is a suggested plan" : "plan your day";
  return (
    <TabScreen
      header={
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 10 }}>
          <Logo size={34} />
          <View style={{ flex: 1 }}>
            <Txt size={18} weight="heavy">
              Valky
            </Txt>
            <Txt size={13} color={C.mute}>
              Walk • Verify • Print • Travel
            </Txt>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Profile" onPress={() => router.push("/profile")} hitSlop={8}>
            <Icon name="user" color={C.royal} />
          </Pressable>
        </View>
      }
    >
      <LinearGradient colors={[C.royal, "#2aa7a0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: R.xl, padding: 16, flexDirection: "row", overflow: "hidden" }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt size={13} weight="semibold" color="#dbe6ff">
            {date}
          </Txt>
          <Txt size={22} weight="heavy" color="#fff">
            {first ? `Hi ${first}, ${headline}` : headline.charAt(0).toUpperCase() + headline.slice(1)}
          </Txt>
          <Txt size={14} color="#eaf0ff">
            {plan ? `${plan.drives.length} ${day.mode === "suggested" ? "Suggested " : ""}${plan.drives.length === 1 ? "Drive" : "Drives"}${plan.travel !== null ? ` • ₹${plan.travel} Est. Travel` : " • set your area for fares"}` : "Pick a walk-in and Valky builds the schedule."}
          </Txt>
        </View>
        <StudentArt width={84} height={96} />
      </LinearGradient>

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Txt size={16} weight="bold">
            {"Today's Readiness"}
          </Txt>
          <Txt size={14} weight="bold" color={done === 4 ? C.verifiedInk : C.royal}>
            {done}/4
          </Txt>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {["Resume", "Drives", "Route", "Drive Card"].map((label, i) => (
            <View key={label} style={{ flex: 1, alignItems: "center", gap: 5 }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: steps[i] ? C.verified : "#eef1f6" }}>
                {steps[i] ? <Icon name="check" size={17} color="#fff" stroke={2.600} /> : <Txt size={13} weight="bold" color={C.mute}>{i + 1}</Txt>}
              </View>
              <Txt size={13} weight="medium" color={C.body} style={{ textAlign: "center" }}>
                {label}
              </Txt>
            </View>
          ))}
        </View>
        {plan ? (
          <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 }}>
            {day.mode === "suggested" ? (
              <Txt size={13} color={C.body}>
                Suggested from your area and stream. Nothing is saved until you add a drive to My Day.
              </Txt>
            ) : null}
            {plan.items.slice(0, 3).map((it, i) => (
              <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Badge kind={it.kind as BadgeKind} size={34} />
                <View style={{ flex: 1 }}>
                  <Txt size={13} weight="bold" color={C.body}>
                    {clock(it.min)}
                  </Txt>
                  <Txt size={14.500} weight="semibold">
                    {it.title}
                  </Txt>
                </View>
              </View>
            ))}
            <Btn kind="accent" label="Full schedule" trailing="arrow" onPress={() => router.push("/plan")} />
          </View>
        ) : (
          <Btn kind="accent" label="Show walk-ins" trailing="arrow" onPress={() => router.push("/walkins")} />
        )}
      </Card>

      <SectionTitle>Tools</SectionTitle>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {TOOLS.map((t) => (
          <Pressable key={t.title} accessibilityRole="button" onPress={() => router.push(t.href)} style={({ pressed }) => ({ width: "48.500%", opacity: pressed ? 0.85 : 1 })}>
            <Card style={{ gap: 8, minHeight: 112 }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.tone, alignItems: "center", justifyContent: "center" }}>
                <Icon name={t.icon} color={C.royalDark} />
              </View>
              <Txt size={15} weight="bold">
                {t.title}
              </Txt>
              <Txt size={13} color={C.body}>
                {t.sub}
              </Txt>
            </Card>
          </Pressable>
        ))}
      </View>
    </TabScreen>
  );
}
