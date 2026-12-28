import type { Metadata } from "next";
import { GatePassView } from "@/components/GatePassView";

export const metadata: Metadata = { title: "Drive Card" };

export default function Page() {
  return <GatePassView />;
}
