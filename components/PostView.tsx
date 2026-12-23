"use client";

import { useState } from "react";
import { FEATURED_AREAS, activeCityKey } from "@/lib/city";
import { useAuth } from "./Auth";
import { Icon } from "./icons";
import { PageHeader, btnPrimary, inputCls } from "./ui";

type Kind = "student" | "recruiter";
type Result = { tone: "ok" | "error"; text: string } | null;

/** A blank drive in the first area of the chosen city. */
const freshDrive = () => ({ ...EMPTY_DRIVE, area: FEATURED_AREAS[activeCityKey()][0] });
const EMPTY_DRIVE = { company: "", role: "", date: "", area: "", startTime: "", endTime: "", venue: "", landmark: "", eligibility: "", salary: "" };

export function PostView() {
  const auth = useAuth();
  const [kind, setKind] = useState<Kind>("student");

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Post a Walk-in" subtitle="Help the next fresher find a real drive." />

      <div className="mb-4 grid grid-cols-2 rounded-2xl bg-slate-200/50 p-1" role="tablist" aria-label="Who is posting">
        {(
          [
            ["student", "I am a student", "Earn +1 free download"],
            ["recruiter", "I am a recruiter", "Post a direct walk-in"],
          ] as const
        ).map(([value, label, hint]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={kind === value}
            onClick={() => setKind(value)}
            className={`min-h-14 rounded-xl px-2 transition ${kind === value ? "bg-white text-ink shadow-sm" : "text-slate-500"}`}
          >
            <span className="block text-sm font-semibold">{label}</span>
            <span className="block text-[11px]">{hint}</span>
          </button>
        ))}
      </div>

      {auth.status === "off" ? (
        <Notice title="Posting is not connected yet" body="This server has no accounts backend, so submissions cannot be saved." />
      ) : auth.status !== "user" ? (
        <Notice
          title="Sign in to post"
          body={kind === "student" ? "We need an account to send you the free download credit." : "We need an account to contact you about the drive."}
          action={
            <button type="button" onClick={auth.openAuth} className={btnPrimary} disabled={auth.status === "loading"}>
              Sign in or create account
            </button>
          }
        />
      ) : kind === "student" ? (
        <StudentForm />
      ) : (
        <RecruiterForm />
      )}
    </div>
  );
}

function Notice({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <div className="glass rounded-xl px-6 py-10 text-center">
      <p className="text-base font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-sm text-slate-500">{body}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

async function send(form: FormData): Promise<Result> {
  try {
    const res = await fetch("/api/submissions", { method: "POST", body: form });
    if (res.ok) return { tone: "ok", text: "" };
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    return { tone: "error", text: err?.message ?? "Could not send your submission." };
  } catch {
    return { tone: "error", text: "Could not reach the server. Check your connection." };
  }
}

function ResultLine({ result }: { result: Result }) {
  return (
    <p role="status" className={`text-sm font-medium ${result?.tone === "ok" ? "text-emerald-700" : "text-red-700"}`}>
      {result?.text ?? ""}
    </p>
  );
}

function StudentForm() {
  const [text, setText] = useState("");
  const [poster, setPoster] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const [fileKey, setFileKey] = useState(0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResult(null);
    if (!text.trim() && !poster) return setResult({ tone: "error", text: "Paste the walk-in message or attach the poster." });
    if (poster && poster.size > 2 * 1024 * 1024) return setResult({ tone: "error", text: "The poster must be under 2 MB." });
    const form = new FormData();
    form.set("kind", "student");
    form.set("rawText", text);
    if (poster) form.set("poster", poster);
    setBusy(true);
    const r = await send(form);
    setBusy(false);
    if (r?.tone === "ok") {
      setText("");
      setPoster(null);
      setFileKey((k) => k + 1);
      return setResult({ tone: "ok", text: "Thank you. We will check it, and you get +1 free resume download once it is verified." });
    }
    setResult(r);
  };

  return (
    <form onSubmit={submit} className="glass grid gap-4 rounded-xl p-4">
      <p className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-800">
        <Icon name="sparkle" className="mt-0.5 size-5 shrink-0" />
        <span>
          Share a walk-in you saw on WhatsApp or Telegram. Once we verify it, you earn{" "}
          <strong className="font-semibold">+1 free resume download credit</strong>.
        </span>
      </p>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-600">Paste the message</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={7}
          maxLength={6000}
          placeholder="Paste the walk-in message exactly as you received it"
          className={`${inputCls} resize-y`}
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-600">Or upload the drive poster</span>
        <input
          key={fileKey}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => setPoster(e.target.files?.[0] ?? null)}
          className="block w-full text-sm text-slate-600 file:mr-3 file:min-h-11 file:rounded-2xl file:border-0 file:bg-royal/10 file:px-4 file:text-sm file:font-semibold file:text-royal"
        />
        <span className="mt-1 block text-xs text-slate-400">JPG, PNG or WebP, up to 2 MB.</span>
      </label>
      <ResultLine result={result} />
      <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
        {busy ? "Sending…" : "Submit for verification"}
      </button>
    </form>
  );
}

function RecruiterForm() {
  const [drive, setDrive] = useState(freshDrive);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const set = (patch: Partial<typeof EMPTY_DRIVE>) => setDrive((d) => ({ ...d, ...patch }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResult(null);
    // Send only the fields that were filled in.
    const payload = Object.fromEntries(Object.entries(drive).filter(([, v]) => v.trim() !== ""));
    const form = new FormData();
    form.set("kind", "recruiter");
    form.set("officialEmail", email);
    form.set("payload", JSON.stringify(payload));
    setBusy(true);
    const r = await send(form);
    setBusy(false);
    if (r?.tone === "ok") {
      setDrive(freshDrive());
      return setResult({ tone: "ok", text: "Thank you. We will confirm with you by email, then publish it as a Direct Company walk-in." });
    }
    setResult(r);
  };

  const field = (label: string, key: keyof typeof EMPTY_DRIVE, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-600">{label}</span>
      <input value={drive[key]} onChange={(e) => set({ [key]: e.target.value })} className={inputCls} {...props} />
    </label>
  );

  return (
    <form onSubmit={submit} className="glass grid gap-3 rounded-xl p-4">
      <p className="flex items-start gap-3 rounded-2xl bg-royal/10 p-3 text-sm text-slate-700">
        <Icon name="shield" className="mt-0.5 size-5 shrink-0 text-royal" />
        <span>Drives posted from an official company email are reviewed and listed as <strong className="font-semibold">Direct Company</strong>.</span>
      </p>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-600">Official company email</span>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourcompany.com" inputMode="email" className={inputCls} />
        <span className="mt-1 block text-xs text-slate-400">Personal mailboxes such as Gmail are not accepted.</span>
      </label>
      {field("Company", "company", { required: true, maxLength: 120 })}
      {field("Role", "role", { required: true, maxLength: 160 })}
      <div className="grid gap-3 sm:grid-cols-3">
        {field("Date", "date", { type: "date", required: true })}
        {field("From", "startTime", { type: "time", required: true })}
        {field("To", "endTime", { type: "time" })}
      </div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-slate-600">Area</span>
        <select value={drive.area} onChange={(e) => set({ area: e.target.value })} className={inputCls}>
          {FEATURED_AREAS[activeCityKey()].map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
      {field("Venue address", "venue", { maxLength: 300 })}
      {field("Landmark", "landmark", { maxLength: 200, placeholder: "Near …" })}
      <div className="grid gap-3 sm:grid-cols-2">
        {field("Eligibility", "eligibility", { maxLength: 300, placeholder: "B.Tech 2025–2026" })}
        {field("Salary", "salary", { maxLength: 120, placeholder: "₹3.6 LPA" })}
      </div>
      <ResultLine result={result} />
      <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
        {busy ? "Sending…" : "Submit walk-in"}
      </button>
    </form>
  );
}
