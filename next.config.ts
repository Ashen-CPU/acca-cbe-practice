import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Don't use standalone on Vercel — it handles its own output
  // output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
