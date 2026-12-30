import type { NextConfig } from "next";

const headers = {
  // No other site may show the app inside its own page and trick someone into pressing its buttons.
  "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=31536000",
  // shortcut: keeps the test version with its sample shops out of Google, remove this line at the real launch.
  "X-Robots-Tag": "noindex",
};

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: Object.entries(headers).map(([key, value]) => ({ key, value })) }],
};

export default nextConfig;
