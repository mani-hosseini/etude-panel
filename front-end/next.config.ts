import type { NextConfig } from "next";

const apiProxyTarget = process.env.API_PROXY_TARGET?.replace(/\/$/, "");
const salesProxyTarget = process.env.SALES_API_PROXY_TARGET?.replace(/\/$/, "");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: [
    "lightningcss",
    "lightningcss-linux-x64-gnu",
    "@tailwindcss/oxide",
  ],
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "motion"],
    serverActions: {
      bodySizeLimit: "12mb",
    },
    proxyClientMaxBodySize: "66mb",
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  async rewrites() {
    const rules: { source: string; destination: string }[] = [];
    if (salesProxyTarget) {
      rules.push(
        {
          source: "/api/v1/admin/piano-sales",
          destination: `${salesProxyTarget}/api/v1/admin/piano-sales`,
        },
        {
          source: "/api/v1/admin/piano-sales/:path*",
          destination: `${salesProxyTarget}/api/v1/admin/piano-sales/:path*`,
        },
      );
    }
    if (!apiProxyTarget) return rules;
    return [
      ...rules,
      {
        source: "/api/v1/:path*",
        destination: `${apiProxyTarget}/api/v1/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${apiProxyTarget}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
