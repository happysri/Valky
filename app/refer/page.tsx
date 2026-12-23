import type { Metadata } from "next";
import { ReferView } from "@/components/ReferView";

export const metadata: Metadata = { title: "Refer & Earn" };

export default function Page() {
  return <ReferView />;
}
