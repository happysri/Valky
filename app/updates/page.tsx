import type { Metadata } from "next";
import { UpdatesView } from "@/components/UpdatesView";

export const metadata: Metadata = { title: "Updates" };

export default function Page() {
  return <UpdatesView />;
}
