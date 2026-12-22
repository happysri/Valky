import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <div className="glass mx-auto mt-10 max-w-md rounded-3xl px-6 py-10 text-center">
      <h1 className="text-xl font-bold">You are offline</h1>
      <p className="mt-2 text-sm text-slate-500">
        Your saved route and resume are stored on this device and still available.
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <Link href="/plan" className="inline-flex min-h-11 items-center rounded-2xl bg-royal px-4 text-sm font-semibold text-white">
          Open route plan
        </Link>
        <Link href="/resume" className="inline-flex min-h-11 items-center rounded-2xl border border-slate-200 bg-white/70 px-4 text-sm font-semibold">
          Open resume
        </Link>
      </div>
    </div>
  );
}
