import type { Metadata } from "next";
import { ResumeView } from "@/components/ResumeView";

export const metadata: Metadata = { title: "Resume & AI" };

export default function Page() {
  return <ResumeView />;
}
