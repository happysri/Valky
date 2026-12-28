import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Switch, TextInput, View } from "react-native";
import { areaNames } from "@core/areas";
import { FEATURED_AREAS } from "@core/city";
import { STREAMS } from "@core/streams";
import { useRouter } from "expo-router";
import { displayIdentity } from "@core/identity";
import { api, hasServer } from "@/api";
import { useStore, type Stored } from "@/store";
import { C } from "@/theme";
import { Btn, Card, Chip, Icon, Pill, SectionTitle, TabScreen, Txt, styles, LangSwitch, useTe } from "@/ui";

type Me = { user: { email: string; name: string | null; isAdmin: boolean }; credits: number };

export default function Profile() {
  const te = useTe();
  const { state, set, reset } = useStore();
  const router = useRouter();
  const [allAreas, setAllAreas] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const areas = allAreas ? areaNames() : [...new Set([...(state.home ? [state.home] : []), ...FEATURED_AREAS.hyd])];

  // Credits can change on the server (a referral, an approved drive), so they are read again on opening.
  const signedIn = Boolean(state.user);
  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    void api<Me>("/api/me").then((r) => {
      if (!alive) return;
      if (r.ok) set({ user: toUser(r.data) });
      else if (r.status === 401) set({ user: null });
    });
    return () => {
      alive = false;
    };
  }, [signedIn, set]);

  const wipe = async () => {
    if (!confirm) return setConfirm(true);
    if (state.user) await api("/api/me", { method: "DELETE" });
    await reset();
    setConfirm(false);
  };

  return (
    <TabScreen
      header={
        <View style={{ paddingHorizontal: 16, paddingVertical: 12 }}>
          <Txt size={20} weight="heavy">
            Profile
          </Txt>
          <Txt size={13} color={C.body}>
            Four quick details so fares, drives and prep fit you
          </Txt>
        </View>
      }
    >
      <Card style={{ gap: 10 }}>
        <Txt size={13} weight="semibold" color={C.body}>
          Your name
        </Txt>
        <TextInput accessibilityLabel="Your name" value={state.name} onChangeText={(v) => set({ name: v })} placeholder={te("As on your resume")} placeholderTextColor={C.mute} style={styles.input} />
        <Txt size={13} weight="semibold" color={C.body}>
          My PG / hostel area{state.home ? `: ${state.home}` : ""}
        </Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {areas.map((a) => (
            <Chip key={a} label={a} active={state.home === a} onPress={() => set({ home: state.home === a ? "" : a })} />
          ))}
          <Chip label={allAreas ? "Fewer areas" : "More areas"} icon={allAreas ? "x" : "plus"} onPress={() => setAllAreas(!allAreas)} />
        </View>
        <Txt size={13} weight="semibold" color={C.body}>
          Looking for
        </Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {STREAMS.map((s) => (
            <Chip key={s.key} label={s.label} active={state.stream === s.key} onPress={() => set({ stream: state.stream === s.key ? "" : s.key })} />
          ))}
        </ScrollView>
      </Card>

      <SectionTitle>Account</SectionTitle>
      {state.user ? (
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Icon name="user" color={C.royal} />
            <View style={{ flex: 1 }}>
              <Txt size={15} weight="bold">
                {displayIdentity(state.user.email)}
              </Txt>
              <Txt size={13} color={C.body}>
                {state.user.credits} free resume {state.user.credits === 1 ? "credit" : "credits"}
              </Txt>
            </View>
            <Pill label="Signed in" icon="check" />
          </View>
          <Txt size={13} color={C.body}>
            A credit unlocks one premium resume design in the Valky web app. Finding drives, planning your day, the Drive Card and the standard resume PDF are free and stay free.
          </Txt>
          <Btn
            small
            kind="ghost"
            label="Sign out"
            onPress={() => {
              void api("/api/auth/logout", { method: "POST" });
              set({ user: null });
            }}
          />
        </Card>
      ) : hasServer ? (
        <>
          <Card style={{ gap: 8 }}>
            <Txt size={15} weight="bold">
              Sign in with your mobile number
            </Txt>
            <Txt size={13} color={C.body}>
              A 6-digit code by SMS. No password. Sign in to keep your credits and referrals.
            </Txt>
            <Btn label="Sign in with mobile number (OTP)" icon="phone" onPress={() => router.push("/auth/phone")} />
          </Card>
          <SignIn onDone={(user) => set({ user, consent: { granted: true, at: new Date().toISOString() } })} name={state.name} />
        </>
      ) : (
        <Card>
          <Txt size={14} color={C.body}>
            Accounts are not set up for this build. Everything you do stays on this phone.
          </Txt>
        </Card>
      )}

      <Btn kind="ghost" icon="calendar" label="My Applications" trailing="arrow" onPress={() => router.push("/tracker")} />

      <SectionTitle>Language</SectionTitle>
      <Card style={{ gap: 8 }}>
        <LangSwitch />
        <Txt size={13} color={C.body}>
          Company names, roles and venues stay as the company wrote them.
        </Txt>
      </Card>

      <SectionTitle>Alerts</SectionTitle>
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt size={15} weight="bold">
              Time-to-leave alert
            </Txt>
            <Txt size={13} color={C.body}>
              Rings 15 minutes before your leave-by time when a drive is in My Day. Set on this phone; the phone will ask to allow notifications the first time.
            </Txt>
          </View>
          <Switch accessibilityLabel="Time-to-leave alert" value={state.alerts} onValueChange={(v) => set({ alerts: v })} trackColor={{ true: C.royal, false: "#cbd5e1" }} />
        </View>
      </Card>

      <SectionTitle>Your data stays yours (DPDP Act 2023)</SectionTitle>
      <Card style={{ gap: 12 }}>
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
            <Icon name="phone" size={17} color={C.verifiedInk} />
            <Txt size={14} weight="bold" color={C.verifiedInk}>
              Stays on this phone
            </Txt>
          </View>
          <Txt size={13.500} color={C.body}>
            Your resume, the Print Pack (resume, ID and photo), the Offline Drive Card and QR code, your day plan, fares, the fee check and the built-in ATS checks.
          </Txt>
        </View>
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
            <Icon name="cloud" size={17} color={C.royalDark} />
            <Txt size={14} weight="bold" color={C.royalDark}>
              Sent to a cloud AI (only when you tap the button)
            </Txt>
          </View>
          <Txt size={13.500} color={C.body}>
            Paste Drive: the post or poster you paste goes to Google Gemini to be read. Up to 5 a day.
          </Txt>
        </View>
        <Txt size={13} color={C.mute}>
          Valky is an independent listing and planning tool. It is not a recruiter or a placement agency, and it never charges candidates to attend a drive. Confirm the date, venue and eligibility with the company before you travel. Fares and distances are estimates.
        </Txt>
        <Txt size={13} color={C.body}>
          Delete My Data removes everything on this phone{state.user ? " and your Valky account: your profile, mobile number, credits, reports and the posts you pasted" : ""}. It cannot be undone. A drive you shared that Valky already approved stays listed, without your name. A post you sent to the cloud AI was read by Google under its own terms, and Valky cannot delete it there.
        </Txt>
        <Btn kind="danger" icon="trash" label={confirm ? (state.user ? "Tap again to delete this phone's data and your account" : "Tap again to delete everything on this phone") : "Delete My Data"} onPress={() => void wipe()} />
      </Card>
    </TabScreen>
  );
}

const toUser = (me: Me): NonNullable<Stored["user"]> => ({ email: me.user.email, name: me.user.name, credits: me.credits, admin: me.user.isAdmin });

function SignIn({ onDone, name }: { onDone: (u: NonNullable<Stored["user"]>) => void; name: string }) {
  const te = useTe();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!email.trim() || password.length < 8) return setError("Enter your email or mobile number and a password of at least 8 characters.");
    if (mode === "up" && !consent) return setError("Please accept the privacy consent to create an account.");
    setBusy(true);
    const r = await api<{ ok: boolean }>(mode === "in" ? "/api/auth/login" : "/api/auth/signup", { method: "POST", body: mode === "in" ? { email: email.trim(), password } : { email: email.trim(), password, name: name.trim() || undefined, consent: true } });
    if (!r.ok) {
      setBusy(false);
      return setError(r.message);
    }
    const me = await api<Me>("/api/me");
    setBusy(false);
    if (!me.ok) return setError("Signed in, but your account could not be loaded. Please try again.");
    onDone(toUser(me.data));
  };

  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Chip label="Sign in" active={mode === "in"} onPress={() => setMode("in")} />
        <Chip label="Create account" active={mode === "up"} onPress={() => setMode("up")} />
      </View>
      <TextInput accessibilityLabel="Email or mobile number" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="98765 43210 or you@example.com" placeholderTextColor={C.mute} style={styles.input} />
      <TextInput accessibilityLabel="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder={te("Password (8 or more characters)")} placeholderTextColor={C.mute} style={styles.input} />
      {mode === "up" ? (
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: consent }} onPress={() => setConsent(!consent)} style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: consent ? C.royal : "#cbd5e1", backgroundColor: consent ? C.royal : C.white, alignItems: "center", justifyContent: "center" }}>
            {consent ? <Icon name="check" size={16} color="#fff" stroke={3} /> : null}
          </View>
          <Txt size={13} color={C.body} style={{ flex: 1 }}>
            Privacy consent (DPDP Act 2023): I agree that Valky may store my profile and the drives I send for review. I can withdraw consent or delete my data at any time in Profile.
          </Txt>
        </Pressable>
      ) : null}
      {error ? (
        <Txt size={13.500} weight="semibold" color={C.red}>
          {error}
        </Txt>
      ) : null}
      {busy ? <ActivityIndicator color={C.action} /> : <Btn kind="accent" label={mode === "in" ? "Sign in" : "Create account · 1 free credit"} onPress={() => void submit()} />}
    </Card>
  );
}
