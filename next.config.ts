import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} blob:`,
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://images.unsplash.com https://tiles.openfreemap.org",
  "font-src 'self' data: https://tiles.openfreemap.org",
  `connect-src 'self' https://tiles.openfreemap.org https://nominatim.openstreetmap.org${isDev ? " ws: wss:" : ""}`,
  "media-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'"
].join("; ");

const globalSecurityHeaders = [
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy
  },
  {
    key: "X-Frame-Options",
    value: "SAMEORIGIN"
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff"
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin"
  },
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(self), geolocation=(self)"
  },
  {
    key: "Cross-Origin-Opener-Policy",
    value: "same-origin"
  },
  ...(isDev
    ? []
    : [
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000; includeSubDomains"
        }
      ])
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: ["*.trycloudflare.com", "192.168.1.*", "192.168.0.*"],
  serverExternalPackages: ["pg", "@prisma/adapter-pg", "@huggingface/transformers", "onnxruntime-node", "sharp"],
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 3600,
    // Kept strictly for static local fallback SVG with forced attachment + sandbox CSP
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com"
      }
    ]
  },
  experimental: {
    agentUpgrade: "security"
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: globalSecurityHeaders
      },
      {
        // Enforce no-cache and no-store for all dynamic API endpoints
        source: "/api/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate, proxy-revalidate"
          },
          {
            key: "Pragma",
            value: "no-cache"
          },
          {
            key: "Expires",
            value: "0"
          }
        ]
      },
      {
        // Strict isolated sandbox CSP for authenticated private chat attachments
        source: "/api/chat/files/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "default-src 'none'; sandbox"
          }
        ]
      }
    ];
  }
};

export default nextConfig;
