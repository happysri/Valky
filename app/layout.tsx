import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { ServiceWorker } from "@/components/ServiceWorker";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Valky — Walk • Verify • Print • Travel", template: "%s · Valky" },
  description:
    "Find verified walk-in interviews, plan your route between venues, and build and print your resume.",
  applicationName: "Valky",
  appleWebApp: { capable: true, title: "Valky", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#F5F6F8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/** Runs before paint: whether this device has already been through the welcome screens. */
const BOOT = `try{if(localStorage.getItem("valky.onboarded")==="true")document.documentElement.classList.add("ob")}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The script below adds a class to <html> before the first paint, so React must not treat them as a mismatch.
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`} suppressHydrationWarning>
      <body className="font-sans text-ink">
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
        <AppShell>{children}</AppShell>
        <ServiceWorker />
      </body>
    </html>
  );
}
