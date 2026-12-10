import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Templates + shared schema are TS source in the renderer workspace.
  transpilePackages: ["@propreel/renderer"],
};

export default nextConfig;
