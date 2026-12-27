import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The screen names used in the design documents open the same screens.
  async redirects() {
    return [
      { source: "/home", destination: "/", permanent: false },
      { source: "/paste-drive", destination: "/analyze", permanent: false },
      { source: "/resume-studio", destination: "/resume?tab=pack", permanent: false },
      { source: "/route-fares", destination: "/route", permanent: false },
      { source: "/my-day", destination: "/plan", permanent: false },
      { source: "/gate-pass", destination: "/gatepass", permanent: false },
      { source: "/walk-ins", destination: "/walkins", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        // The service worker must never be served stale, or updates won't roll out.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
