import type { Metadata } from "next";
import { NearbyView } from "@/components/NearbyView";

export const metadata: Metadata = { title: "Print & Food" };

export default function Page() {
  return <NearbyView />;
}
