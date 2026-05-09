import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  /** Static HTML in `out/` for Firebase Hosting (Spark / free tier). */
  output: "export",
  images: { unoptimized: true },
  outputFileTracingRoot: path.join(__dirname),
  turbopack: {},
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }
    return config;
  },
};

export default nextConfig;
