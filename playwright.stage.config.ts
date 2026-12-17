// https://playwright.dev/docs/test-configuration
// https://playwright.dev/docs/api/class-testconfig

import { defineConfig, devices } from "@playwright/test";

import baseConfig from "./playwright.config";

const baseURL = process.env.E2E_STAGE_URL;
if (!baseURL) throw new Error("E2E_STAGE_URL is required");

export default defineConfig({
  ...baseConfig,
  testDir: "./e2e/stage",
  testIgnore: [],
  // 每次執行都是一筆真的測試刷卡，失敗時不自動重付
  retries: 0,
  workers: 1,
  timeout: 5 * 60_000,
  use: { ...baseConfig.use, baseURL, trace: "on" },
  projects: [{ name: "Mobile Chrome", use: { ...devices["Pixel 7"] } }],
  webServer: undefined,
});
