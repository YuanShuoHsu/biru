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
  // repo 是公開的，trace 會把通過 stage 保護的 cookie 一起放進 artifact
  use: {
    ...baseConfig.use,
    actionTimeout: 30_000,
    baseURL,
    screenshot: "on",
    trace: "off",
    video: "on",
  },
  projects: [{ name: "Mobile Chrome", use: { ...devices["Pixel 7"] } }],
  webServer: undefined,
});
