import { redirect } from "next/navigation";

/** The old dashboard: its pieces now live under My Day and Profile. */
export default function Page() {
  redirect("/profile#progress");
}
