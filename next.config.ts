import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Only ACURATA is sold now, so the brand pages are gone.
  async redirects() {
    return [
      { source: "/branduri", destination: "/produse", permanent: false },
      { source: "/branduri/:slug", destination: "/produse", permanent: false },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
    ],
  },
};

export default nextConfig;
