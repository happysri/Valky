import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, TextInput, View } from "react-native";
import { areaPoint } from "@core/areas";
import { formatKm, mapsPlaceUrl, straightKm } from "@core/geo";
import { PRINT_MAX_RATE, cityPlaces } from "@core/places";
import { basicReview, isResumeEmpty, splitList } from "@core/review";
import type { Resume } from "@core/types";
import { DocThumb, PrinterArt } from "@/art";
import { useDay } from "@/data";
import { mergePack, pickResumePdf, sharePdfBytes, type OwnPdf } from "@/ownpdf";
import { packHtml, resumeHtml } from "@/resumehtml";
import { useStore } from "@/store";
import { C, R } from "@/theme";
import { Btn, Card, DataNote, Icon, Pill, Screen, SectionTitle, Txt, styles } from "@/ui";

const TABS = ["Edit", "ATS Fixes", "Templates", "Print Pack"] as const;
type Tab = (typeof TABS)[number];

/** Picked for this session only: an ID photo is never written to the phone's app storage. */

async function sharePdf(html: string, title: string) {
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: title, UTI: "com.adobe.pdf" });
  return uri;
}

export default function ResumeStudio() {
  const [tab, setTab] = useState<Tab>("Print Pack");
  const { state, set } = useStore();
  const resume = state.resume;
  const edit = (patch: Partial<Resume>) => set({ resume: { ...resume, ...patch } });

  return (
    <Screen title="Resume Studio" subtitle={tab === "Print Pack" ? "Print-ready bundle" : tab === "ATS Fixes" ? "What to fix first" : tab === "Templates" ? "ATS-friendly layout" : "Your details"}>
      <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: "#e9edf5", borderRadius: R.pill, padding: 3 }}>
        {TABS.map((t) => (
          <Pressable key={t} accessibilityRole="tab" accessibilityState={{ selected: tab === t }} onPress={() => setTab(t)} style={{ flex: 1, minHeight: 38, alignItems: "center", justifyContent: "center", borderRadius: R.pill, backgroundColor: tab === t ? C.royal : "transparent" }}>
            <Txt size={13} weight="semibold" color={tab === t ? "#fff" : C.body}>
              {t}
            </Txt>
          </Pressable>
        ))}
      </View>
      {tab === "Edit" ? <EditTab resume={resume} edit={edit} /> : null}
      {tab === "ATS Fixes" ? <FixesTab resume={resume} onEdit={() => setTab("Edit")} /> : null}
      {tab === "Templates" ? <TemplateTab resume={resume} onEdit={() => setTab("Edit")} /> : null}
      {tab === "Print Pack" ? <PackTab resume={resume} onEdit={() => setTab("Edit")} /> : null}
    </Screen>
  );
}

/* ---------- Edit ---------- */

function Field({ label, value, onChange, multiline, hint, keyboard }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean; hint?: string; keyboard?: "email-address" | "phone-pad" }) {
  return (
    <View style={{ gap: 4 }}>
      <Txt size={13} weight="semibold" color={C.body}>
        {label}
      </Txt>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} multiline={multiline} keyboardType={keyboard} autoCapitalize={keyboard === "email-address" ? "none" : undefined} placeholder={hint} placeholderTextColor="#94a3b8" style={[styles.input, multiline && { minHeight: 84, textAlignVertical: "top" }]} />
    </View>
  );
}

function EditTab({ resume, edit }: { resume: Resume; edit: (p: Partial<Resume>) => void }) {
  const edu = resume.education[0] ?? { degree: "", school: "", year: "", score: "" };
  const proj = resume.projects[0] ?? { title: "", description: "" };
  const setEdu = (p: Partial<typeof edu>) => edit({ education: [{ ...edu, ...p }, ...resume.education.slice(1)] });
  const setProj = (p: Partial<typeof proj>) => edit({ projects: [{ ...proj, ...p }, ...resume.projects.slice(1)] });
  return (
    <>
      <Card style={{ gap: 10 }}>
        <Field label="Full name" value={resume.name} onChange={(v) => edit({ name: v })} hint="As on your certificates" />
        <Field label="Headline" value={resume.headline} onChange={(v) => edit({ headline: v })} hint="B.Tech CSE graduate · Java and SQL" />
        <Field label="Mobile number" value={resume.phone} onChange={(v) => edit({ phone: v })} keyboard="phone-pad" />
        <Field label="Email" value={resume.email} onChange={(v) => edit({ email: v })} keyboard="email-address" />
        <Field label="City" value={resume.city} onChange={(v) => edit({ city: v })} hint="Hyderabad" />
      </Card>
      <Card style={{ gap: 10 }}>
        <Field label="Skills (comma separated)" value={resume.skills} onChange={(v) => edit({ skills: v })} hint="Java, SQL, HTML, Communication" />
        <Field label="Summary" value={resume.summary} onChange={(v) => edit({ summary: v })} multiline hint="Two or three lines: who you are, your strongest skills, the role you want." />
      </Card>
      <Card style={{ gap: 10 }}>
        <Txt size={15} weight="bold">
          Education
        </Txt>
        <Field label="Degree" value={edu.degree} onChange={(v) => setEdu({ degree: v })} hint="B.Tech, Computer Science" />
        <Field label="College" value={edu.school} onChange={(v) => setEdu({ school: v })} />
        <Field label="Passing year" value={edu.year} onChange={(v) => setEdu({ year: v })} />
        <Field label="Score" value={edu.score} onChange={(v) => setEdu({ score: v })} hint="8.1 CGPA" />
      </Card>
      <Card style={{ gap: 10 }}>
        <Txt size={15} weight="bold">
          Project
        </Txt>
        <Field label="Title" value={proj.title} onChange={(v) => setProj({ title: v })} hint="Library Management System" />
        <Field label="What you built" value={proj.description} onChange={(v) => setProj({ description: v })} multiline hint="What it does, the tools you used, your part, and one result." />
      </Card>
      <DataNote where="device">Your resume is saved on this phone as you type. Nothing is uploaded.</DataNote>
    </>
  );
}

/* ---------- ATS Fixes ---------- */

function NeedsResume({ onEdit }: { onEdit: () => void }) {
  return (
    <Card style={{ gap: 10, alignItems: "center", paddingVertical: 22 }}>
      <Icon name="file" size={30} color={C.mute} />
      <Txt size={16} weight="bold">
        Add your resume
      </Txt>
      <Txt size={14} color={C.body} style={{ textAlign: "center" }}>
        Fill in your name, skills and education first.
      </Txt>
      <Btn kind="accent" label="Open the Edit tab" onPress={onEdit} />
    </Card>
  );
}

function FixesTab({ resume, onEdit }: { resume: Resume; onEdit: () => void }) {
  if (isResumeEmpty(resume)) return <NeedsResume onEdit={onEdit} />;
  const review = basicReview(resume, null);
  return (
    <>
      <Card style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
        <View style={{ width: 68, height: 68, borderRadius: 34, borderWidth: 6, borderColor: review.score >= 70 ? C.verified : C.amber, alignItems: "center", justifyContent: "center" }}>
          <Txt size={21} weight="heavy">
            {review.score}
          </Txt>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Txt size={16} weight="bold">
            ATS readiness
          </Txt>
          <Txt size={13.500} color={C.body}>
            {review.verdict}
          </Txt>
        </View>
      </Card>
      {review.fixes.map((f) => (
        <Card key={f.title} style={{ gap: 5 }}>
          <Pill tone={f.priority === "high" ? "red" : f.priority === "medium" ? "amber" : "grey"} label={f.priority === "high" ? "Fix first" : f.priority === "medium" ? "Worth fixing" : "Polish"} />
          <Txt size={15.500} weight="bold">
            {f.title}
          </Txt>
          <Txt size={13.500} color={C.body}>
            {f.detail}
          </Txt>
        </Card>
      ))}
      {review.strengths.length ? (
        <Card tone="green" style={{ gap: 5 }}>
          <Txt size={15} weight="bold" color={C.verifiedInk}>
            Already good
          </Txt>
          {review.strengths.map((s) => (
            <Txt key={s} size={13.500} color={C.body}>
              • {s}
            </Txt>
          ))}
        </Card>
      ) : null}
      <DataNote where="device">These are the built-in Valky checks, worked out on this phone. They send nothing.</DataNote>
    </>
  );
}

/* ---------- Templates ---------- */

function TemplateTab({ resume, onEdit }: { resume: Resume; onEdit: () => void }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  if (isResumeEmpty(resume)) return <NeedsResume onEdit={onEdit} />;
  const download = async () => {
    setBusy(true);
    setNote(null);
    try {
      await sharePdf(resumeHtml(resume), "Your resume");
    } catch {
      setNote("Could not build the PDF on this phone.");
    }
    setBusy(false);
  };
  const edu = resume.education[0];
  return (
    <>
      <Card style={{ gap: 6, padding: 18 }}>
        <Pill tone="blue" label="Classic · single column · ATS-friendly" />
        <Txt size={21} weight="heavy" style={{ marginTop: 6 }}>
          {resume.name || "Your Name"}
        </Txt>
        {resume.headline ? <Txt size={13.500} color={C.body}>{resume.headline}</Txt> : null}
        <Txt size={13} color={C.mute}>
          {[resume.phone, resume.email, resume.city].filter(Boolean).join(" | ")}
        </Txt>
        {resume.summary ? <Block title="Summary" lines={[resume.summary]} /> : null}
        {splitList(resume.skills).length ? <Block title="Skills" lines={[splitList(resume.skills).join(" · ")]} /> : null}
        {edu?.degree ? <Block title="Education" lines={[`${edu.degree}${edu.school ? `, ${edu.school}` : ""}`, [edu.year, edu.score].filter(Boolean).join(" · ")]} /> : null}
        {resume.projects[0]?.title ? <Block title="Projects" lines={[resume.projects[0].title, resume.projects[0].description]} /> : null}
      </Card>
      {note ? <Txt size={13.500} weight="semibold" color={C.red}>{note}</Txt> : null}
      {busy ? <ActivityIndicator color={C.action} /> : <Btn icon="download" label="Download PDF" onPress={() => void download()} />}
      <DataNote where="device">The PDF is built on this phone. The file is never uploaded.</DataNote>
    </>
  );
}

function Block({ title, lines }: { title: string; lines: string[] }) {
  return (
    <View style={{ marginTop: 8 }}>
      <Txt size={13} weight="bold" color={C.body} style={{ letterSpacing: 1.200, textTransform: "uppercase", borderBottomWidth: 1, borderBottomColor: C.line, paddingBottom: 2, marginBottom: 4 }}>
        {title}
      </Txt>
      {lines.filter(Boolean).map((l, i) => (
        <Txt key={i} size={13.500} color={C.ink}>
          {l}
        </Txt>
      ))}
    </View>
  );
}

/* ---------- Print Pack ---------- */

function PackTab({ resume, onEdit }: { resume: Resume; onEdit: () => void }) {
  const { state } = useStore();
  const day = useDay();
  // Held in memory only while this screen is open: the ID photo is never written to storage.
  const [picked, setPicked] = useState<{ id: string | null; photo: string | null }>({ id: null, photo: null });
  // A resume the student already has as a PDF, used in place of the one typed here. Memory only.
  const [own, setOwn] = useState<OwnPdf | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const hasResume = own !== null || !isResumeEmpty(resume);
  const pages = (own ? own.pages : hasResume ? 1 : 0) + (picked.id ? 1 : 0) + (picked.photo ? 1 : 0);

  const pickOwn = async () => {
    setNote(null);
    const res = await pickResumePdf();
    if (!res) return;
    if ("error" in res) return setNote({ ok: false, text: res.error });
    setOwn(res);
  };

  const pick = async (slot: "id" | "photo") => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], base64: true, quality: 0.7 });
    const a = res.canceled ? null : res.assets[0];
    if (!a?.base64) return;
    const uri = `data:${a.mimeType ?? "image/jpeg"};base64,${a.base64}`;
    setPicked((p) => ({ ...p, [slot]: uri }));
  };
  const build = async () => {
    setBusy(true);
    setNote(null);
    try {
      if (own) await sharePdfBytes(await mergePack(own, picked.id, picked.photo), "Valky_Print_Pack.pdf");
      else await sharePdf(packHtml(resume, picked.id, picked.photo), "Gate Print Pack");
      setNote({ ok: true, text: `Pack ready: ${pages} ${pages === 1 ? "page" : "pages"}. Send it to the print shop from the share sheet.` });
    } catch {
      setNote({ ok: false, text: "Could not build the pack on this phone. Try smaller photos." });
    }
    setBusy(false);
  };

  // Nearest listed shop at ₹2 a page or less, measured from the first drive or the student's area.
  const from = day.drives[0] ?? (state.home ? areaPoint(state.home) : null);
  const shop = from
    ? cityPlaces().filter((p) => p.kind === "print" && p.price <= PRINT_MAX_RATE).map((p) => ({ p, km: straightKm(from, p) })).sort((a, b) => a.km - b.km)[0]
    : null;

  const fileName = (resume.name.trim().split(/\s+/)[0] || "My").replace(/[^A-Za-z0-9]/g, "") || "My";
  const slots = [
    { key: "resume" as const, title: own ? `1. ${own.name}` : hasResume ? `1. ${fileName}_Resume_ATS.pdf` : "1. Resume", sub: own ? `Your own PDF • ${own.pages} ${own.pages === 1 ? "page" : "pages"}` : hasResume ? "Resume" : "Add in the Edit tab", filled: hasResume, uri: null as string | null },
    { key: "id" as const, title: picked.id ? "2. Photo_ID.jpg" : "2. Photo ID", sub: picked.id ? "Photo ID • tap to change" : "Tap to add", filled: Boolean(picked.id), uri: picked.id },
    { key: "photo" as const, title: picked.photo ? "3. Passport_Photo.jpg" : "3. Passport Photo", sub: picked.photo ? "2x Passport Photo" : "Tap to add", filled: Boolean(picked.photo), uri: picked.photo },
  ];

  return (
    <>
      <LinearGradient colors={["#ffecd0", "#ffdcb5"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: R.xl, paddingLeft: 16, flexDirection: "row", alignItems: "center", overflow: "hidden" }}>
        <View style={{ flex: 1, paddingVertical: 14, gap: 3 }}>
          <Txt size={22} weight="heavy">
            1-Click Gate Print Pack
          </Txt>
          <Txt size={13.500} color={C.body}>
            Merged Resume + ID + Photo
          </Txt>
        </View>
        <PrinterArt width={128} height={98} />
      </LinearGradient>

      <View style={{ borderWidth: 1.500, borderStyle: "dashed", borderColor: "#c9d2e6", borderRadius: R.lg, padding: 12, gap: 12, backgroundColor: C.white }}>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
          <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: C.mist, alignItems: "center", justifyContent: "center" }}>
            <Icon name="check" size={19} color={pages ? C.verified : C.mute} stroke={2.400} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt size={15} weight="bold">
              Merged Print-Ready PDF ({pages} {pages === 1 ? "Page" : "Pages"})
            </Txt>
            <Txt size={13} color={C.body}>
              Three files become one print-ready PDF.
            </Txt>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {slots.map((s) => (
            <Pressable key={s.key} accessibilityRole="button" accessibilityLabel={`${s.title}: ${s.sub}`} onPress={() => (s.key === "resume" ? onEdit() : void pick(s.key))} style={{ flex: 1, gap: 5, opacity: s.filled ? 1 : 0.62 }}>
              <View style={{ aspectRatio: 1, borderRadius: 12, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>{s.uri ? <Image source={{ uri: s.uri }} style={{ width: "100%", height: "100%" }} /> : <DocThumb kind={s.key} size={96} />}</View>
              <Txt size={13} weight="semibold">
                {s.title}
              </Txt>
              <Txt size={13} color={C.body}>
                {s.sub}
              </Txt>
            </Pressable>
          ))}
        </View>
        {own ? (
          <Btn small kind="ghost" label="Use the resume typed in Valky instead" onPress={() => setOwn(null)} />
        ) : (
          <Btn small kind="ghost" icon="file" label="Use my own resume PDF" onPress={() => void pickOwn()} />
        )}
        {note ? (
          <Txt size={13.500} weight="semibold" color={note.ok ? C.verifiedInk : C.red}>
            {note.text}
          </Txt>
        ) : null}
        {busy ? <ActivityIndicator color={C.action} /> : <Btn label="Generate Print Pack PDF" trailing="arrow" disabled={!hasResume} onPress={() => void build()} />}
      </View>
      <DataNote where="device">Your resume, ID and photo are merged on this phone. They are never uploaded, no AI reads them, and the ID photo is not kept after you close the app. For Aadhaar, use the masked version that shows only the last 4 digits.</DataNote>

      <SectionTitle>{`Nearest ₹${PRINT_MAX_RATE}/Page Print Shop`}</SectionTitle>
      {shop ? (
        <Card style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.mist, alignItems: "center", justifyContent: "center" }}>
            <Icon name="pin" color={C.body} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Txt size={15} weight="bold">
              {shop.p.name} • {formatKm(shop.km)} away • ₹{shop.p.price}/pg
            </Txt>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <Pill tone="grey" label={shop.p.hours} />
              <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(mapsPlaceUrl(shop.p))} style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 32 }}>
                <Icon name="navigate" size={15} color={C.royal} />
                <Txt size={13.500} weight="bold" color={C.royal}>
                  Navigate
                </Txt>
              </Pressable>
            </View>
            <Txt size={13} color={C.mute}>
              Sample listing: call ahead to confirm hours.
            </Txt>
          </View>
        </Card>
      ) : (
        <Card>
          <Txt size={14} color={C.body}>
            Set your area in Profile, or add a drive to My Day, to see the nearest print shop.
          </Txt>
        </Card>
      )}
    </>
  );
}
