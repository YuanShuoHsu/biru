// https://nextjs.org/docs/app/guides/testing/playwright
// https://playwright.dev/docs/auth
// https://playwright.dev/docs/test-configuration
// https://playwright.dev/docs/test-timeouts

import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3000";

export default defineConfig({
  testDir: "./e2e",
  testIgnore: "**/e2e/stage/**",
  timeout: 60_000,
  // GitHub 的機器上 Safari 較慢，預設的 5 秒不夠
  expect: { timeout: process.env.CI ? 15_000 : 5_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    locale: "zh-TW",
    timezoneId: "Asia/Taipei",
    // 平滑捲動時按鈕還在移動，Safari 的點擊會落空
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "setup", teardown: "teardown", testMatch: /.*\.setup\.ts/ },
    {
      name: "teardown",
      testMatch: /.*\.teardown\.ts/,
      use: { ...devices["Pixel 7"] },
    },
    {
      name: "Mobile Chrome",
      use: { ...devices["Pixel 7"] },
      dependencies: ["setup"],
    },
    {
      name: "Mobile Safari",
      use: { ...devices["iPhone 15"] },
      dependencies: ["setup"],
    },
  ],
  webServer: [
    {
      command: process.env.CI ? "pnpm start" : "pnpm dev",
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      command: "node e2e/storage.mts",
      url: "http://localhost:3003",
      reuseExistingServer: !process.env.CI,
    },
    ...(process.env.CI
      ? [
          {
            command:
              "node --import ./e2e/sleeping-api.mts node_modules/next/dist/bin/next start -p 3004",
            url: "http://localhost:3004/manifest.webmanifest",
          },
        ]
      : []),
  ],
});
