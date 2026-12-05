import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Required for containerized deployments like Firebase App Hosting / Cloud Run
  output: "standalone",

  // Experimental Next.js features
  experimental: {
    // If your Next.js version uses PPR / component caching
    ppr: true,
  },

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;