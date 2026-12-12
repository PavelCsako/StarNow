import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Linkurile vechi merg în continuare: dashboard-urile sunt acum la label, accesul (roster-ul) tot la label,
  // iar drop-ul către fan page-uri la manager.
  async redirects() {
    return [
      { source: "/dashboard", destination: "/label", permanent: false },
      { source: "/manager/artisti", destination: "/label/acces", permanent: false },
      { source: "/artist/drop", destination: "/manager/drop", permanent: false },
    ];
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
