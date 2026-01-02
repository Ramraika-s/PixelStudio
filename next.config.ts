import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['image-js', 'bresenham-zingl'],
  
  typescript: {
    ignoreBuildErrors: false,
  },
  
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
    ],
  },
  
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          },
          {
            key: 'Cross-Origin-Embedder-Policy',
            value: 'require-corp',
          },
        ],
      },
    ];
  },

  // --- ADD THIS BLOCK TO FIX BUILD ERRORS ---
  webpack: (config, { isServer }) => {
    // 1. Fix for SVGO trying to import 'fs' in the browser
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        os: false,
      };
    }

    // 2. Fix for bresenham-zingl (used by image-js) ESM/UMD mismatch
    config.module.rules.push({
      test: /node_modules\/bresenham-zingl/,
      type: "javascript/auto",
    });

    return config;
  },
};

export default nextConfig;