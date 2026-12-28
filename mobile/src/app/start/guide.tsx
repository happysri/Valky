import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { FlowScreen, TextLink } from "@/flow";
import { useStore } from "@/store";
import { C, R } from "@/theme";
import { Btn, Card, Icon, Txt, type IconName } from "@/ui";

const STEPS: { icon: IconName; title: string; body: string }[] = [
  { icon: "search", title: "Find or Paste Any Drive", body: "Browse zero-fee verified walk-ins or paste any WhatsApp/Telegram message." },
  { icon: "route", title: "Plan Route & Compare Fares", body: "Compare Metro vs. Auto fares, get a Leave-By time & short-walk tips to avoid surge. Fares are estimates." },
  { icon: "file", title: "1-Click Print Pack & Resume Fix", body: "Fix missing role keywords & merge Resume + ID + Photo on-device for ₹2/page print shops." },
  { icon: "ticket", title: "Offline Drive Card & Live Alerts", body: "Open your drive reference, checklist & 30-sec intro pitch even with zero internet." },
];

/** Step 4: how Valky works, in four cards, then into the app. */
export default function Guide() {
  const router = useRouter();
  const { set } = useStore();
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  // Finishing flips the app from the welcome flow to the tabs; the navigator swaps by itself.
  const finish = () => set({ onboarded: true });

  return (
    <FlowScreen
      step={3}
      onBack={() => (i > 0 ? setI(i - 1) : router.back())}
      footer={
        <>
          <Btn label={last ? "Start Planning My Day" : "Next"} trailing="arrow" onPress={() => (last ? finish() : setI(i + 1))} />
          {last ? null : <TextLink label="Skip" onPress={finish} />}
        </>
      }
    >
      <Txt size={22} weight="heavy" accessibilityRole="header" style={{ textAlign: "center" }}>
        How Valky Gets You There Prepared
      </Txt>
      <Card style={{ alignItems: "center", gap: 10, paddingVertical: 26 }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: C.royal, alignItems: "center", justifyContent: "center" }}>
          <Txt size={13} weight="bold" color="#fff">
            {String(i + 1)}
          </Txt>
        </View>
        <View style={{ width: 68, height: 68, borderRadius: R.lg, backgroundColor: C.tint, alignItems: "center", justifyContent: "center" }}>
          <Icon name={step.icon} size={32} color={C.royal} />
        </View>
        <Txt size={18.500} weight="heavy" style={{ textAlign: "center" }}>
          {step.title}
        </Txt>
        <Txt size={14.500} color={C.body} style={{ textAlign: "center" }}>
          {step.body}
        </Txt>
      </Card>
      <View accessibilityLabel={`Card ${i + 1} of ${STEPS.length}`} style={{ flexDirection: "row", justifyContent: "center", gap: 6 }}>
        {STEPS.map((s, n) => (
          <View key={s.title} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: n === i ? C.royal : "#cbd5e1" }} />
        ))}
      </View>
    </FlowScreen>
  );
}
