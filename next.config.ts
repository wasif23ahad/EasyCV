import type { NextConfig } from "next";
import { buildSecurityHeaders } from "./src/lib/security/headers";

const isProduction = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["pdfjs-dist", "mammoth", "playwright"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: buildSecurityHeaders({ isProduction }).filter((header) => header.key !== "Content-Security-Policy"),
      },
    ];
  },
};

export default nextConfig;
