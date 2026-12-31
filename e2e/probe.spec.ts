import { type Page, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";

import { COUNTER_PATH, MENU_PATH, scanOrderQr } from "./fixtures";

test.use({
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1",
});

const state = (page: Page) =>
  page.evaluate(() => {
    const nav = window.navigation as unknown as
      | {
          canGoBack: boolean;
          currentEntry: { index: number; url: string } | null;
          entries: () => { url: string }[];
        }
      | undefined;
    return JSON.stringify({
      has: !!nav,
      canGoBack: nav?.canGoBack,
      index: nav?.currentEntry?.index,
      url: nav?.currentEntry?.url,
      entries: nav?.entries().map(({ url }) => url),
      history: window.history.length,
      standalone: window.matchMedia("(display-mode: standalone)").matches,
      keys: Object.keys(localStorage),
    });
  });

const report = async (
  page: Page,
  name: string,
  open: () => Promise<unknown>,
) => {
  const start = Date.now();
  await open();
  const loaded = Date.now() - start;
  console.log(`PROBE ${name} loaded=${loaded}`, await state(page));
  const shown = await page
    .getByRole("status")
    .filter({ hasText: appBar.swipeBack.title })
    .waitFor({ timeout: 20_000 })
    .then(() => Date.now() - start - loaded)
    .catch(() => "never");
  console.log(`PROBE ${name} hint=${shown}`, page.url(), await state(page));
};

test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window);
    window.matchMedia = (media) =>
      matchMedia(media === "(display-mode: standalone)" ? "all" : media);
  });
  await page.goto("/zh-TW/company/about");
  console.log("PROBE about", await state(page));
});

test("qr", async ({ page }) => {
  await report(page, "qr", () => scanOrderQr(page, "counter"));
  await report(page, "qr-reload", () => page.reload());
});
test("qr by location", async ({ page }) => {
  await report(page, "counter", () => page.goto(COUNTER_PATH));
  await report(page, "counter-then-qr", () => scanOrderQr(page, "counter"));
});
for (const run of [1, 2, 3])
  test(`menu ${run}`, async ({ page }) => {
    await report(page, `menu${run}`, () => page.goto(MENU_PATH));
  });
test("sign-up", async ({ page }) => {
  await report(page, "sign-up", () => page.goto("/zh-TW/auth/sign-up"));
});
