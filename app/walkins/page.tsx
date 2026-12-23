import type { Metadata } from "next";
import { WalkinsView } from "@/components/WalkinsView";

export const metadata: Metadata = { title: "Walk-ins" };

export default function Page() {
  return <WalkinsView />;
}
