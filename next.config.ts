import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The floating developer badge covers the phone layout. Errors still show.
  devIndicators: false,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
