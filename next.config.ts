import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mammoth", "sanitize-html"],
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
