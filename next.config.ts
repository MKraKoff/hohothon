import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // AGENTS.md holds the team's own rules; keep next dev from writing into it.
  agentRules: false,
  experimental: {
    agentFeedback: false,
    agentUpgrade: false,
  },
  cacheComponents: true,
  partialPrefetching: true,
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
