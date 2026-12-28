import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from "react-native";
import { areaNames, areaPoint, findArea } from "@core/areas";
import { driveKey, type ExternalDrive } from "@core/external";
import { asksForFee, basicExtract, isoDay, type Extracted } from "@core/extract";
import { PasteArt } from "@/art";
import { api, hasServer } from "@/api";
import { useStore } from "@/store";
import { C, R } from "@/theme";
import { Btn, Card, Chip, DataNote, Icon, Screen, SectionTitle, Txt, styles, useTe } from "@/ui";

type Form = { company: string; role: string; date: string; start: string; end: string; near: string; landmark: string; skills: string; days: number; roleType: ExternalDrive["roleType"] };
type Analyzed = { item: Extracted; fee: boolean; isWalkin: boolean; source: "gemini" | "basic"; cached?: boolean; limit?: { reached?: boolean } | null };
type Poster = { type: "image/jpeg" | "image/png" | "image/webp"; data: string; name: string };

const addHours = (hhmm: string, h: number) => `${String(Math.min(23, Number(hhmm.slice(0, 2)) + h)).padStart(2, "0")}:${hhmm.slice(3)}`;

export default function PasteDrive() {
  const te = useTe();
  const router = useRouter();
  const { state, set } = useStore();
  const [text, setText] = useState("");
  const [poster, setPoster] = useState<Poster | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [reader, setReader] = useState<string>("");
  const [fee, setFee] = useState(false);
  /** Fields the reader could not find in the post; the form shows a placeholder for each. */
  const [missing, setMissing] = useState<string[]>([]);
  const [done, setDone] = useState<{ note: string } | null>(null);
  const edit = (patch: Partial<Form>) => setForm((f) => (f ? { ...f, ...patch } : f));

  const pickPoster = async () => {
    setError(null);
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], base64: true, quality: 0.6 });
    const a = res.canceled ? null : res.assets[0];
    if (!a?.base64) return;
    const type = a.mimeType === "image/png" ? "image/png" : a.mimeType === "image/webp" ? "image/webp" : "image/jpeg";
    if (a.base64.length > 4_000_000) return setError("That image is over 3 MB. Take a screenshot of the poster and upload that instead.");
    setPoster({ type, data: a.base64, name: a.fileName ?? "Poster" });
  };

  const extract = async () => {
    const body = text.trim();
    setError(null);
    setDone(null);
    if (body.length < 20 && !poster) return setError("Paste the walk-in message or attach the poster.");
    // The fee check runs on the phone first, before anything is sent anywhere.
    const feeHere = body.length > 0 && asksForFee(body);
    setBusy(true);
    let item: Extracted = body ? basicExtract(body, new Date()) : {};
    let how = "Read by Valky's built-in reader, so check every field.";
    let feeFound = feeHere;
    if (hasServer && !feeHere) {
      const r = await api<Analyzed>("/api/analyze", { method: "POST", body: { text: body || undefined, image: poster ? { type: poster.type, data: poster.data } : undefined }, timeoutMs: 30000 });
      if (r.ok) {
        item = { ...item, ...r.data.item };
        feeFound = feeFound || r.data.fee;
        how = r.data.source === "gemini" ? (r.data.cached ? "Read by AI earlier; answered from Valky's records." : "Read by AI.") : r.data.limit?.reached ? "You have used today's 5 AI reads, so the built-in reader was used. AI reads reset at midnight." : how;
      } else if (!body) {
        setBusy(false);
        return setError(r.code === "daily_limit" ? "You have used today's 5 AI reads. Paste the text of the post instead." : `${r.message} A poster needs the internet to be read; paste the text instead.`);
      }
    } else if (!body) {
      setBusy(false);
      return setError("A poster needs the internet to be read. Paste the text of the post instead.");
    }
    setBusy(false);
    setFee(feeFound);
    setReader(how);
    setMissing([!item.company && "company", !item.role && "role", !item.date && "date", !item.startTime && "start time", !(item.area || findArea(body)) && "area"].filter((x): x is string => Boolean(x)));
    setForm({
      company: item.company ?? "",
      role: item.role ?? "",
      date: item.date ?? isoDay(new Date()),
      start: item.startTime ?? "10:00",
      end: item.endTime ?? "",
      near: (item.area && (areaPoint(item.area) ? item.area : findArea(item.area))) || findArea(body) || "",
      landmark: item.landmark ?? "",
      skills: (item.skills ?? []).join(", "),
      days: item.days ?? 1,
      roleType: item.roleType ?? "it",
    });
  };

  const add = async () => {
    if (!form) return;
    setError(null);
    if (!form.company.trim() || !form.role.trim()) return setError("Add the company and the role.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) return setError("Write the date as YYYY-MM-DD, for example 2026-12-24.");
    if (form.date < isoDay(new Date()) && form.days === 1) return setError("That date has passed. Check the post for the right date.");
    if (!/^\d{2}:\d{2}$/.test(form.start)) return setError("Write the start time as HH:MM, for example 10:00.");
    const end = /^\d{2}:\d{2}$/.test(form.end) ? form.end : addHours(form.start, 4);
    if (end <= form.start) return setError("The end time must be after the start time.");
    const centre = areaPoint(form.near);
    if (!centre) return setError("Pick the nearest area so Valky can estimate your route.");
    const drive: ExternalDrive = {
      id: `x-${Date.now().toString(36)}`,
      company: form.company.trim().slice(0, 120),
      role: form.role.trim().slice(0, 160),
      date: form.date,
      days: form.days,
      start: form.start,
      end,
      area: form.near,
      near: form.near,
      lat: centre.lat,
      lng: centre.lng,
      landmark: form.landmark.trim().slice(0, 200),
      venue: "",
      skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 12),
      roleType: form.roleType,
      addedAt: new Date().toISOString(),
      city: "Hyderabad",
      shared: "local",
    };
    const earlier = state.external.find((x) => driveKey(x) === driveKey(drive));
    if (earlier) drive.id = earlier.id;
    set({ external: [drive, ...state.external.filter((x) => x.id !== drive.id)].slice(0, 20), saved: [...new Set([...state.saved, drive.id])] });
    let note = "Added to My Day on this phone.";
    if (state.user && hasServer) {
      const r = await api<{ ok: boolean; status: string }>("/api/community", {
        method: "POST",
        body: { text: text.trim() || undefined, item: { company: drive.company, role: drive.role, date: drive.date, area: drive.area, landmark: drive.landmark || undefined, startTime: drive.start, endTime: drive.end, skills: drive.skills, roleType: drive.roleType, city: drive.city } },
      });
      note = r.ok ? (r.data.status === "duplicate" ? "Added to My Day. Valky already has this drive, so no credit this time." : "Added to My Day and sent to Valky for review. You earn +1 free resume credit once it is approved.") : `Added to My Day on this phone. ${r.message}`;
    } else if (hasServer) {
      note = "Added to My Day on this phone. Sign in from Profile to send drives to Valky and earn +1 credit when they are approved.";
    }
    setForm(null);
    setText("");
    setPoster(null);
    setDone({ note });
  };

  return (
    <Screen title="Paste Drive" subtitle="Convert any forward into a route & plan">
      <LinearGradient colors={["#ffe9c9", "#ffd9b0"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: R.xl, overflow: "hidden" }}>
        <View style={{ alignItems: "center", paddingTop: 10 }}>
          <PasteArt width={310} height={116} />
        </View>
        <View style={{ backgroundColor: "#fff8ec", padding: 12, alignItems: "center", gap: 2 }}>
          <Txt size={16} weight="bold" style={{ textAlign: "center" }}>
            Paste WhatsApp or Telegram Forwards
          </Txt>
          <Txt size={13} color={C.body} style={{ textAlign: "center" }}>
            {hasServer ? "AI instantly extracts route, timings & prep" : "Valky instantly extracts route, timings & prep"}
          </Txt>
        </View>
      </LinearGradient>

      {done ? (
        <Card tone="green" style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <Icon name="check" color={C.verifiedInk} stroke={2.600} />
            <Txt size={15} weight="bold" color={C.verifiedInk} style={{ flex: 1 }}>
              Drive added
            </Txt>
          </View>
          <Txt size={14} color={C.body}>
            {done.note}
          </Txt>
          <Btn label="Open My Day" trailing="arrow" onPress={() => router.push("/plan")} />
        </Card>
      ) : null}

      {!form ? (
        <View style={{ borderWidth: 1.500, borderStyle: "dashed", borderColor: "#aab8ee", borderRadius: R.lg, padding: 12, gap: 10, backgroundColor: C.white }}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <Icon name="chat" size={18} />
            <Txt size={14.500} weight="bold">
              Paste Forwarded Message / Post Here
            </Txt>
          </View>
          <TextInput
            accessibilityLabel="Walk-in message"
            value={text}
            onChangeText={setText}
            multiline
            placeholder={te("Paste the full message here, with the company, role, date, time and venue.")}
            placeholderTextColor={C.mute}
            style={[styles.input, { minHeight: 110, textAlignVertical: "top" }]}
          />
          <Pressable accessibilityRole="button" onPress={() => (poster ? setPoster(null) : void pickPoster())} style={[styles.input, { flexDirection: "row", alignItems: "center", gap: 8, borderStyle: "dashed", minHeight: 44 }]}>
            <Icon name={poster ? "x" : "image"} size={18} color={C.body} />
            <Txt size={14} weight="medium" color={C.body} style={{ flex: 1 }}>
              {poster ? `${poster.name} attached · tap to remove` : "Upload Poster / Screenshot"}
            </Txt>
          </Pressable>
          {error ? (
            <Txt size={13.500} weight="semibold" color={C.red}>
              {error}
            </Txt>
          ) : null}
          {busy ? (
            <View accessibilityRole="progressbar" style={{ alignItems: "center", gap: 6, paddingVertical: 6 }}>
              <ActivityIndicator color={C.action} />
              <Txt size={13} color={C.body}>
                Reading the post… this can take up to 30 seconds.
              </Txt>
            </View>
          ) : <Btn icon="sparkle" label="Extract Route, Fares & Prep" trailing="arrow" onPress={() => void extract()} />}
        </View>
      ) : null}

      {form ? (
        <>
          <SectionTitle>Instant Safety & Fee Check</SectionTitle>
          {fee ? (
            <Card style={{ gap: 6, backgroundColor: C.redSoft, borderColor: "#fecaca" }}>
              <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                <Icon name="warn" color={C.red} />
                <Txt size={15} weight="bold" color={C.red} style={{ flex: 1 }}>
                  This post asks for money
                </Txt>
              </View>
              <Txt size={13.500} color={C.body}>
                Genuine walk-ins never charge a registration fee, deposit or training fee. Valky will not add it to your day or show it to other students.
              </Txt>
              <Btn small kind="ghost" label="Paste a different post" onPress={() => setForm(null)} />
            </Card>
          ) : (
            <>
              <Card tone="amber" style={{ gap: 4 }}>
                <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                  <Icon name="warn" color={C.amberInk} />
                  <Txt size={15} weight="bold" color={C.amberInk} style={{ flex: 1 }}>
                    No fee wording found • Not verified
                  </Txt>
                </View>
                <Txt size={13.500} color={C.body}>
                  Valky has not checked this post with the company. Confirm the date and venue with them before you travel. {reader}
                </Txt>
              </Card>
              {missing.length ? (
                <Card tone="amber" style={{ gap: 4 }}>
                  <Txt size={15} weight="bold" color={C.amberInk}>
                    Not found in the post: {missing.join(", ")}
                  </Txt>
                  <Txt size={13.500} color={C.body}>
                    {missing.includes("date") || missing.includes("start time") ? "The date or time shown below is a placeholder, not from the post. " : ""}Fill these in from the original message before you add the drive.
                  </Txt>
                </Card>
              ) : null}
              {/^\d{4}-\d{2}-\d{2}$/.test(form.date) && form.date < isoDay(new Date()) ? (
                <Card tone="amber" style={{ gap: 4 }}>
                  <Txt size={15} weight="bold" color={C.amberInk}>
                    This drive may be over
                  </Txt>
                  <Txt size={13.500} color={C.body}>
                    The date in the post has passed. Check the post, or correct the date below if Valky read it wrong.
                  </Txt>
                </Card>
              ) : null}
              <Card style={{ gap: 10 }}>
                <Field label="Company" value={form.company} onChange={(v) => edit({ company: v })} />
                <Field label="Role" value={form.role} onChange={(v) => edit({ role: v })} />
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Field flex label="Date (YYYY-MM-DD)" value={form.date} onChange={(v) => edit({ date: v })} />
                  <Field flex label="Starts (HH:MM)" value={form.start} onChange={(v) => edit({ start: v })} />
                </View>
                <Field label="Landmark" value={form.landmark} onChange={(v) => edit({ landmark: v })} />
                <Txt size={13} weight="semibold" color={C.body}>
                  Nearest area{form.near ? `: ${form.near}` : ""}
                </Txt>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {areaNames().map((a) => (
                    <Chip key={a} label={a} active={form.near === a} onPress={() => edit({ near: a })} />
                  ))}
                </ScrollView>
                {error ? (
                  <Txt size={13.500} weight="semibold" color={C.red}>
                    {error}
                  </Txt>
                ) : null}
                <Btn icon="plus" label="Add to My Day" onPress={() => void add()} />
                <Btn small kind="ghost" label="Start again" onPress={() => setForm(null)} />
              </Card>
            </>
          )}
        </>
      ) : null}

      <DataNote where="device">The fee check and the built-in reader run on this phone. They read typed text only: a fee printed inside a poster image is caught only when the cloud AI reads the poster.</DataNote>
      {hasServer ? <DataNote where="cloud">Tapping Extract sends the pasted text or poster over the internet to Google Gemini to be read, so paste only the job post, never personal chats. Up to 5 AI reads a day.</DataNote> : null}
    </Screen>
  );
}

function Field({ label, value, onChange, flex }: { label: string; value: string; onChange: (v: string) => void; flex?: boolean }) {
  return (
    <View style={{ gap: 4, flex: flex ? 1 : undefined }}>
      <Txt size={13} weight="semibold" color={C.body}>
        {label}
      </Txt>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} style={styles.input} placeholderTextColor={C.mute} />
    </View>
  );
}
