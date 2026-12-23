import type { Metadata } from "next";
import { ResumeView } from "@/components/ResumeView";

export const metadata: Metadata = { title: "Resume Studio" };

export default function Page() {
  return <ResumeView />;
}
