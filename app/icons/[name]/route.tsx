import { ImageResponse } from "next/og";
import { IconMark } from "@/lib/icon-mark";

export const dynamic = "force-static";
export const dynamicParams = false;

const ICONS: Record<string, { size: number; maskable: boolean }> = {
  "icon-192.png": { size: 192, maskable: false },
  "icon-512.png": { size: 512, maskable: false },
  "maskable-512.png": { size: 512, maskable: true },
};

export function generateStaticParams() {
  return Object.keys(ICONS).map((name) => ({ name }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const spec = ICONS[name];
  if (!spec) return new Response("Not found", { status: 404 });
  return new ImageResponse(<IconMark size={spec.size} maskable={spec.maskable} />, {
    width: spec.size,
    height: spec.size,
  });
}
