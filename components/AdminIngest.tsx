"use client";

import { useCallback, useEffect, useState } from "react";
import { Icon } from "./icons";
import { PageHeader, btnGhost, btnPrimary, inputCls } from "./ui";

type Parsed = { item: Record<string, unknown>; error: string | null; include: boolean };
type PublishResult = { received: number; inserted: number; duplicates: number; invalid: { index: number; error: string }[] };
type Submission = {
  id: string;
  kind: "student" | "recruiter";
  rawText: string | null;
  hasPoster: boolean;
  payload: Record<string, unknown> | null;
  officialEmail: string | null;
  submittedBy: string;
  createdAt: string;
};

const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function AdminIngest() {
  const [text, setText] = useState("");
  const [parsed, setParsed] = useState<Parsed[] | null>(null);
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState<"parse" | "publish" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublishResult | null>(null);

  const parse = async () => {
    setError(null);
    setResult(null);
    setBusy("parse");
    try {
      const res = await post("/api/admin/parse", { text });
      const data = await res.json().catch(() => null);
      if (!res.ok) return setError(data?.message ?? "Parsing failed.");
      setParsed((data.items as { item: Record<string, unknown>; error: string | null }[]).map((p) => ({ ...p, include: !p.error })));
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(null);
    }
  };

  const chosen = parsed?.filter((p) => p.include && !p.error) ?? [];

  const publish = async () => {
    setError(null);
    setBusy("publish");
    try {
      const res = await post("/api/admin/publish", { items: chosen.map((p) => p.item), verified });
      const data = await res.json().catch(() => null);
      if (!res.ok) return setError(data?.message ?? "Publishing failed.");
      setResult(data as PublishResult);
      setParsed(null);
      setText("");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader title="Admin Ingest" subtitle="Paste messy messages, review, publish." />

      <div className="grid gap-4 xl:grid-cols-2 xl:items-start">
        <section aria-labelledby="paste-heading" className="card grid gap-3 rounded-xl p-4">
          <h2 id="paste-heading" className="font-semibold">
            1. Paste messages
          </h2>
          <label className="block">
            <span className="sr-only">WhatsApp or Telegram messages</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={14}
              maxLength={40000}
              placeholder="Paste up to 20 WhatsApp/Telegram walk-in messages here, one after another."
              className={`${inputCls} resize-y font-mono text-[13px]`}
            />
          </label>
          <button type="button" onClick={parse} disabled={busy !== null || text.trim().length < 20} className={btnPrimary}>
            <Icon name="sparkle" className="size-4" />
            {busy === "parse" ? "Parsing…" : "Parse with Gemini"}
          </button>
          {error && (
            <p role="alert" className="rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          {result && (
            <p role="status" className="rounded-2xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
              Published {result.inserted} new {result.inserted === 1 ? "drive" : "drives"}. {result.duplicates} already existed
              {result.invalid.length ? `, ${result.invalid.length} rejected` : ""}.
            </p>
          )}
        </section>

        <section aria-labelledby="review-heading" className="card grid gap-3 rounded-xl p-4">
          <h2 id="review-heading" className="font-semibold">
            2. Review and publish
          </h2>
          {!parsed ? (
            <p className="py-6 text-center text-sm text-slate-600">Parsed drives appear here for review before anything is saved.</p>
          ) : parsed.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-600">No walk-in drives were found in that text.</p>
          ) : (
            <>
              <ul className="grid gap-2">
                {parsed.map((p, i) => (
                  <li key={i} className={`rounded-2xl p-3 ${p.error ? "bg-red-50" : "bg-slate-50"}`}>
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={p.include}
                        disabled={Boolean(p.error)}
                        onChange={() => setParsed((list) => list!.map((x, j) => (j === i ? { ...x, include: !x.include } : x)))}
                        className="mt-1 size-5 shrink-0 accent-[var(--color-royal)]"
                      />
                      <span className="min-w-0 text-sm">
                        <span className="block font-semibold">
                          {str(p.item.company) || "Unknown company"} · {str(p.item.role) || "Unknown role"}
                        </span>
                        <span className="block text-slate-600">
                          {str(p.item.date)} · {str(p.item.startTime)}
                          {p.item.endTime ? `–${str(p.item.endTime)}` : ""} · {str(p.item.area)}
                        </span>
                        {(str(p.item.venue) || str(p.item.salary)) && (
                          <span className="block truncate text-xs text-slate-600">{[str(p.item.venue), str(p.item.salary)].filter(Boolean).join(" · ")}</span>
                        )}
                        {p.error && <span className="mt-1 block text-xs font-medium text-red-700">Cannot publish: {p.error}</span>}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-slate-50 p-3">
                <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--color-royal)]" />
                <span className="text-sm text-slate-600">
                  <strong className="font-semibold text-ink">Mark as Verified Drive.</strong> Tick only if you have confirmed these
                  drives yourself. Otherwise they are listed as unverified.
                </span>
              </label>
              <button type="button" onClick={publish} disabled={busy !== null || chosen.length === 0} className={btnPrimary}>
                {busy === "publish" ? "Publishing…" : `Publish ${chosen.length} ${chosen.length === 1 ? "drive" : "drives"}`}
              </button>
            </>
          )}
        </section>
      </div>

      <Queue onUseText={(t) => setText((cur) => (cur ? `${cur}\n\n${t}` : t))} />
    </>
  );
}

function Queue({ onUseText }: { onUseText: (text: string) => void }) {
  const [items, setItems] = useState<Submission[] | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/submissions", { cache: "no-store" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setItems(res?.ok ? (data.submissions as Submission[]) : []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const review = async (id: string, action: "approve" | "reject") => {
    setNote(null);
    const res = await post("/api/admin/submissions", { id, action }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setNote(
      !res?.ok
        ? (data?.message ?? "Could not complete the review.")
        : action === "reject"
          ? "Rejected."
          : data.creditAwarded
            ? "Approved. The student earned +1 credit."
            : data.published
              ? "Approved and published as a Direct Company walk-in."
              : "Approved. That drive was already listed.",
    );
    void load();
  };

  return (
    <section aria-labelledby="queue-heading" className="card mt-4 rounded-xl p-4">
      <h2 id="queue-heading" className="mb-3 font-semibold">
        Submissions to review{items ? ` (${items.length})` : ""}
      </h2>
      <p role="status" className="mb-2 text-sm font-medium text-emerald-700">
        {note ?? ""}
      </p>
      {!items ? (
        <p className="py-4 text-center text-sm text-slate-600">Loading…</p>
      ) : items.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-600">Nothing waiting for review.</p>
      ) : (
        <ul className="grid gap-2">
          {items.map((s) => (
            <li key={s.id} className="grid gap-3 rounded-2xl bg-slate-50 p-3 md:grid-cols-[1fr_auto] md:items-start">
              <div className="min-w-0 text-sm">
                <p className="font-semibold">
                  {s.kind === "student" ? "Student submission" : "Recruiter submission"}
                  <span className="font-normal text-slate-600"> · {s.submittedBy}</span>
                </p>
                {s.kind === "recruiter" && s.payload && (
                  <p className="mt-1 text-slate-600">
                    {str(s.payload.company)} · {str(s.payload.role)} · {str(s.payload.date)} {str(s.payload.startTime)} · {str(s.payload.area)}
                    <span className="block text-xs text-slate-600">
                      Official email: {s.officialEmail} (confirm it by replying before you approve)
                    </span>
                  </p>
                )}
                {s.rawText && <p className="mt-1 max-h-32 overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-2 text-[13px] text-slate-700">{s.rawText}</p>}
                <div className="mt-1 flex flex-wrap gap-3">
                  {s.hasPoster && (
                    <a href={`/api/admin/submissions/${s.id}/poster`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center font-semibold text-royal">
                      View poster
                    </a>
                  )}
                  {s.rawText && (
                    <button type="button" onClick={() => onUseText(s.rawText!)} className="inline-flex min-h-9 items-center font-semibold text-royal">
                      Send text to parser
                    </button>
                  )}
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => review(s.id, "reject")} className={`${btnGhost} min-h-10 px-3`}>
                  Reject
                </button>
                <button type="button" onClick={() => review(s.id, "approve")} className={`${btnPrimary} min-h-10 px-3`}>
                  Approve
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
