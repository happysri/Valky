import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, TextInput, View } from "react-native";
import { api } from "@/api";
import { Consent, FlowScreen, FlowTitle, TextLink } from "@/flow";
import { useStore } from "@/store";
import { C, R } from "@/theme";
import { Btn, Txt, styles } from "@/ui";

export type OtpSent = { ok: boolean; expiresIn: number; resendIn: number; testCode?: string };
/** Indian mobile numbers: ten digits starting 6 to 9. */
export const validMobile = (digits: string) => /^[6-9]\d{9}$/.test(digits);

/** Step 2: the mobile number and the privacy consent, then a code is sent. */
export default function Phone() {
  const router = useRouter();
  const { state, set } = useStore();
  const [digits, setDigits] = useState(state.phone.replace(/^\+91/, ""));
  const [consent, setConsent] = useState(state.consent.granted);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const typed = (v: string) => {
    // Pasting "+91 98765 43210" or "098765 43210" leaves the ten digits.
    let d = v.replace(/\D/g, "");
    if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
    if (d.length > 10 && d.startsWith("0")) d = d.slice(1);
    setDigits(d.slice(0, 10));
    setError(null);
  };

  const send = async () => {
    if (!validMobile(digits)) return setError("Enter a valid 10-digit mobile number.");
    if (!consent) return setError("Please accept the privacy consent to continue.");
    setBusy(true);
    setError(null);
    const r = await api<OtpSent>("/api/auth/otp/request", { method: "POST", body: { phone: digits } });
    setBusy(false);
    // A code sent moments ago is still good: go and enter it.
    if (!r.ok && r.code !== "wait") return setError(r.message);
    router.push({ pathname: "/auth/otp", params: { phone: digits, testCode: r.ok ? (r.data.testCode ?? "") : "", resendIn: String(r.ok ? r.data.resendIn : 30) } });
  };

  const skip = () => (state.onboarded ? router.back() : router.replace("/start/profile"));

  return (
    <FlowScreen
      step={1}
      onBack={() => router.back()}
      footer={
        <>
          {busy ? <ActivityIndicator color={C.action} style={{ minHeight: 50 }} /> : <Btn label="Send Code" trailing="arrow" disabled={!validMobile(digits) || !consent} onPress={() => void send()} />}
          <TextLink label={state.onboarded ? "Not now" : "Skip for now"} onPress={skip} />
        </>
      }
    >
      <FlowTitle title="Enter your mobile number" body="We will send a 6-digit code by SMS to check the number is yours. No password to remember." />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={[styles.input, { justifyContent: "center", paddingHorizontal: 14, backgroundColor: "#eef1f6" }]}>
          <Txt size={16} weight="bold">
            +91
          </Txt>
        </View>
        <TextInput
          accessibilityLabel="Mobile number"
          value={digits}
          onChangeText={typed}
          keyboardType="number-pad"
          inputMode="numeric"
          autoComplete="tel"
          textContentType="telephoneNumber"
          autoFocus
          maxLength={16}
          placeholder="98765 43210"
          placeholderTextColor={C.mute}
          onSubmitEditing={() => void send()}
          style={[styles.input, { flex: 1, fontSize: 18, letterSpacing: 1, borderColor: error ? C.red : C.line, borderRadius: R.md }]}
        />
      </View>
      {error ? (
        <Txt size={13.500} weight="semibold" color={C.red} accessibilityLiveRegion="polite">
          {error}
        </Txt>
      ) : null}
      <Consent
        checked={consent}
        onChange={(v) => {
          setConsent(v);
          setError(null);
          set({ consent: { granted: v, at: v ? new Date().toISOString() : null } });
        }}
      />
    </FlowScreen>
  );
}
