"use client";

import { activeCity, transitName } from "@/lib/city";
import Link from "next/link";
import { PasteExtras } from "./PasteExtras";
import { useMemo, useState } from "react";
import { areaPoint, areaNames, dayCost, findArea } from "@/lib/areas";
import { ROLE_TYPES, WALKINS } from "@/lib/data";
import { driveKey, NO_EXTERNALS, toWalkin, type ExternalDrive } from "@/lib/external";
import { asksForFee, basicExtract, isoDay, type Extracted } from "@/lib/extract";
import { flashcardsFor } from "@/lib/flashcards";
import { timeWindow } from "@/lib/format";
import { autoFare, bikeFare, formatKm, formatMinutes, metroFare, roadKm, travelMinutes } from "@/lib/geo";
import { EMPTY_IDS, KEYS, useStored } from "@/lib/hooks";
import { cityPlaces } from "@/lib/places";
import { EMPTY_RESUME, basicReview, isResumeEmpty } from "@/lib/review";
import type { Resume, RoleType, Walkin } from "@/lib/types";
import { useAuth } from "./Auth";
import { Icon } from "./icons";
import { EditorialIllustration } from "./EditorialIllustration";
import { DataNote, DayLabel, PageHeader, btnGhost, btnPrimary, inputCls } from "./ui";
import { Pitch } from "./WalkinExtras";

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const SPOT_KM = 2.5;

type Form = { company: string; role: string; date: string; days: number; start: string; end: string; area: string; near: string; landmark: string; skills: string; roleType: RoleType };
type Share = { tone: "ok" | "info" | "warn"; text: string };

const addHours = (hhmm: string, h: number) => {
  const [hh, mm] = hhmm.split(":").map(Number);
  return `${String(Math.min(23, hh + h)).padStart(2, "0")}:${String(hh + h > 23 ? 59 : mm).padStart(2, "0")}`;
};

function toForm(item: Extracted): Form {
  const start = item.startTime ?? "";
  return {
    company: item.company ?? "",
    role: item.role ?? "",
    date: item.date ?? "",
    days: item.days === 2 || item.days === 3 ? item.days : 1,
    start,
    end: item.endTime ?? "",
    area: item.area ?? "",
    near: findArea(`${item.area ?? ""} ${item.venue ?? ""} ${item.landmark ?? ""}`) ?? "",
    landmark: item.landmark ?? "",
    skills: (item.skills ?? []).join(", "),
    roleType: item.roleType ?? "nonit",
  };
}

/** Last day of a multi-day pasted drive as YYYY-MM-DD; undefined for a one-day drive. */
function lastDay(d: ExternalDrive) {
  if (!d.days || d.days < 2) return undefined;
  const [y, m, day] = d.date.split("-").map(Number);
  return isoDay(new Date(y, m - 1, day + d.days - 1));
}

const readFile = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

/** A sample forward dated today, from a company that does not exist. */
const sampleForward = (now: Date) =>
  `Walk-in Drive at Northwind Infotech\nRole: Junior Java Developer (Freshers 2025/2026)\nDate: ${now.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}, 10:00 AM to 1:00 PM\nVenue: Mindspace, Madhapur, Hyderabad. Near Inorbit Mall\nSkills: Java, SQL\nCarry 2 resumes and photo ID. No registration fee.`;

export function AnalyzeView() {
  const auth = useAuth();
  const [externals, setExternals] = useStored<ExternalDrive[]>(KEYS.external, NO_EXTERNALS);
  const [text, setText] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Set once the post has been read; the user corrects it before anything is built. */
  const [form, setForm] = useState<Form | null>(null);
  const [meta, setMeta] = useState<{ fee: boolean; source: "gemini" | "basic"; isWalkin: boolean; limit?: { used: number; max: number; reached: boolean } | null } | null>(null);
  const [feeOverride, setFeeOverride] = useState(false);
  const [doneId, setDoneId] = useState<string | null>(null);
  const [share, setShare] = useState<Share | null>(null);

  const done = externals.find((e) => e.id === doneId);
  const walkin = useMemo(() => (done ? toWalkin(done, new Date()) : null), [done]);

  const pickImage = (file: File | undefined) => {
    setError(null);
    if (!file) return setImage(null);
    if (!IMAGE_TYPES.includes(file.type)) return setError("Upload a JPG, PNG or WebP image.");
    if (file.size > MAX_IMAGE_BYTES) return setError("That image is over 3 MB. Take a screenshot of the poster and upload that instead.");
    setImage(file);
  };

  /** One tap: a made-up forward, read by the built-in reader on this phone. Nothing is sent anywhere. */
  const trySample = () => {
    const sample = sampleForward(new Date());
    setError(null);
    setImage(null);
    setText(sample);
    setForm(toForm(basicExtract(sample, new Date())));
    setMeta({ fee: false, source: "basic", isWalkin: true, limit: null });
    setFeeOverride(false);
  };

  const analyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (text.trim().length < 20 && !image) return setError("Paste the walk-in post, or upload its poster.");
    setBusy(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() || undefined, image: image ? { type: image.type, data: await readFile(image) } : undefined }),
      });
      const data = (await res.json().catch(() => null)) as { item?: Extracted; fee?: boolean; isWalkin?: boolean; source?: "gemini" | "basic"; message?: string; limit?: { used: number; max: number; reached: boolean } | null } | null;
      if (!res.ok || !data?.item) return setError(data?.message ?? "Could not read this post. Please try again.");
      setForm(toForm(data.item));
      setMeta({ fee: Boolean(data.fee), source: data.source ?? "basic", isWalkin: data.isWalkin !== false, limit: data.limit ?? null });
      setFeeOverride(false);
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  };

  const contribute = async (drive: ExternalDrive) => {
    const mark = (shared: ExternalDrive["shared"]) => setExternals((list) => list.map((x) => (x.id === drive.id ? { ...x, shared } : x)));
    if (WALKINS.some((w) => w.company.toLowerCase() === drive.company.toLowerCase() && w.area.toLowerCase() === drive.area.toLowerCase())) {
      mark("duplicate");
      return setShare({ tone: "info", text: "Valky already lists a drive from this company in this area, so nothing new was added." });
    }
    if (auth.status === "anon") return setShare({ tone: "info", text: "Sign in to add this drive to Valky for other students and earn +1 free resume download credit." });
    if (auth.status !== "user") return setShare({ tone: "info", text: "Kept on this phone. Sharing it with other students opens soon." });
    try {
      const res = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.trim() || undefined,
          item: {
            company: drive.company,
            role: drive.role,
            date: drive.date,
            endDate: lastDay(drive),
            area: drive.area,
            landmark: drive.landmark || undefined,
            venue: drive.venue || undefined,
            startTime: drive.start,
            endTime: drive.end,
            skills: drive.skills,
            roleType: drive.roleType,
            city: drive.city,
          },
        }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; status?: string; rewarded?: boolean; message?: string } | null;
      if (!res.ok || !data?.ok) return setShare({ tone: "warn", text: data?.message ?? "Could not add this drive to Valky. It is still saved on this phone." });
      if (data.status === "duplicate") {
        mark("duplicate");
        return setShare({ tone: "info", text: "Valky already has this drive, so no credit this time. Your prep below is ready." });
      }
      mark("added");
      await auth.refresh();
      setShare({ tone: "ok", text: "Sent to Valky for review. Other students see it once it is approved, and you earn +1 free resume download credit then. It is already in your plan on this phone." });
    } catch {
      setShare({ tone: "warn", text: "Could not reach the server. The drive is saved on this phone." });
    }
  };

  const build = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || !meta) return;
    setError(null);
    const f = form;
    if (!f.company.trim() || !f.role.trim()) return setError("Add the company and the role.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return setError("Pick the drive date.");
    // A multi-day drive that already started is fine while its last day is still ahead.
    const [fy, fm, fd] = f.date.split("-").map(Number);
    if (isoDay(new Date(fy, fm - 1, fd + f.days - 1)) < isoDay(new Date())) return setError("That date has passed. Check the post for the right date.");
    if (!/^\d{2}:\d{2}$/.test(f.start)) return setError("Add the start time.");
    const end = /^\d{2}:\d{2}$/.test(f.end) ? f.end : addHours(f.start, 4);
    if (end <= f.start) return setError("The end time must be after the start time.");
    const centre = areaPoint(f.near);
    if (!centre) return setError("Pick the nearest area so Valky can estimate your route.");

    const area = f.area.trim() || f.near;
    const drive: ExternalDrive = {
      id: `x-${Date.now().toString(36)}`,
      company: f.company.trim().slice(0, 120),
      role: f.role.trim().slice(0, 160),
      date: f.date,
      days: f.days,
      start: f.start,
      end,
      area: area.slice(0, 80),
      near: f.near,
      lat: centre.lat,
      lng: centre.lng,
      landmark: f.landmark.trim().slice(0, 200),
      venue: "",
      skills: f.skills.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 12),
      roleType: f.roleType,
      addedAt: new Date().toISOString(),
      city: activeCity().names[0],
      shared: "local",
    };
    // Pasting the same drive again replaces the earlier copy and keeps its id (so a saved plan still points at it).
    const key = driveKey(drive);
    const earlier = externals.find((x) => driveKey(x) === key);
    if (earlier) {
      drive.id = earlier.id;
      drive.shared = earlier.shared;
    }
    setExternals((list) => [drive, ...list.filter((x) => driveKey(x) !== key)].slice(0, 20));
    setDoneId(drive.id);
    setForm(null);

    const fee = meta.fee || asksForFee(`${text}\n${drive.company}\n${drive.role}`);
    if (fee) return setShare({ tone: "warn", text: "Not added to Valky: the post appears to ask for money. This prep is saved on your phone only." });
    if (earlier && earlier.shared !== "local") return setShare({ tone: "info", text: "You have already added this drive. Your prep below is refreshed." });
    void contribute(drive);
  };

  const reset = () => {
    setText("");
    setImage(null);
    setForm(null);
    setMeta(null);
    setDoneId(null);
    setShare(null);
    setError(null);
  };

  /* ---------- Step 3: the prep pack ---------- */
  if (done && walkin) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Your prep pack" subtitle={`${done.company} · ${done.role}`} />
        <PrepPack drive={done} walkin={walkin} share={share} onSignIn={auth.status === "anon" ? auth.openAuth : null} onContribute={auth.status === "user" && done.shared === "local" && share?.tone === "info" ? () => void contribute(done) : null} />
        <button type="button" onClick={reset} className={`${btnGhost} mt-4 w-full`}>
          <Icon name="plus" className="size-4" />
          Analyze another post
        </button>
      </div>
    );
  }

  /* ---------- Step 2: confirm what was read ---------- */
  if (form && meta) {
    const set = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f));
    const blocked = meta.fee && !feeOverride;
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Check the details" subtitle="Fix anything that was read wrongly, then build your prep." />
        {!meta.isWalkin && (
          <p role="alert" className="mb-3 rounded-2xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
            This does not look like a walk-in drive. Check it carefully before you travel.
          </p>
        )}
        {meta.fee && (
          <div role="alert" className="mb-3 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <p className="flex items-start gap-2 font-semibold">
              <Icon name="flag" className="mt-0.5 size-4 shrink-0" />
              This post appears to ask candidates for money.
            </p>
            <p className="mt-1 pl-6">Genuine walk-ins never charge a registration fee, deposit or training fee. Valky will not add it for other students.</p>
            {!feeOverride && (
              <button type="button" onClick={() => setFeeOverride(true)} className="mt-2 ml-6 inline-flex min-h-10 items-center text-[13px] font-semibold underline">
                The post does not ask for money. Continue for myself
              </button>
            )}
          </div>
        )}
        <form onSubmit={build} className="card grid gap-3 rounded-xl p-4">
          <p className="text-xs text-slate-600">
            {meta.source === "gemini" ? "Read by AI." : "Read by Valky’s built-in reader, so check every field."} Empty fields were not in the post.
          </p>
          {meta.limit?.reached && (
            <p data-testid="limit-note" className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
              You have used today&rsquo;s {meta.limit.max} AI reads, so the built-in reader was used. AI reads reset at midnight.
            </p>
          )}
          <Field label="Company" value={form.company} onChange={(v) => set({ company: v })} />
          <Field label="Role" value={form.role} onChange={(v) => set({ role: v })} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Date" type="date" value={form.date} onChange={(v) => set({ date: v })} />
            <Field label="Starts" type="time" value={form.start} onChange={(v) => set({ start: v })} />
            <Field label="Ends (if stated)" type="time" value={form.end} onChange={(v) => set({ end: v })} />
          </div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-600">Runs for</span>
            <select value={form.days} onChange={(e) => set({ days: Number(e.target.value) })} className={inputCls}>
              <option value={1}>1 day</option>
              <option value={2}>2 days in a row</option>
              <option value={3}>3 days in a row (mega drive)</option>
            </select>
          </label>
          <Field label="Area as written" value={form.area} onChange={(v) => set({ area: v, near: findArea(v) ?? form.near })} placeholder="e.g. Madhapur" />
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-600">Nearest area (for route and fare estimates)</span>
            <select value={form.near} onChange={(e) => set({ near: e.target.value })} className={inputCls}>
              <option value="">Choose…</option>
              {areaNames().map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
          <Field label="Landmark" value={form.landmark} onChange={(v) => set({ landmark: v })} placeholder="e.g. Near Cyber Towers" />
          <Field label="Skills asked for" value={form.skills} onChange={(v) => set({ skills: v })} placeholder="Java, SQL, Communication" />
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-600">Type of role</span>
            <select value={form.roleType} onChange={(e) => set({ roleType: e.target.value as RoleType })} className={inputCls}>
              {(Object.entries(ROLE_TYPES) as [RoleType, string][]).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {error && (
            <p role="alert" className="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <button type="submit" disabled={blocked} className={`${btnPrimary} w-full`}>
            <Icon name="sparkle" className="size-4" />
            Build my prep
          </button>
          <button type="button" onClick={reset} className="inline-flex min-h-10 items-center justify-center text-sm font-medium text-slate-600">
            Start over
          </button>
        </form>
      </div>
    );
  }

  /* ---------- Step 1: paste ---------- */
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="sr-only">Paste Drive</h1>
      <form onSubmit={analyze} className="grid gap-4">
        <section data-testid="paste-banner" className="overflow-hidden rounded-2xl border border-amber-200/70 bg-linear-to-br from-[#fef3c7] to-[#fde9c8] shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
          <EditorialIllustration name="paste-drive-hero" fill />
          <div className="bg-[#fffaf0] px-4 py-3 text-center">
            <p className="font-[family-name:var(--font-heading)] text-base font-bold tracking-tight">Paste WhatsApp or Telegram Forwards</p>
            <p className="text-[13px] text-slate-600">AI instantly extracts route, timings &amp; prep</p>
          </div>
        </section>

        <div className="card grid gap-3 rounded-2xl border-dashed border-royal/40 p-4">
          <label className="block">
            <span className="mb-2 flex items-center gap-2 text-sm font-bold text-ink">
              <Icon name="chat" className="size-[18px] shrink-0" />
              Paste Forwarded Message / Post Here
            </span>
            <textarea
              data-testid="paste-text"
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 6000))}
              rows={4}
              placeholder="Paste the full message here, with the company, role, date, time and venue."
              className={`${inputCls} rounded-xl text-sm`}
            />
          </label>
          <button type="button" data-testid="paste-sample" onClick={trySample} className="inline-flex min-h-10 items-center gap-2 justify-self-start rounded-full border border-royal/30 bg-tint px-3.5 text-[13px] font-bold text-royal">
            <Icon name="sparkle" className="size-4" />
            Try Sample WhatsApp Forward
          </button>
          <label data-testid="paste-upload" className="flex min-h-12 cursor-pointer flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-xl border border-dashed border-slate-300 bg-white px-3.5 py-2.5">
            <Icon name="file" className="size-[18px] shrink-0 text-slate-700" />
            <span className="text-sm font-semibold text-ink">Upload Poster / Screenshot</span>
            <span className="w-full break-all pl-7 text-xs text-slate-600">{image ? image.name : "JPG, PNG or WebP · up to 3 MB"}</span>
            <input type="file" accept={IMAGE_TYPES.join(",")} className="sr-only" onChange={(e) => pickImage(e.target.files?.[0])} />
            {image && (
              <button type="button" onClick={(e) => (e.preventDefault(), setImage(null))} className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-slate-600 hover:text-red-600">
                <Icon name="x" className="size-4" />
                Remove image
              </button>
            )}
          </label>
          {error && (
            <p role="alert" className="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} data-testid="paste-submit" className={`${btnPrimary} w-full`}>
            <Icon name="sparkle" className="size-[18px]" />
            {busy ? "Reading the post…" : "Extract Route, Fares & Prep →"}
          </button>
        </div>

        <FeeCheck text={text} signedIn={auth.status === "user"} />

        <DataNote where="cloud" className="px-1">
          Tapping Extract sends the pasted text or poster over the internet to Google&rsquo;s Gemini to be read, so paste only the job post, never personal chats. Up to 5 AI reads a day; a post Valky has read before is answered from its own records.
        </DataNote>
        <DataNote where="device" className="px-1">The fee check above runs here as you type and sends nothing.</DataNote>
        <p className="px-1 text-xs leading-relaxed text-slate-600">
          A new, zero-fee drive goes to Valky for review. Other students see it only after it is approved, and you earn +1 free resume download credit then.
        </p>
      </form>

      {externals.length > 0 && (
        <section aria-label="Posts you analyzed" className="card mt-4 rounded-2xl p-4">
          <h2 className="text-sm font-semibold">Posts you analyzed</h2>
          <ul className="mt-2 grid gap-1.5">
            {externals.slice(0, 5).map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => (setShare(null), setDoneId(x.id))} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3 text-left text-sm hover:bg-white">
                  <span className="min-w-0 break-words py-1.5">
                    <span className="font-medium">{x.company}</span> <span className="text-slate-600">· {x.role}</span>
                  </span>
                  <Icon name="chevron" className="size-4 shrink-0 -rotate-90 text-slate-600" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <PasteExtras />
    </div>
  );
}

/**
 * Instant Safety & Fee Check: reads the pasted words on the phone, as they are typed, for any
 * request for money. Green only says that no fee wording was found; it is not a promise about the company.
 */
function FeeCheck({ text, signedIn }: { text: string; signedIn: boolean }) {
  const pasted = text.trim().length >= 20;
  const fee = pasted && asksForFee(text);
  if (fee) {
    return (
      <section data-testid="fee-check" data-state="fee" aria-live="polite" className="rounded-2xl border border-red-200 bg-red-50 p-4">
        <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-red-800">
          <Icon name="flag" className="size-5 shrink-0" />
          Instant Safety &amp; Fee Check
        </h2>
        <p className="mt-1 text-sm font-semibold text-red-800">This post appears to ask for money • Do not pay</p>
        <p className="mt-1 text-[13px] text-red-800">Genuine walk-ins never charge a registration fee, deposit or training fee.</p>
      </section>
    );
  }
  return (
    <section data-testid="fee-check" data-state={pasted ? "clear" : "waiting"} aria-live="polite">
      <h2 className="mb-2 text-base font-bold tracking-tight">Instant Safety &amp; Fee Check</h2>
      <div className="card rounded-2xl p-4">
        {pasted ? (
          <>
            {/* Finding no fee wording is not the same as checking the drive with the company. */}
            <p className="flex items-center gap-2 text-sm font-bold text-amber-900">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-amber-500 text-xs font-extrabold text-white">!</span>
              No fee wording found • Not verified
            </p>
            <p className="mt-1 text-[13px] text-slate-600">Valky has not checked this post with the company. Confirm the date and venue with them before you travel.</p>
          </>
        ) : (
          <>
            <p className="flex items-center gap-2 text-sm font-bold text-verified-ink">
              <Icon name="shield" className="size-5 shrink-0" />
              Checked on this phone as you paste
            </p>
            <p className="mt-1 text-[13px] text-slate-600">Paste a post and Valky checks it for registration fees and deposits straight away. Zero-fee drives earn +1 credit once approved.</p>
          </>
        )}
      </div>
    </section>
  );
}

function Field({ label, value, onChange, type = "text", placeholder }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium text-slate-600">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={inputCls} />
    </label>
  );
}

const SHARE_TONE: Record<Share["tone"], string> = { ok: "bg-emerald-50 text-emerald-800", info: "bg-white text-slate-600", warn: "bg-amber-50 text-amber-900" };

function PrepPack({ drive, walkin: w, share, onSignIn, onContribute }: { drive: ExternalDrive; walkin: Walkin; share: Share | null; onSignIn: (() => void) | null; onContribute: (() => void) | null }) {
  const [saved, setSaved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [home, setHome] = useStored<string>(KEYS.home, "");
  const [storedResume] = useStored<Resume>(KEYS.resume, EMPTY_RESUME);
  const resume = useMemo(() => ({ ...EMPTY_RESUME, ...storedResume }), [storedResume]);
  const inPlan = saved.includes(w.id);
  const from = areaPoint(home);
  const km = from ? roadKm(from, w) : null;
  const cost = from ? dayCost(from, w) : null;
  const spots = useMemo(() => {
    const near = cityPlaces().map((p) => ({ place: p, km: roadKm(w, p) })).filter((x) => x.km <= SPOT_KM).sort((a, b) => a.km - b.km);
    return { print: near.filter((x) => x.place.kind === "print").slice(0, 2), food: near.filter((x) => x.place.kind === "food").slice(0, 2) };
  }, [w]);
  const review = useMemo(() => (isResumeEmpty(resume) ? null : basicReview(resume, { role: w.role, company: w.company, skills: w.skills })), [resume, w]);
  const cards = useMemo(() => flashcardsFor(w).filter((c) => c.tag === "Role").slice(0, 2), [w]);
  const mapsQuery = encodeURIComponent([drive.company, drive.landmark, drive.area, activeCity().names[0]].filter(Boolean).join(", "));

  return (
    <div className="grid gap-3">
      <section aria-label="Drive" className="card rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-tint px-2.5 py-1 text-xs font-semibold text-royal">{drive.shared === "local" ? "Pasted by you" : w.verifiedAt ? "Community Added" : "Sent for review"}</span>
          {!w.verifiedAt && <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">Not verified by Valky</span>}
        </div>
        <dl className="mt-3 grid gap-1.5 text-sm">
          <Row label="When">
            <span className="font-medium text-ink">{timeWindow(w)}</span> · <DayLabel offset={w.dayOffset} />
          </Row>
          <Row label="Where">
            {drive.area}
            {drive.landmark && <span className="block text-slate-600">{drive.landmark}</span>}
          </Row>
          <Row label="Skills">{w.skills.length ? w.skills.join(", ") : "Not stated in the post"}</Row>
        </dl>
        {share && (
          <p role="status" className={`mt-3 rounded-2xl px-3 py-2.5 text-sm ${SHARE_TONE[share.tone]}`}>
            {share.text}
          </p>
        )}
        {onSignIn && share?.tone === "info" && drive.shared === "local" && (
          <button type="button" onClick={onSignIn} className={`${btnGhost} mt-2 w-full`}>
            <Icon name="user" className="size-4" />
            Sign in to add it · +1 credit
          </button>
        )}
        {onContribute && (
          <button type="button" onClick={onContribute} className={`${btnGhost} mt-2 w-full`}>
            <Icon name="plus" className="size-4" />
            Add to Valky · +1 credit
          </button>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSaved((list) => (list.includes(w.id) ? list.filter((x) => x !== w.id) : [...list, w.id]))}
            aria-pressed={inPlan}
            className={inPlan ? `${btnGhost} border-royal/30 bg-tint text-royal` : btnPrimary}
          >
            <Icon name={inPlan ? "check" : "plus"} className="size-4" />
            {inPlan ? "In Day Plan" : "Add to Day Plan"}
          </button>
          <a href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`} target="_blank" rel="noopener noreferrer" className={btnGhost}>
            <Icon name="navigate" className="size-4" />
            Find on Maps
          </a>
        </div>
      </section>

      <section aria-labelledby="pp-route" className="card rounded-xl p-4">
        <h2 id="pp-route" className="flex items-center gap-2 font-semibold">
          <Icon name="route" className="size-5 text-royal" />
          Route &amp; Fare
        </h2>
        <label className="mt-3 block">
          <span className="mb-1.5 block text-sm font-medium text-slate-600">Travelling from (your PG / hostel area)</span>
          <select value={home} onChange={(e) => setHome(e.target.value)} className={inputCls}>
            <option value="">Choose your area…</option>
            {areaNames().map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        {km !== null && cost ? (
          <>
            <p className="mt-3 text-sm text-slate-600">
              <span className="text-lg font-bold text-ink">≈ {formatKm(km)}</span> · {formatMinutes(travelMinutes(km))} each way
            </p>
            <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
              {[
                [transitName(), metroFare(km)],
                ["Bike Taxi", bikeFare(km)],
                ["Auto", autoFare(km)],
              ].map(([label, amount]) => (
                <div key={label} className="rounded-2xl bg-slate-50 p-2.5">
                  <dt className="text-xs font-semibold text-slate-600">{label}</dt>
                  <dd className="text-lg font-bold">₹{amount}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-sm text-slate-600">
              Day cost ≈ <span className="font-semibold text-ink">₹{cost.total}</span> ({transitName()} both ways ₹{cost.travel} + prints ₹{cost.print})
            </p>
            <p className="mt-1 text-xs text-slate-600">
              One-way estimates between the centres of {home} and {drive.near}, not the exact venue. Actual fares vary.
            </p>
          </>
        ) : (
          <p className="mt-3 rounded-2xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600">Pick your area to see the distance, fares and day cost.</p>
        )}
      </section>

      <section aria-labelledby="pp-spots" className="card rounded-xl p-4">
        <h2 id="pp-spots" className="flex items-center gap-2 font-semibold">
          <Icon name="printer" className="size-5 text-royal" />
          Nearby Print &amp; Food
        </h2>
        {spots.print.length + spots.food.length > 0 ? (
          <ul className="mt-3 grid gap-2">
            {[...spots.print, ...spots.food].map(({ place: p, km: d }) => (
              <li key={p.id} className="rounded-2xl bg-slate-50 p-3 text-sm">
                <p className="font-semibold">
                  {p.name} <span className="font-normal text-slate-600">· {p.kind === "print" ? "Print" : "Food"} · ≈ {formatKm(d)}</span>
                </p>
                <p className="text-xs text-slate-600">
                  <span translate="no">{p.detail} · {p.hours}</span>
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-2xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600">Valky has no listed print or food spots around {drive.near} yet.</p>
        )}
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(["print shop photocopy", "tiffin centre meals"] as const).map((q, i) => (
            <a key={q} href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${q} near ${drive.area}, ${activeCity().names[0]}`)}`} target="_blank" rel="noopener noreferrer" className={`${btnGhost} min-h-10 text-[13px]`}>
              {i === 0 ? "Print shops on Maps" : "Budget food on Maps"}
            </a>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-600">Listed spots are sample data, measured from the centre of {drive.near}.</p>
      </section>

      <section aria-labelledby="pp-resume" className="card rounded-xl p-4">
        <h2 id="pp-resume" className="flex items-center gap-2 font-semibold">
          <Icon name="file" className="size-5 text-royal" />
          Resume Corrections
        </h2>
        {review ? (
          <>
            <p className="mt-2 text-sm text-slate-600">
              <span className="text-lg font-bold text-ink">{review.score}/100</span> for this role · {review.verdict}
            </p>
            {review.missingKeywords.length > 0 && (
              <p className="mt-2 text-sm text-slate-600">
                <span className="font-medium text-ink">Asked for but not on your resume:</span> {review.missingKeywords.join(", ")}
              </p>
            )}
            <ul className="mt-2 grid gap-1.5">
              {review.fixes.slice(0, 3).map((f) => (
                <li key={f.title} className="rounded-2xl bg-slate-50 p-3 text-sm">
                  <p className="font-semibold">{f.title}</p>
                  <p className="text-slate-600">{f.detail}</p>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-slate-600">Valky&rsquo;s built-in checks. Only add a skill you really have.</p>
          </>
        ) : (
          <p className="mt-3 rounded-2xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600">Fill in your resume and Valky will list what to fix for this role.</p>
        )}
        <Link href="/resume" className={`${btnGhost} mt-2 w-full`}>
          <Icon name="file" className="size-4" />
          {review ? "Open my resume" : "Fill in my resume"}
        </Link>
      </section>

      <section aria-labelledby="pp-pitch" className="card rounded-xl p-4">
        <h2 id="pp-pitch" className="mb-3 flex items-center gap-2 font-semibold">
          <Icon name="mic" className="size-5 text-royal" />
          30-Sec Gate Pitch
        </h2>
        <Pitch walkin={w} />
      </section>

      <section aria-labelledby="pp-mock" className="card rounded-xl p-4">
        <h2 id="pp-mock" className="flex items-center gap-2 font-semibold">
          <Icon name="chat" className="size-5 text-royal" />
          Mock Interview
        </h2>
        <p className="mt-1 text-sm text-slate-600">Likely questions for a {ROLE_TYPES[w.roleType]} role:</p>
        <ul className="mt-2 grid gap-1.5 text-sm">
          {cards.map((c) => (
            <li key={c.question} translate="no" className="rounded-2xl bg-slate-50 px-3 py-2.5">
              {c.question}
            </li>
          ))}
        </ul>
        <Link href={`/interview?drive=${encodeURIComponent(w.id)}`} className={`${btnPrimary} mt-3 w-full`}>
          <Icon name="chat" className="size-4" />
          Start mock interview for {drive.company}
        </Link>
      </section>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[4.5rem_1fr] gap-2">
      <dt className="text-slate-600">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
