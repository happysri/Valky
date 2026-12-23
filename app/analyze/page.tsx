import type { Metadata } from "next";
import { AnalyzeView } from "@/components/AnalyzeView";

export const metadata: Metadata = { title: "Paste Drive" };

export default function Page() {
  return <AnalyzeView />;
}
