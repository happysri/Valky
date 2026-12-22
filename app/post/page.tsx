import type { Metadata } from "next";
import { PostView } from "@/components/PostView";

export const metadata: Metadata = { title: "Post a Walk-in" };

export default function Page() {
  return <PostView />;
}
