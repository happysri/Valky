import { useRouter } from "expo-router";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { areaNames } from "@core/areas";
import { FEATURED_AREAS } from "@core/city";
import { STREAMS } from "@core/streams";
import { api } from "@/api";
import { FlowScreen, FlowTitle, TextLink } from "@/flow";
import { useStore } from "@/store";
import { C } from "@/theme";
import { Btn, Chip, Pill, Txt, styles, useTe } from "@/ui";

/** Step 3: three details that make fares, drive picks and the drive card personal. All can be changed later in Profile. */
export default function Setup() {
  const te = useTe();
  const router = useRouter();
  const { state, set } = useStore();
  const [name, setName] = useState(state.name);
  const [home, setHome] = useState(state.home);
  const [stream, setStream] = useState(state.stream);
  const [all, setAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const areas = all ? areaNames() : [...new Set([...(home ? [home] : []), ...FEATURED_AREAS.hyd])];

  const save = (skip: boolean) => {
    const clean = name.replace(/\s+/g, " ").trim();
    // Letters of any script, spaces and . ' - only. Written without \p{L}, which older phone engines do not support.
    if (!skip && clean && (clean.length < 2 || /[0-9!-&(-,/:-@[-`{-~]/.test(clean))) return setError("Use letters only for your name, 2 to 60 characters.");
    if (!skip && !home) return setError("Pick your PG or hostel area so Valky can work out fares and when to leave.");
    const next = skip ? {} : { name: clean, home, stream, resume: { ...state.resume, name: state.resume.name || clean } };
    set(next);
    // Signed in: the name and area go to the account too. A failure here never blocks setup.
    if (!skip && state.user) void api("/api/me", { method: "PUT", body: { resume: { ...state.resume, name: state.resume.name || clean }, saved: state.saved, statuses: {}, areas: home ? [home] : [] } });
    router.push("/start/guide");
  };

  return (
    <FlowScreen
      step={2}
      onBack={router.canGoBack() ? () => router.back() : undefined}
      footer={
        <>
          <Btn label="Continue" trailing="arrow" onPress={() => save(false)} />
          <TextLink label="Skip for now" onPress={() => save(true)} />
        </>
      }
    >
      {state.user ? <Pill label="Mobile number verified" icon="check" /> : null}
      <FlowTitle title="Quick setup" body="Three details so fares, drive picks and your drive card fit you. You can change them any time in Profile." />

      <View style={{ gap: 8 }}>
        <Txt size={13.500} weight="semibold" color={C.body}>
          Your name
        </Txt>
        <TextInput
          accessibilityLabel="Your name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            setError(null);
          }}
          maxLength={60}
          autoCapitalize="words"
          autoComplete="name"
          placeholder={te("As on your resume")}
          placeholderTextColor={C.mute}
          style={styles.input}
        />
      </View>

      <View style={{ gap: 8 }}>
        <Txt size={13.500} weight="semibold" color={C.body}>
          {`My PG / hostel area${home ? `: ${home}` : ""}`}
        </Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {areas.map((a) => (
            <Chip
              key={a}
              label={a}
              active={home === a}
              onPress={() => {
                setHome(home === a ? "" : a);
                setError(null);
              }}
            />
          ))}
          <Chip label={all ? "Fewer areas" : "More areas"} icon={all ? "x" : "plus"} onPress={() => setAll(!all)} />
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Txt size={13.500} weight="semibold" color={C.body}>
          Looking for
        </Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {STREAMS.map((s) => (
            <Chip key={s.key} label={s.label} active={stream === s.key} onPress={() => setStream(stream === s.key ? "" : s.key)} />
          ))}
        </View>
      </View>

      {error ? (
        <Txt size={13.500} weight="semibold" color={C.red} accessibilityLiveRegion="polite">
          {error}
        </Txt>
      ) : null}
    </FlowScreen>
  );
}
