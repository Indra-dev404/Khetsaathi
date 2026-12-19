import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The Geniffy SDK is server-only; keep it out of any client bundle.
  serverExternalPackages: ["geniffy"],
};

export default nextConfig;
