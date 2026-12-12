import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Dashboard-ul a devenit tab-ul „Rezultate” din manager; linkurile vechi merg în continuare.
  async redirects() {
    return [{ source: "/dashboard", destination: "/manager/rezultate", permanent: false }];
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
