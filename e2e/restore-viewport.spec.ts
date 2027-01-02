import { type Page, devices, expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";

const KEYBOARD_HEIGHT = 336;

test.use({
  userAgent: devices["iPhone 15"].userAgent,
  viewport: { width: 393, height: 400 },
});

// Playwright 沒有螢幕鍵盤，只能模擬 iOS 收起鍵盤後沒有歸位的數值
const displaceViewport = (page: Page) =>
  page.evaluate((offsetTop) => {
    Object.defineProperty(window.visualViewport, "offsetTop", {
      configurable: true,
      get: () => offsetTop,
    });
    window.visualViewport?.dispatchEvent(new Event("resize"));
  }, KEYBOARD_HEIGHT);

const recordScrolls = (page: Page) =>
  page.evaluate(() => {
    const scrollBy = window.scrollBy.bind(window) as (
      options: ScrollToOptions,
    ) => void;
    const tops: number[] = [];
    Object.assign(window, {
      nudges: tops,
      scrollBy: (options: ScrollToOptions) => {
        tops.push(options.top ?? 0);
        scrollBy(options);
      },
    });
  });
const nudges = (page: Page) =>
  page.evaluate(() => (window as unknown as { nudges: number[] }).nudges);

test("puts the page back once the keyboard is closed", async ({ page }) => {
  await page.goto("/zh-TW/auth/sign-in");
  const email = page.getByRole("textbox", { name: auth.email.label });
  await expect(email).toBeVisible();
  await page.waitForLoadState("networkidle");
  await recordScrolls(page);

  await email.focus();
  const scrollY = await page.evaluate(() => window.scrollY);
  await displaceViewport(page);
  await page.waitForTimeout(1_000);
  expect(await nudges(page)).toEqual([]);

  await email.blur();
  await expect.poll(async () => (await nudges(page)).length).toBe(2);
  await page.waitForTimeout(1_000);
  const [first, second] = await nudges(page);
  expect(first + second).toBe(0);
  expect(await nudges(page)).toHaveLength(2);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
});
