import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, Share, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { time12 } from "@core/format";
import { clock, type PlanItem } from "@core/scheduler";
import { makeGatePass } from "@core/survival";
import type { Walkin } from "@core/types";
import { Badge, StudentArt, badgeColor, type BadgeKind } from "@/art";
import { LEAVE_WARNING_MIN } from "@/alerts";
import { useDay } from "@/data";
import { Empty } from "@/parts";
import { useStore } from "@/store";
import { outcome, record } from "@/tracker";
import { C, R, shadow } from "@/theme";
import { Btn, Card, Icon, Pill, Txt } from "@/ui";

export default function MyDay() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { state, set } = useStore();
  const day = useDay();
  const plan = day.plan;
  const when = new Date();
  when.setDate(when.getDate() + (plan?.day ?? 0));
  const date = when.toLocaleDateString("en-IN", { weekday: "long", month: "short", day: "numeric" });

  const usePlan = () => set({ saved: [...new Set([...state.saved, ...day.drives.map((d) => d.id)])] });
  const openPass = (w: Walkin) => {
    const pass = makeGatePass(w, new Date());
    set({ passes: [pass, ...state.passes.filter((p) => p.id !== pass.id)].slice(0, 6) });
    router.push({ pathname: "/gatepass", params: { id: pass.id } });
  };
  const share = () => {
    if (!plan) return;
    const lines = plan.items.map((it) => `${clock(it.min)}  ${it.title}`);
    void Share.share({ message: `My walk-in day (${date})\n${lines.join("\n")}\nPlanned with Valky` });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.mist }}>
      <View style={{ backgroundColor: C.white, paddingTop: insets.top, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, gap: 12 }}>
          <Txt size={18} weight="bold" style={{ flex: 1 }}>
            My Day • Full Schedule
          </Txt>
          <Pressable accessibilityRole="button" accessibilityLabel="Route and fares" hitSlop={8} onPress={() => router.push("/route")}>
            <Icon name="route" />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Share my schedule" hitSlop={8} onPress={share} disabled={!plan}>
            <Icon name="share" color={plan ? C.ink : C.line} />
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24, gap: 16 }}>
        <LinearGradient colors={[C.royal, "#2aa7a0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.8 }} style={{ borderRadius: R.xl, paddingLeft: 18, flexDirection: "row", alignItems: "center", overflow: "hidden", minHeight: 108 }}>
          <View style={{ flex: 1, gap: 4, paddingVertical: 16 }}>
            <Txt size={21} weight="heavy" color="#fff">
              {date}
            </Txt>
            <Txt size={14} color="#eaf0ff">
              {plan ? `${plan.drives.length} ${plan.drives.length === 1 ? "Drive" : "Drives"}${plan.travel !== null ? ` • ₹${plan.travel} Est. Travel` : ""}` : "No drives yet"}
            </Txt>
            {day.mode === "suggested" ? <Pill tone="amber" label="Suggested for you" /> : null}
          </View>
          <StudentArt width={96} height={108} />
        </LinearGradient>

        {!plan ? (
          <>
            <Empty title="Plan my day" body={'Tap "+ My Day" on any walk-in. Valky orders your stops and totals the fare.'} />
            <Btn kind="accent" label="Show walk-ins" trailing="arrow" onPress={() => router.push("/walkins")} />
          </>
        ) : (
          <View>
            {plan.items.map((it, i) => (
              <Row key={`${it.kind}-${it.min}-${i}`} item={it} last={i === plan.items.length - 1} drive={it.kind === "report" ? plan.drives.find((d) => d.id === it.walkinId) : undefined} onPass={openPass} />
            ))}
            {day.mode === "saved" ? (
              <Card style={{ gap: 10, marginBottom: 4 }}>
                <Txt size={15} weight="bold">
                  After the drive
                </Txt>
                {plan.drives.map((d) => {
                  const done = state.applied.find((a) => a.id === d.id);
                  return (
                    <View key={d.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <Txt size={14} weight="semibold" style={{ flex: 1 }}>
                        {d.company}
                      </Txt>
                      {done ? <Pill tone={outcome(done.status).tone} icon="check" label={outcome(done.status).label} /> : <Btn small kind="ghost" label="Mark Attended" onPress={() => set({ applied: record(state.applied, d, "attended") })} />}
                    </View>
                  );
                })}
                <Btn small kind="ghost" label="My Applications" trailing="arrow" onPress={() => router.push("/tracker")} />
              </Card>
            ) : null}
            {!state.home ? (
              <Txt size={13} color={C.body} style={{ marginTop: 4 }}>
                Set your PG or hostel area in Profile to get an exact leave-by time and fare.
              </Txt>
            ) : null}
          </View>
        )}
      </ScrollView>

      {plan ? (
        <View style={{ paddingHorizontal: 16, paddingVertical: 12, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line, gap: 8 }}>
          {day.mode === "suggested" ? <Btn kind="accent" icon="check" label="Use this plan" onPress={usePlan} /> : null}
          {day.mode === "saved" && state.alerts && plan.leaveMin !== null ? (
            <Txt size={13} color={C.body} style={{ textAlign: "center" }}>
              Time-to-leave alert at {clock(plan.leaveMin - LEAVE_WARNING_MIN)}, if notifications are allowed for Valky. Turn it off in Profile.
            </Txt>
          ) : null}
          <Btn label="Open Offline Drive Card" trailing="arrow" onPress={() => openPass(plan.drives[0])} />
        </View>
      ) : null}
    </View>
  );
}

function Row({ item, last, drive, onPass }: { item: PlanItem; last: boolean; drive?: Walkin; onPass: (w: Walkin) => void }) {
  const kind = item.kind as BadgeKind;
  const body = (
    <View style={{ flex: 1, gap: 2 }}>
      <Txt size={13.500} weight="bold" color={badgeColor(kind)}>
        {clock(item.min)}
      </Txt>
      <Txt size={16} weight="semibold">
        {item.title}
      </Txt>
      <Txt size={13} color={C.body}>
        {item.detail}
      </Txt>
      {item.warn ? (
        <Txt size={13} weight="semibold" color={C.amberInk}>
          {item.warn}
        </Txt>
      ) : null}
      {drive ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
          <Pill icon="check" label={drive.verifiedAt ? "Fee Free • Verified" : "Fee Free"} />
          {drive.gateCutoff ? <Pill tone="amber" label={`Gate Cutoff: ${time12(drive.gateCutoff)}`} /> : null}
        </View>
      ) : null}
    </View>
  );
  return (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ alignItems: "center", width: 44 }}>
        <Badge kind={kind} />
        {!last ? <View style={{ flex: 1, width: 3, minHeight: 18, backgroundColor: badgeColor(kind), opacity: 0.45, borderRadius: 2 }} /> : null}
      </View>
      {drive ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Drive card for ${drive.company}`} onPress={() => onPass(drive)} style={{ flex: 1, backgroundColor: C.white, borderRadius: R.lg, padding: 12, marginBottom: 14, ...shadow }}>
          {body}
        </Pressable>
      ) : (
        <View style={{ flex: 1, paddingBottom: 18, paddingTop: 1 }}>{body}</View>
      )}
    </View>
  );
}
