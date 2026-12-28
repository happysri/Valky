import { Tabs, usePathname, useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "@/theme";
import { Icon, Txt, type IconName } from "@/ui";

const TABS: { path: string; title: string; icon: IconName }[] = [
  { path: "/", title: "Home", icon: "home" },
  { path: "/walkins", title: "Walk-ins", icon: "people" },
  { path: "/plan", title: "My Day", icon: "calendar" },
  { path: "/profile", title: "Profile", icon: "user" },
];

/** Tools opened from a tab keep that tab lit, so the bar is on every screen. */
const PARENT: Record<string, string> = { paste: "/", refer: "/", resume: "/", nearby: "/", route: "/plan", walkin: "/walkins", gatepass: "/plan", tracker: "/plan" };

function TabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const bottom = Math.max(useSafeAreaInsets().bottom, 8);
  const first = pathname.split("/")[1] ?? "";
  const active = first === "" ? "/" : (PARENT[first] ?? `/${first}`);
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8, paddingBottom: bottom }}>
      {TABS.map((t) => {
        const on = active === t.path;
        return (
          <Pressable key={t.path} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.title} onPress={() => router.navigate(t.path)} style={{ flex: 1, alignItems: "center", gap: 3, minHeight: 48, justifyContent: "center" }}>
            <Icon name={t.icon} color={on ? C.royal : C.mute} fill={on && t.icon === "home"} size={23} />
            <Txt size={13} weight={on ? "bold" : "semibold"} color={on ? C.royal : C.mute}>
              {t.title}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs backBehavior="history" tabBar={() => <TabBar />} screenOptions={{ headerShown: false }}>
      {["index", "walkins", "plan", "profile", "paste", "refer", "resume", "route", "gatepass", "nearby", "tracker", "walkin/[id]"].map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  );
}
