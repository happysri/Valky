import type { Metadata } from "next";
import { InterviewView } from "@/components/InterviewView";

export const metadata: Metadata = { title: "Mock Interview" };

export default function Page() {
  return <InterviewView />;
}
