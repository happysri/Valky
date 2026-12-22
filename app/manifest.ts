import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Valky",
    short_name: "Valky",
    description: "Walk • Verify • Print • Travel. Find verified walk-in interviews, plan your route and print your resume.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F6F8FB",
    theme_color: "#F6F8FB",
    categories: ["business", "productivity", "travel"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Walk-ins", url: "/" },
      { name: "Route Plan", url: "/plan" },
      { name: "Resume & AI", url: "/resume" },
      { name: "Updates", url: "/updates" },
    ],
  };
}
