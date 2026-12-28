"use client";

import { useCallback, useEffect, useState } from "react";
import { REPORT_REASONS, REPORTS_TO_HOLD, type ReportReason } from "@/lib/reports";
import { btnGhost } from "./ui";

type Reported = { key: string; total: number; reasons: Partial<Record<ReportReason, number>>; latest: string; held: boolean; decision: "dismissed" | "removed" | null; company: string | null; role: string | null; area: string | null };

/**
 * Listings students reported. A listing is already hidden from students once enough of them
 * report it; the founder then checks with the company and either puts it back or keeps it out.
 */
export function AdminReports() {
  const [rows, setRows] = useState<Reported[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/reports", { cache: "no-store" });
      const data = (await res.json().catch(() => null)) as { reported?: Reported[]; message?: string } | null;
      if (!res.ok || !data?.reported) return setError(data?.message ?? "Could not load reports.");
      setError(null);
      setRows(data.reported);
    } catch {
      setError("Could not reach the server.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (r: Reported, action: "dismiss" | "remove") => {
    const name = r.company ?? r.key;
    if (action === "remove" && !window.confirm(`Keep "${name}" out of the student feed?`)) return;
    setBusy(r.key);
    try {
      const res = await fetch("/api/admin/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ drive: r.key, action }) });
      if (!res.ok) setError(((await res.json().catch(() => null)) as { message?: string } | null)?.message ?? "Could not save the decision.");
      await load();
    } catch {
      setError("Could not reach the server.");
    }
    setBusy(null);
  };

  if (!rows?.length && !error) return null;
  return (
    <section translate="no" data-testid="admin-reports" className="mb-6">
      <h2 className="text-base font-bold tracking-tight">Reported by students ({rows?.length ?? 0})</h2>
      <p className="mt-1 text-sm text-slate-600">
        A listing is hidden from students once {REPORTS_TO_HOLD} of them report it. Check with the company, then decide. Students never see who reported.
      </p>
      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
          {error}
        </p>
      )}
      <ul className="mt-3 grid gap-3">
        {(rows ?? []).map((r) => (
          <li key={r.key} data-testid="report-row" className="card rounded-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[15px] font-bold">{r.company ?? "Listing no longer shown"}</p>
                <p className="text-sm text-slate-600">{[r.role, r.area].filter(Boolean).join(" · ") || r.key}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${r.held ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-700"}`}>
                {r.decision === "removed" ? "Removed" : r.held ? "Hidden from students" : "Still listed"}
              </span>
            </div>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {REPORT_REASONS.filter((x) => r.reasons[x.key]).map((x) => (
                <li key={x.key} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                  {x.label} <span className="num">× {r.reasons[x.key]}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" disabled={busy === r.key} onClick={() => void decide(r, "dismiss")} className={`${btnGhost} min-h-11`} data-testid="report-dismiss">
                Keep listed
              </button>
              <button
                type="button"
                disabled={busy === r.key || r.decision === "removed"}
                onClick={() => void decide(r, "remove")}
                className="min-h-11 rounded-full border border-red-300 bg-white px-3 text-sm font-semibold text-red-700 disabled:opacity-60"
                data-testid="report-remove"
              >
                Remove listing
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
