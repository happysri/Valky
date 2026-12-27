import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, R } from "@/theme";
import { Icon, Txt } from "@/ui";

/** The four steps of first launch, shown as dots so the student knows how much is left. */
export const FLOW_STEPS = ["Welcome", "Verify", "Setup", "Guide"] as const;

/** One screen of the welcome flow: optional back arrow, progress dots, scrolling body and a pinned footer. */
export function FlowScreen({ step, onBack, children, footer }: { step: number; onBack?: () => void; children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.mist }}>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 8, flexDirection: "row", alignItems: "center", minHeight: insets.top + 52 }}>
        {onBack ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: R.pill }}>
            <Icon name="back" />
          </Pressable>
        ) : (
          <View style={{ width: 44 }} />
        )}
        <View accessibilityLabel={`Step ${step + 1} of ${FLOW_STEPS.length}: ${FLOW_STEPS[step]}`} style={{ flex: 1, flexDirection: "row", justifyContent: "center", gap: 6 }}>
          {FLOW_STEPS.map((s, i) => (
            <View key={s} style={{ height: 6, width: i === step ? 22 : 6, borderRadius: 3, backgroundColor: i <= step ? C.royal : "#cbd5e1" }} />
          ))}
        </View>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 16, flexGrow: 1 }}>
        {children}
      </ScrollView>
      {footer ? <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16), gap: 10 }}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

export function FlowTitle({ title, body }: { title: string; body: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Txt size={25} weight="heavy" accessibilityRole="header">
        {title}
      </Txt>
      <Txt size={15} color={C.body}>
        {body}
      </Txt>
    </View>
  );
}

/** A plain text button for the quieter choice on a screen ("Skip for now"). */
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
      <Txt size={14.500} weight="semibold" color={C.royal}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** The DPDP consent tick box, worded the same wherever an account can be created. */
export function Consent({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel="Privacy consent" accessibilityState={{ checked }} onPress={() => onChange(!checked)} style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: checked ? C.royal : "#cbd5e1", backgroundColor: checked ? C.royal : C.white, alignItems: "center", justifyContent: "center" }}>
        {checked ? <Icon name="check" size={16} color="#fff" stroke={3} /> : null}
      </View>
      <Txt size={13} color={C.body} style={{ flex: 1 }}>
        Privacy consent (DPDP Act 2023): I agree that Valky may store my mobile number, profile and the drives I send for review. I can withdraw consent or delete my data at any time in Profile.
      </Txt>
    </Pressable>
  );
}
