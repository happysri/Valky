import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";
import { api } from "@/api";
import { FlowScreen, FlowTitle, TextLink } from "@/flow";
import { useStore } from "@/store";
import { C, R } from "@/theme";
import { Btn, Txt } from "@/ui";
import type { OtpSent } from "./phone";

type Me = { user: { email: string; name: string | null; isAdmin: boolean }; credits: number };
const LENGTH = 6;

/** Step 2, second half: the six digits from the SMS. */
export default function Otp() {
  const router = useRouter();
  const { state, set } = useStore();
  const params = useLocalSearchParams<{ phone?: string; testCode?: string; resendIn?: string }>();
  const phone = params.phone ?? "";
  const [code, setCode] = useState("");
  const [testCode, setTestCode] = useState(params.testCode ?? "");
  const [wait, setWait] = useState(Number(params.resendIn) || 30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const sending = useRef(false);

  // Counts down to when another code may be asked for.
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = async (value: string) => {
    if (sending.current || value.length !== LENGTH) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    setNote(null);
    const r = await api<{ ok: boolean; isNew: boolean }>("/api/auth/otp/verify", { method: "POST", body: { phone, code: value, consent: true, name: state.name.trim() || undefined } });
    if (!r.ok) {
      sending.current = false;
      setBusy(false);
      setCode("");
      input.current?.focus();
      // A used-up or locked code cannot be tried again, so the way forward is a new one.
      if (r.code === "locked" || r.code === "expired") setWait(0);
      return setError(r.message);
    }
    const me = await api<Me>("/api/me");
    sending.current = false;
    setBusy(false);
    if (!me.ok) return setError("Signed in, but your account could not be loaded. Check your connection and try again.");
    set((s) => ({
      phone: `+91${phone}`,
      name: s.name || me.data.user.name || "",
      consent: { granted: true, at: s.consent.at ?? new Date().toISOString() },
      user: { email: me.data.user.email, name: me.data.user.name, credits: me.data.credits, admin: me.data.user.isAdmin },
    }));
    if (state.onboarded) router.dismissTo("/profile");
    else router.replace("/start/profile");
  };

  const typed = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, LENGTH);
    setCode(d);
    setError(null);
    if (d.length === LENGTH) void verify(d);
  };

  const resend = async () => {
    setError(null);
    setNote(null);
    setCode("");
    const r = await api<OtpSent>("/api/auth/otp/request", { method: "POST", body: { phone } });
    if (!r.ok) return setError(r.message);
    setTestCode(r.data.testCode ?? "");
    setWait(r.data.resendIn);
    setNote("A new code is on its way.");
    input.current?.focus();
  };

  if (!/^[6-9]\d{9}$/.test(phone)) {
    return (
      <FlowScreen step={1} onBack={() => router.back()} footer={<Btn label="Enter mobile number" onPress={() => router.replace("/auth/phone")} />}>
        <FlowTitle title="Let us start again" body="We could not tell which number the code was sent to." />
      </FlowScreen>
    );
  }

  return (
    <FlowScreen
      step={1}
      onBack={() => router.back()}
      footer={
        <>
          {busy ? <ActivityIndicator color={C.action} style={{ minHeight: 50 }} /> : <Btn label="Verify" trailing="arrow" disabled={code.length !== LENGTH} onPress={() => void verify(code)} />}
          {wait > 0 ? (
            <Txt size={14} color={C.mute} style={{ textAlign: "center", minHeight: 44, textAlignVertical: "center", paddingTop: 12 }}>
              {`Resend code in ${wait}s`}
            </Txt>
          ) : (
            <TextLink label="Resend code" onPress={() => void resend()} />
          )}
        </>
      }
    >
      <FlowTitle title="Enter the 6-digit code" body={`Sent by SMS to +91 ${phone.slice(0, 5)} ${phone.slice(5)}. It works for 5 minutes.`} />
      <TextLink label="Change number" onPress={() => router.back()} />

      <Pressable accessibilityLabel="Code boxes" onPress={() => input.current?.focus()} style={{ flexDirection: "row", gap: 8, justifyContent: "center" }}>
        {Array.from({ length: LENGTH }, (_, i) => (
          <View key={i} style={{ width: 46, height: 56, borderRadius: R.md, borderWidth: 2, borderColor: error ? C.red : i === code.length ? C.royal : C.line, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
            <Txt size={24} weight="heavy">
              {code[i] ?? ""}
            </Txt>
          </View>
        ))}
        {/* One real field, laid over the boxes, so the keyboard, paste and SMS autofill all work. */}
        <TextInput
          ref={input}
          accessibilityLabel="6-digit code"
          value={code}
          onChangeText={typed}
          keyboardType="number-pad"
          inputMode="numeric"
          autoComplete="sms-otp"
          textContentType="oneTimeCode"
          autoFocus
          maxLength={LENGTH}
          caretHidden
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.02, color: "transparent", fontSize: 1 }}
        />
      </Pressable>

      {error ? (
        <Txt size={13.500} weight="semibold" color={C.red} style={{ textAlign: "center" }} accessibilityLiveRegion="polite">
          {error}
        </Txt>
      ) : note ? (
        <Txt size={13.500} weight="semibold" color={C.verifiedInk} style={{ textAlign: "center" }}>
          {note}
        </Txt>
      ) : null}

      {testCode ? (
        <View accessibilityLabel="Test mode" style={{ gap: 8, padding: 12, borderRadius: R.md, backgroundColor: C.amberSoft, borderWidth: 1, borderColor: "#fde68a" }}>
          <Txt size={13} weight="bold" color={C.amberInk}>
            Test mode: SMS is not connected yet
          </Txt>
          <Txt size={13} color={C.amberInk}>
            {`No SMS was sent. Your code is ${testCode}.`}
          </Txt>
          <Btn small kind="ghost" label="Fill the code" onPress={() => typed(testCode)} />
        </View>
      ) : null}
    </FlowScreen>
  );
}
