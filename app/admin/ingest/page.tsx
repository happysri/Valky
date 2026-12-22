import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AdminIngest } from "@/components/AdminIngest";
import { SESSION_COOKIE, userFromToken } from "@/lib/server/auth";
import { backendConfigured } from "@/lib/server/db";

export const metadata: Metadata = { title: "Admin Ingest", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Server-side gate: anyone who is not a signed-in admin gets a plain 404. */
export default async function Page() {
  if (!backendConfigured()) notFound();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const user = await userFromToken(token).catch(() => null);
  if (!user?.isAdmin) notFound();
  return <AdminIngest />;
}
