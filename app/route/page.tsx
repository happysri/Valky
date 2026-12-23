import type { Metadata } from "next";
import { RouteView } from "@/components/RouteView";

export const metadata: Metadata = { title: "Route & Fares" };

export default function Page() {
  return <RouteView />;
}
