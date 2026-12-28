import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { time12 } from "@core/format";
import { checklistFor } from "@core/places";
import { makeGatePass } from "@core/survival";
import { DocThumb, GradArt } from "@/art";
import { useDay } from "@/data";
import { Empty, Monogram } from "@/parts";
import { QR } from "@/qr";
import { useStore } from "@/store";
import { C, R } from "@/theme";
import { Btn, Card, DataNote, Icon, Screen, SectionTitle, Txt } from "@/ui";

const DETAIL: Record<string, { sub: string; art: "resume" | "id" | "photo" | "attire" }> = {
  "2 Resume Copies": { sub: "Printed & signed", art: "resume" },
  "Aadhaar Photo ID": { sub: "Original + copy", art: "id" },
  "2 Passport Photos": { sub: "Recent, white background", art: "photo" },
  "Formal Attire & Shoes": { sub: "Ironed the night before", art: "attire" },
};

export default function GatePassScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { state, set } = useStore();
  const day = useDay();
  // The pass asked for, else the newest saved one, else the first drive of the day (not yet saved).
  const saved = state.passes.find((p) => p.id === id) ?? state.passes[0];
  const draft = !saved && day.drives[0] ? makeGatePass(day.drives[0], new Date()) : null;
  const pass = saved ?? draft;

  const banner = (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 8, backgroundColor: C.verified }}>
      <Icon name="wifiOff" size={16} color="#fff" />
      <Txt size={13} weight="semibold" color="#fff">
        {saved ? "Saved Offline • Works Without Internet" : "Save the pass to use it without internet"}
      </Txt>
    </View>
  );

  if (!pass) {
    return (
      <Screen title="Offline Drive Card" subtitle="Your drive details, saved on this phone">
        <Empty icon="ticket" title="No drive card yet" body="Add a walk-in to My Day and its drive card appears here, ready to read out at the venue." />
        <Btn kind="accent" label="Show walk-ins" trailing="arrow" onPress={() => router.push("/walkins")} />
      </Screen>
    );
  }

  const ticks = state.ticks[pass.id] ?? [];
  const toggle = (item: string) => set({ ticks: { ...state.ticks, [pass.id]: ticks.includes(item) ? ticks.filter((t) => t !== item) : [...ticks, item] } });
  const items = checklistFor(pass?.documents);
  const left = items.filter((i) => !ticks.includes(i)).length;
  const first = (state.name || state.user?.name || "").split(" ")[0];
  const date = new Date(`${pass.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

  return (
    <Screen title="Offline Drive Card" subtitle={saved ? `Saved ${new Date(saved.savedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} • opens with no network` : "Not saved yet"} banner={banner}>
      <Card style={{ gap: 12, borderStyle: "dashed" }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <Monogram name={pass.company} size={42} />
          <View style={{ flex: 1 }}>
            <Txt size={16} weight="bold">
              {pass.company}
            </Txt>
            <Txt size={13.500} color={C.body}>
              {pass.role} Walk-In
            </Txt>
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line, borderStyle: "dashed", paddingVertical: 12 }}>
          <Txt size={25} weight="heavy" style={{ flex: 1 }}>
            Ref: {pass.ref}
          </Txt>
          <QR value={pass.ref} size={66} />
        </View>
        <View style={{ gap: 3 }}>
          <Txt size={13.500} color={C.body}>
            Ask for: {pass.hr} • {pass.floor}
          </Txt>
          <Txt size={13.500} color={C.body}>
            Reporting: {date}, {time12(pass.start)} - {time12(pass.end)}
          </Txt>
          <Txt size={13.500} color={C.body}>
            {pass.venue} · {pass.landmark}
          </Txt>
          <Txt size={13.500} weight="semibold">
            Your details for the venue. This is not an entry permit issued by the company.
          </Txt>
        </View>
        {!saved ? <Btn kind="accent" icon="download" label="Save Drive Card Offline" onPress={() => set({ passes: [pass, ...state.passes].slice(0, 6) })} /> : null}
      </Card>

      <SectionTitle>Morning Essentials Checklist</SectionTitle>
      <Card style={{ padding: 0, overflow: "hidden" }}>
        {items.map((item, i) => {
          const on = ticks.includes(item);
          const d = DETAIL[item] ?? { sub: "This drive asks for it", art: "resume" as const };
          return (
            <Pressable key={item} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={item} onPress={() => toggle(item)} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: on ? C.verified : "#cbd5e1", backgroundColor: on ? C.verified : C.white, alignItems: "center", justifyContent: "center" }}>
                {on ? <Icon name="check" size={16} color="#fff" stroke={3} /> : null}
              </View>
              <DocThumb kind={d.art} size={42} />
              <View style={{ flex: 1 }}>
                <Txt size={15.500} weight="semibold">
                  {item}
                </Txt>
                <Txt size={13} color={C.body}>
                  {d.sub}
                </Txt>
              </View>
            </Pressable>
          );
        })}
      </Card>

      <Card tone="amber" style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 }}>
        <GradArt />
        <View style={{ flex: 1, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.white, borderRadius: R.md, paddingHorizontal: 10, paddingVertical: 8 }}>
            <Txt size={15} weight="bold" style={{ flex: 1 }}>
              {left === 0 ? `You're 100% Ready${first ? `, ${first}` : ""}!` : `Tick the ${left} left above before you leave.`}
            </Txt>
            {left === 0 ? <Icon name="check" size={20} color={C.verified} stroke={3} /> : null}
          </View>
          <Btn small kind="ghost" label="View Offline Route Map" trailing="navigate" onPress={() => router.push("/route")} />
        </View>
      </Card>

      <DataNote where="device">The pass, your checklist and the QR code are made and stored on this phone only. Opening this screen uses no internet and no AI.</DataNote>
      {saved ? <Btn kind="danger" small icon="trash" label="Remove this drive card" onPress={() => set({ passes: state.passes.filter((p) => p.id !== saved.id) })} /> : null}
    </Screen>
  );
}
