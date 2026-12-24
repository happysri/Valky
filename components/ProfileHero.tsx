"use client";

import Link from "next/link";
import { EMPTY_IDS, KEYS, useHydrated, useStored } from "@/lib/hooks";
import { displayIdentity } from "@/lib/identity";
import { NO_JOURNEY, NO_MOCKS, type Journey } from "@/lib/progress";
import { useAuth } from "./Auth";
import { useReadiness } from "./DayProgressTracker";
import { Icon } from "./icons";

const initials = (name: string) =>
  name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "V";

/** The top of Profile: who you are, what you hold, and how far today's preparation has got. */
export function ProfileHero() {
  const auth = useAuth();
  const hydrated = useHydrated();
  const { steps, doneCount } = useReadiness();
  const [saved] = useStored<string[]>(KEYS.saved, EMPTY_IDS);
  const [journey] = useStored<Journey>(KEYS.journey, NO_JOURNEY);
  const [mocks] = useStored<string[]>(KEYS.mocks, NO_MOCKS);

  const signedIn = auth.status === "user" && auth.user;
  const name = signedIn ? auth.user!.name || displayIdentity(auth.user!.email).split("@")[0]! : "Guest";
  const sub = signedIn ? displayIdentity(auth.user!.email) : auth.status === "anon" ? "Sign in to back up your plan" : "Your plan is saved on this phone";
  const entries = hydrated ? Object.values(journey) : [];
  const stats = [
    { label: "Saved", value: hydrated ? saved.length : 0 },
    { label: "Attended", value: entries.length },
    { label: "Finals", value: entries.filter((e) => e.finalAt).length },
    { label: "Mocks", value: hydrated ? mocks.length : 0 },
  ];
  const nextStep = steps.find((s) => !s.done);

  return (
    <section aria-label="Your profile" data-testid="profile-hero" className="card mb-4 rounded-3xl p-4">
      <div className="flex items-center gap-3.5">
        <span aria-hidden="true" data-testid="avatar" className="flex size-14 shrink-0 items-center justify-center rounded-full bg-tint font-[family-name:var(--font-heading)] text-lg font-extrabold text-royal">
          {initials(name)}
        </span>
        {/* min-w-0 lets a long name or email shorten with an ellipsis instead of pushing the card wider. */}
        <div className="min-w-0 flex-1">
          <h2 data-testid="profile-name" className="truncate text-lg font-extrabold">
            {name}
          </h2>
          <p data-testid="profile-id" className="truncate text-[13px] text-slate-600">
            {sub}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-semibold">
        {signedIn ? (
          <>
            <button type="button" onClick={auth.openUpgrade} className="num rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-verified-ink">
              {auth.credits} {auth.credits === 1 ? "credit" : "credits"}
            </button>
            <span className="rounded-full bg-tint px-2.5 py-1 text-royal">{auth.user!.pass ? "Placement Pass" : "Free plan"}</span>
            {auth.user!.isAdmin && (
              <>
                <Link href="/admin/queue" className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-900">
                  Review queue
                </Link>
                <Link href="/admin/ingest" className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-900">
                  Admin
                </Link>
              </>
            )}
          </>
        ) : (
          auth.status === "anon" && (
            <button type="button" onClick={auth.openAuth} className="rounded-full bg-tint px-2.5 py-1 text-royal">
              Sign in · 1 free credit
            </button>
          )
        )}
      </div>

      <dl className="mt-4 grid grid-cols-4 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-line bg-mist px-1 py-2 text-center">
            <dd className="num text-lg font-bold leading-none text-ink">{s.value}</dd>
            <dt className="mt-1 truncate text-[11px] font-medium text-slate-600">{s.label}</dt>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3 text-[13px]">
        <p className="font-semibold text-slate-600">
          Today&rsquo;s readiness <span className="num font-bold text-ink">{doneCount}/4</span>
        </p>
        {nextStep ? (
          <Link href={nextStep.href} data-testid="next-step" className="inline-flex min-h-9 items-center gap-1 rounded-full bg-royal px-3.5 font-semibold text-white">
            Next: {nextStep.label}
            <Icon name="chevron" className="size-3.5 -rotate-90" />
          </Link>
        ) : (
          <span className="inline-flex min-h-9 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 font-semibold text-verified-ink">
            <Icon name="check" className="size-3.5" />
            Ready to walk in
          </span>
        )}
      </div>
    </section>
  );
}
