// https://next-intl.dev/docs/getting-started/app-router

import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import { ECPAY_SDK_DEPENDENCIES, ECPAY_SDK_URLS } from "./constants/ecpay";
import { API_ORDER_MODE, ORDER_MODE } from "./constants/orderMode";

const ORDER_QR_MODES = [
  { mode: ORDER_MODE.Counter, tokenParam: "modeToken" },
  { mode: ORDER_MODE.DineIn, tokenParam: "tableToken" },
  { mode: ORDER_MODE.DriveThru, tokenParam: "modeToken" },
];

const originOf = (url?: string) => (url ? [new URL(url).origin] : []);

const API_ORIGINS = originOf(process.env.NEXT_PUBLIC_NEST_URL);
const STORAGE_ORIGINS = originOf(process.env.S3_PUBLIC_URL);
const ECPAY_ORIGINS = Object.values(ECPAY_SDK_URLS).flatMap(originOf);

// 套件在 web worker 裡從這個網址載入自己，升級套件時要一起改版本
const IMAGE_COMPRESSION_WORKER_URL =
  "https://cdn.jsdelivr.net/npm/browser-image-compression@2.0.2/dist/browser-image-compression.js";

// https://nextjs.org/docs/app/guides/content-security-policy#without-nonces
// 綠界 SDK 會插入行內 script，不能改用 nonce
const CONTENT_SECURITY_POLICY = {
  "default-src": ["'self'"],
  "script-src": [
    "'self'",
    "'unsafe-inline'",
    "'wasm-unsafe-eval'",
    ...(process.env.NODE_ENV === "development" ? ["'unsafe-eval'"] : []),
    IMAGE_COMPRESSION_WORKER_URL,
    ...ECPAY_SDK_DEPENDENCIES.map(({ src }) => src),
    ...ECPAY_ORIGINS,
    "https://applepay.cdn-apple.com",
  ],
  "style-src": ["'self'", "'unsafe-inline'", ...ECPAY_ORIGINS],
  "img-src": [
    "'self'",
    "blob:",
    "data:",
    ...STORAGE_ORIGINS,
    "https://*.googleusercontent.com",
    ...ECPAY_ORIGINS,
  ],
  "font-src": ["'self'", ...ECPAY_ORIGINS, "https://applepay.cdn-apple.com"],
  "media-src": ["'self'", "blob:", ...STORAGE_ORIGINS],
  "connect-src": [
    "'self'",
    "blob:",
    "data:",
    ...API_ORIGINS,
    ...API_ORIGINS.map((origin) => origin.replace(/^http/, "ws")),
    ...STORAGE_ORIGINS,
    ...ECPAY_ORIGINS,
    ...originOf(process.env.NEXT_PUBLIC_SENTRY_DSN),
  ],
  "frame-src": ["https://www.google.com", ...ECPAY_ORIGINS],
  "worker-src": ["'self'", "blob:"],
  // Chrome 連送出表單後的轉址也會檢查，綠界會再轉到各家支付的網域
  "form-action": ["'self'", "https:"],
};

const ENFORCED_POLICY = {
  "base-uri": ["'self'"],
  "frame-ancestors": ["'none'"],
  "object-src": ["'none'"],
};

const toPolicy = (directives: Record<string, string[]>) =>
  Object.entries(directives)
    .map(([name, sources]) => [name, ...sources].join(" "))
    .join("; ");

const CONTENT_SECURITY_POLICY_HEADERS =
  process.env.CSP_ENFORCE === "true"
    ? [
        {
          key: "Content-Security-Policy",
          value: toPolicy({ ...CONTENT_SECURITY_POLICY, ...ENFORCED_POLICY }),
        },
      ]
    : [
        { key: "Content-Security-Policy", value: toPolicy(ENFORCED_POLICY) },
        {
          key: "Content-Security-Policy-Report-Only",
          value: toPolicy(CONTENT_SECURITY_POLICY),
        },
      ];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // https://nextjs.org/docs/app/api-reference/functions/cacheLife#custom-cache-profiles
  cacheLife: {
    // 不設 expire：過期後第一位訪客要等頁面重新產生，後端沒回應時會變成錯誤頁
    storefront: { revalidate: 60 },
  },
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
          {
            key: "Permissions-Policy",
            value:
              "camera=(self), geolocation=(), microphone=(), browsing-topics=()",
          },
          ...CONTENT_SECURITY_POLICY_HEADERS,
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
      {
        source: "/:locale/auth/points/store",
        destination: "/:locale/rewards",
        permanent: true,
      },
      {
        source: "/:locale/auth/prepaid-tickets",
        destination: "/:locale/vouchers",
        permanent: true,
      },
      {
        source: "/:locale/auth/coupons/:path*",
        destination: "/:locale/vouchers/:path*",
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
  // https://nextjs.org/docs/app/api-reference/components/image#remotepatterns
  images: {
    remotePatterns: process.env.S3_PUBLIC_URL
      ? [new URL(`${process.env.S3_PUBLIC_URL.replace(/\/+$/, "")}/**`)]
      : [],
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
