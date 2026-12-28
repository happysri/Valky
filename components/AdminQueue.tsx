"use client";

import { useCallback, useEffect, useState } from "react";
import { time12 } from "@/lib/format";
import { VERIFY_METHODS } from "@/lib/verify";
import { Icon } from "./icons";
import { btnGhost, btnPrimary, inputCls } from "./ui";

type Status = "pending" | "quarantined" | "approved";
type Drive = {
  id: string;
  company: string;
  role: string;
  city: string;
  area: string;
  landmark: string | null;
  venue: string | null;
  date: string;
  endDate: string | null;
  start: string;
  end: string | null;
  eligibility: string | null;
  salary: string | null;
  source: string | null;
  sourceUrl: string | null;
  sourceText: string | null;
  status: string;
  feeFlag: boolean;
  verifiedAt: string | null;
  gateCutoff: string | null;
};
type Counts = Record<Status | "rejected", number>;

const TABS: [Status, string][] = [
  ["pending", "Pending"],
  ["quarantined", "Fee-flagged"],
  ["approved", "Approved"],
];

const dayLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const stamp = (iso: string) => {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase();
  return d.toDateString() === new Date().toDateString() ? `Verified Today • ${time}` : `Verified ${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} • ${time}`;
};

/** Sign-in for the review queue: the admin's own account email and password. */
export function AdminSignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      if (res.ok) return window.location.reload();
      const data = (await res.json().catch(() => null)) as { message?: string } | null;
      setError(data?.message ?? "Could not sign in.");
    } catch {
      setError("Could not reach the server.");
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} translate="no" className="card mx-auto mt-6 max-w-sm p-5" data-testid="admin-signin">
      <h1 className="text-lg font-bold">Review queue</h1>
      <p className="mt-1 text-sm text-slate-600">Sign in with the admin account.</p>
      <label className="mt-4 block text-sm font-semibold">
        Email
        <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={`${inputCls} mt-1`} />
      </label>
      <label className="mt-3 block text-sm font-semibold">
        Password
        <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputCls} mt-1`} />
      </label>
      {error && (
        <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${btnPrimary} mt-4 w-full`}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

/** The founder's one-screen moderation queue: nothing reaches students until it is approved here. */
export function AdminQueue() {
  const [tab, setTab] = useState<Status>("pending");
  const [drives, setDrives] = useState<Drive[] | null>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [cutoffs, setCutoffs] = useState<Record<string, string>>({});
  /** How each drive was checked, chosen before Approve. */
  const [methods, setMethods] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async (status: Status) => {
    setError(null);
    try {
      const res = await fetch(`/api/admin/queue?status=${status}`, { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as { drives?: Drive[]; counts?: Counts; message?: string } | null;
      if (!res.ok || !data?.drives) return setError(data?.message ?? "Could not load the queue.");
      setDrives(data.drives);
      setCounts(data.counts ?? null);
      // Approving without touching the field uses the stored cutoff, else the drive's end time.
      setCutoffs(Object.fromEntries(data.drives.map((d) => [d.id, d.gateCutoff ?? d.end ?? ""])));
    } catch {
      setError("Could not reach the server.");
    }
  }, []);

  useEffect(() => {
    setDrives(null);
    void load(tab);
  }, [tab, load]);

  const act = async (d: Drive, action: "approve" | "reject" | "cutoff" | "clear_fee") => {
    if (action === "reject" && !window.confirm(`Reject "${d.company}" and flag it as a scam? Students will not see it.`)) return;
    setBusy(d.id);
    setError(null);
    setNote(null);
    try {
      const gateCutoff = cutoffs[d.id] || null;
      const res = await fetch("/api/admin/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: d.id, action, ...(action === "approve" || action === "cutoff" ? { gateCutoff } : {}), ...(action === "approve" ? { method: methods[d.id] } : {}) }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; credited?: boolean; message?: string } | null;
      if (!res.ok || !data?.ok) setError(data?.message ?? "Could not save the decision.");
      else {
        setNote(
          action === "approve" ? `${d.company}: approved and listed.${data.credited ? " The student who pasted it got +1 credit." : ""}`
          : action === "reject" ? `${d.company}: rejected and flagged.`
          : action === "cutoff" ? `${d.company}: gate cutoff saved.`
          : `${d.company}: fee flag cleared, moved to Pending.`,
        );
      }
      await load(tab);
    } catch {
      setError("Could not reach the server.");
    }
    setBusy(null);
  };

  return (
    <div translate="no" data-testid="admin-queue">
      <h1 className="sr-only">Review queue</h1>
      <p className="text-sm text-slate-600">Scraped and student-pasted drives wait here. Students see a drive only after you approve it.</p>

      <div role="tablist" aria-label="Queue" className="mt-3 grid grid-cols-3 gap-2">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            data-testid={`queue-tab-${key}`}
            onClick={() => setTab(key)}
            className={`min-h-11 rounded-full px-2 text-sm font-semibold ${tab === key ? "bg-royal text-white" : "border border-line bg-white text-slate-700"}`}
          >
            {label} <span className="num">({counts ? counts[key] : "…"})</span>
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
          {error}
        </p>
      )}
      {note && (
        <p role="status" data-testid="queue-note" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900">
          {note}
        </p>
      )}

      {drives === null ? (
        <p className="mt-6 text-sm text-slate-600">Loading…</p>
      ) : drives.length === 0 ? (
        <p data-testid="queue-empty" className="card mt-4 p-5 text-sm text-slate-600">
          {tab === "pending" ? "Nothing waiting. You are done for today." : tab === "quarantined" ? "No fee-flagged drives." : "No approved drives are running."}
        </p>
      ) : (
        <ul className="mt-4 space-y-4">
          {drives.map((d) => (
            <li key={d.id} data-testid="queue-card" data-status={d.status} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-bold break-words">{d.company}</h2>
                  <p className="text-sm break-words text-slate-700">{d.role}</p>
                </div>
                <span className="shrink-0 rounded-full bg-tint px-2.5 py-1 text-xs font-semibold text-royal">{d.source === "community" ? "Student paste" : (d.source ?? "Unknown source")}</span>
              </div>
              <p className="num mt-2 text-sm font-semibold">
                {dayLabel(d.date)}
                {d.endDate ? ` – ${dayLabel(d.endDate)}` : ""} · {time12(d.start)}
                {d.end ? ` – ${time12(d.end)}` : ""}
              </p>
              <p className="mt-0.5 text-sm break-words text-slate-700">{[d.venue, d.landmark, d.area, d.city].filter(Boolean).join(" · ")}</p>
              {(d.eligibility || d.salary) && <p className="mt-0.5 text-sm break-words text-slate-600">{[d.eligibility, d.salary].filter(Boolean).join(" · ")}</p>}

              {d.feeFlag && (
                <p data-testid="fee-warning" className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
                  <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
                  Mentions a registration fee, deposit or training charge. Hidden from students.
                </p>
              )}
              {d.verifiedAt && d.status === "approved" && (
                <p className="mt-3 flex flex-wrap gap-2">
                  <span data-testid="queue-verified" className="num rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-verified-ink">{stamp(d.verifiedAt)}</span>
                  {d.gateCutoff && <span className="num rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">Gate Cutoff: {time12(d.gateCutoff)}</span>}
                </p>
              )}

              {d.sourceText && (
                <details className="mt-3 rounded-xl bg-slate-50 px-3 py-2">
                  <summary className="min-h-8 cursor-pointer text-sm font-semibold text-slate-700">Original post</summary>
                  <p className="mt-1 text-sm break-words whitespace-pre-wrap text-slate-700">{d.sourceText}</p>
                </details>
              )}
              {d.sourceUrl && (
                <a href={d.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-9 items-center text-sm font-semibold text-royal">
                  Open source link
                </a>
              )}

              {d.status !== "quarantined" && (
                <div className="mt-3 flex items-end gap-2">
                  <label className="min-w-0 flex-1 text-xs font-semibold text-slate-700">
                    Edit Gate Cutoff
                    <input
                      type="time"
                      aria-label={`Gate cutoff for ${d.company}`}
                      value={cutoffs[d.id] ?? ""}
                      onChange={(e) => setCutoffs((c) => ({ ...c, [d.id]: e.target.value }))}
                      className={`${inputCls} num mt-1`}
                    />
                  </label>
                  {d.status === "approved" && (
                    <button type="button" disabled={busy === d.id} onClick={() => void act(d, "cutoff")} className={`${btnGhost} min-h-11 shrink-0`} data-testid="queue-cutoff">
                      Save cutoff
                    </button>
                  )}
                </div>
              )}

              <div className="mt-3 grid gap-2">
                {d.status === "quarantined" ? (
                  <button type="button" disabled={busy === d.id} onClick={() => void act(d, "clear_fee")} className={`${btnGhost} min-h-11 w-full`} data-testid="queue-clear">
                    Not a fee post — move to Pending
                  </button>
                ) : (
                  <label className="text-xs font-semibold text-slate-700">
                    How did you verify it?
                    <select
                      aria-label={`How ${d.company} was verified`}
                      data-testid="queue-method"
                      value={methods[d.id] ?? ""}
                      onChange={(e) => setMethods((m) => ({ ...m, [d.id]: e.target.value }))}
                      className={`${inputCls} mt-1`}
                    >
                      <option value="">Choose one…</option>
                      {VERIFY_METHODS.map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {d.status === "quarantined" ? null : (
                  <button type="button" disabled={busy === d.id || !methods[d.id]} onClick={() => void act(d, "approve")} className={`${btnPrimary} w-full disabled:opacity-60`} data-testid="queue-approve">
                    {d.status === "approved" ? "Re-verify (Verified Today)" : "Approve (Verified Today)"}
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy === d.id}
                  onClick={() => void act(d, "reject")}
                  className="min-h-11 w-full rounded-full border border-red-300 bg-white px-4 text-sm font-semibold text-red-700 disabled:opacity-60"
                  data-testid="queue-reject"
                >
                  Reject / Flag Scam
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
