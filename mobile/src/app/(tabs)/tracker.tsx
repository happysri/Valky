import { useRouter } from "expo-router";
import { View } from "react-native";
import { Empty, Monogram } from "@/parts";
import { useStore } from "@/store";
import { C } from "@/theme";
import { OUTCOMES, outcome, type Outcome } from "@/tracker";
import { Btn, Card, Chip, DataNote, Pill, Screen, Txt } from "@/ui";

const day = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

/** Every drive the student has marked, with what happened. A personal record; nothing is sent anywhere. */
export default function Tracker() {
  const router = useRouter();
  const { state, set } = useStore();
  const list = state.applied;
  const count = (keys: Outcome[]) => list.filter((a) => keys.includes(a.status)).length;
  const setStatus = (id: string, status: Outcome) => set({ applied: list.map((a) => (a.id === id ? { ...a, status, at: new Date().toISOString() } : a)) });
  const remove = (id: string) => set({ applied: list.filter((a) => a.id !== id) });

  return (
    <Screen title="My Applications" subtitle="Drives you went to and what happened">
      {list.length === 0 ? (
        <>
          <Empty icon="calendar" title="Nothing tracked yet" body="After a drive, open My Day and mark it Attended. It is then kept here with its result." />
          <Btn kind="accent" label="Open My Day" trailing="arrow" onPress={() => router.navigate("/plan")} />
        </>
      ) : (
        <>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {(
              [
                ["Attended", count(["attended", "shortlisted", "offer", "not_selected"])],
                ["Shortlisted", count(["shortlisted", "offer"])],
                ["Offers", count(["offer"])],
              ] as const
            ).map(([label, n]) => (
              <Card key={label} style={{ flex: 1, alignItems: "center", gap: 2, paddingVertical: 12 }}>
                <Txt size={22} weight="heavy" color={C.royal}>
                  {n}
                </Txt>
                <Txt size={13} color={C.body}>
                  {label}
                </Txt>
              </Card>
            ))}
          </View>
          {list.map((a) => (
            <Card key={a.id} style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                <Monogram name={a.company} size={42} />
                <View style={{ flex: 1, gap: 1 }}>
                  <Txt size={16} weight="bold">
                    {a.company}
                  </Txt>
                  <Txt size={13.5} color={C.body}>
                    {a.role}
                  </Txt>
                  <Txt size={13} color={C.mute}>
                    {day(a.date)} · {a.area}
                  </Txt>
                </View>
              </View>
              <Pill tone={outcome(a.status).tone} label={outcome(a.status).label} />
              <View accessibilityLabel={`Result for ${a.company}`} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {OUTCOMES.map((o) => (
                  <Chip key={o.key} label={o.label} active={a.status === o.key} onPress={() => setStatus(a.id, o.key)} />
                ))}
              </View>
              <Btn small kind="ghost" label="Remove from tracker" onPress={() => remove(a.id)} />
            </Card>
          ))}
        </>
      )}
      <DataNote where="device">Your tracker is kept on this phone only. Companies and Valky do not see it.</DataNote>
    </Screen>
  );
}
