import type { Metadata } from "next";
import { PrepView } from "@/components/PrepView";

export const metadata: Metadata = { title: "Pocket Coach" };

export default function Page() {
  return <PrepView />;
}
