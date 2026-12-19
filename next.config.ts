import type { NextConfig } from "next";

const adminSecurityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
];
const adminHeaderRules = [
  { source: '/api/admin/:path*', headers: [{ key: 'Cache-Control', value: 'private, no-store' }] },
  { source: '/api/platform-admin/:path*', headers: [{ key: 'Cache-Control', value: 'private, no-store' }] },
  { source: '/platform-admin/:path*', headers: [{ key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" }, { key: 'Cache-Control', value: 'private, no-store' }] },
  { source: '/:path*', headers: adminSecurityHeaders },
  { source: '/admin/:path*', headers: [{ key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" }, { key: 'Cache-Control', value: 'private, no-store' }] },
];

const nextConfig: NextConfig = {
  eslint: {
    // Warning: This allows production builds to successfully complete even if
    // your project has ESLint errors.
    ignoreDuringBuilds: true,
  },
  typescript: {
    // !! WARN !!
    // Dangerously allow production builds to successfully complete even if
    // your project has type errors.
    // !! WARN !!
    ignoreBuildErrors: true,
  },
  experimental: {
    // Match the existing 2 GB Appwrite builder instead of spawning many workers.
    webpackMemoryOptimizations: true,
    cpus: 1,
    serverActions: {},
    optimizePackageImports: ['framer-motion', 'lucide-react', 'sonner'],
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 86400, // 1 day
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "fra.cloud.appwrite.io",
        pathname: "/v1/storage/buckets/**/files/**/view",
      },
      {
        protocol: "https",
        hostname: "fra.cloud.appwrite.io",
        pathname: "/v1/storage/buckets/**/files/**/preview",
      },
      {
        protocol: "https",
        hostname: "cloud.appwrite.io",
        pathname: "/v1/storage/buckets/**/files/**/view",
      },
      {
        protocol: "https",
        hostname: "cloud.appwrite.io",
        pathname: "/v1/storage/buckets/**/files/**/preview",
      },
      {
        protocol: "https",
        hostname: "storage.example.com",
        pathname: "/v1/storage/buckets/**/files/**/view",
      },
      {
        protocol: "https",
        hostname: "storage.example.com",
        pathname: "/v1/storage/buckets/**/files/**/preview",
      },
      // Allow external product images from ImageKit
      {
        protocol: "https",
        hostname: "ik.imagekit.io",
        pathname: "/**",
      },
    ],
  },
  async rewrites() {
    return [
      { source: '/store', destination: '/storefront' },
      { source: '/placeholder.svg', destination: '/placeholder.svg' },
      { source: '/placeholder.svg', destination: '/placeholder.svg' },
    ];
  },
  async headers() {
    return [...adminHeaderRules,
      ...['/images/visor-loader-v2.webp', '/images/IMG_2793-v2.webp'].map(source => ({ source, headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] })),
      ...(process.env.APP_ENV === "preview" ? [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }] : []),
      { source: "/:path*", has: [{ type: "host", value: "blingd\\.appwrite\\.network" }], headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      {
        source: "/.well-known/apple-developer-merchantid-domain-association",
        headers: [{ key: "Content-Type", value: "application/text" }],
      },
    ];
  },
  compress: true,
  poweredByHeader: false,
  generateEtags: true,
};

export default nextConfig;
