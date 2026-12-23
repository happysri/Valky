import type { Metadata } from "next";
import { GatePassView } from "@/components/GatePassView";

export const metadata: Metadata = { title: "Gate Pass" };

export default function Page() {
  return <GatePassView />;
}
