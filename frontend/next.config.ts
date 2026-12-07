import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // small build file 
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return [{ source: '/', destination: '/events', permanent: false }]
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
