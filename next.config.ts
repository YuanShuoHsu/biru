// https://next-intl.dev/docs/getting-started/app-router

import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import { API_ORDER_MODE, ORDER_MODE } from "./constants/orderMode";

const ORDER_QR_MODES = [
  { mode: ORDER_MODE.Counter, tokenParam: "modeToken" },
  { mode: ORDER_MODE.DineIn, tokenParam: "tableToken" },
  { mode: ORDER_MODE.DriveThru, tokenParam: "modeToken" },
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  experimental: {
    agentUpgrade: "security",
  },
  partialPrefetching: true,
  // https://nextjs.org/docs/app/api-reference/config/next-config-js/typescript
  // e2e 的 build 不重做型別檢查，CI 的 check 已經跑過 tsc
  typescript: {
    ignoreBuildErrors: process.env.SKIP_TYPE_CHECK === "true",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // https://nextjs.org/docs/app/guides/progressive-web-apps#8-securing-your-application
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/_next/static/service-worker/sw.js",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self'",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/:locale/auth/points/tier",
        destination: "/:locale/auth/member-tier",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      ...ORDER_QR_MODES.map(({ mode, tokenParam }) => ({
        source: `/:locale/order/${mode}/:organizationSlug`,
        has: [{ type: "query" as const, key: tokenParam }],
        destination: `${process.env.NEXT_PUBLIC_NEST_URL}/api/organizations/:organizationSlug/order-qr?mode=${API_ORDER_MODE[mode]}`,
      })),
      {
        source: "/api/organizations/:organizationSlug/waitlist/qr",
        destination: `${process.env.NEXT_PUBLIC_NEST_URL}/api/organizations/:organizationSlug/waitlist/qr`,
      },
    ];
  },
  // 暫時的假資料記得刪掉
  // https://nextjs.org/docs/app/api-reference/components/image#remotepatterns
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
      ...(process.env.S3_PUBLIC_URL
        ? [new URL(`${process.env.S3_PUBLIC_URL.replace(/\/+$/, "")}/**`)]
        : []),
    ],
  },
};

const withNextIntl = createNextIntlPlugin();

// https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/
export default withSentryConfig(withNextIntl(nextConfig), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  // 沒設 token 時 build 照常，只是不上傳 source map
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  widenClientFileUpload: true,
});
