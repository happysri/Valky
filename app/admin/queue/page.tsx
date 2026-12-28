import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AdminQueue, AdminSignIn } from "@/components/AdminQueue";
import { AdminReports } from "@/components/AdminReports";
import { SESSION_COOKIE, userFromToken } from "@/lib/server/auth";
import { backendConfigured } from "@/lib/server/db";

export const metadata: Metadata = { title: "Review Queue", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Server-side gate. Signed out: a sign-in form (email and password). Signed in without
 * admin rights: a plain 404. The data itself comes from /api/admin/queue, which checks again.
 */
export default async function Page() {
  if (!backendConfigured()) notFound();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const user = await userFromToken(token).catch(() => null);
  if (!user) return <AdminSignIn />;
  if (!user.isAdmin) notFound();
  return (
    <>
      <AdminReports />
      <AdminQueue />
    </>
  );
}
