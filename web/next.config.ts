import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@novalife/core'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
