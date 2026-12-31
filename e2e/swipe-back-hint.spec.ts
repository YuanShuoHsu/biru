import { type Page, expect, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import company from "../messages/zh-TW/company.json";
import dialog from "../messages/zh-TW/dialog.json";
import home from "../messages/zh-TW/home.json";
import order from "../messages/zh-TW/order.json";
import tablet from "../messages/zh-TW/tablet.json";

import {
  COUNTER_PATH,
  MENU_PATH,
  OWNER_STATE,
  addLatteWithOatMilk,
  fillCashCheckout,
  placeOrder,
  scanOrderQr,
} from "./fixtures";
import { TABLETS_URL, TABLET_PATH, homeTitle, pairTablet } from "./tablets";

const PLANS_PATH = "/zh-TW/prepaid";
const IPHONE_USER_AGENT =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1";

const hintCard = (page: Page, title: string) =>
  page.getByRole("status").filter({ hasText: title });
const swipeHint = (page: Page) => hintCard(page, appBar.swipeBack.title);
// 手機 Safari 在忙碌的機器上載入菜單頁較慢
const expectSwipeHint = (page: Page) =>
  expect(swipeHint(page)).toBeVisible({ timeout: 15_000 });
const closeHint = (page: Page, title: string) =>
  hintCard(page, title).getByRole("button", { name: dialog.close }).click();

// Playwright 與 CDP 都不能模擬 display-mode
const openAsInstalled = (page: Page) =>
  page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window);
    window.matchMedia = (media) =>
      matchMedia(media === "(display-mode: standalone)" ? "all" : media);
  });

test.use({ userAgent: IPHONE_USER_AGENT });

test("explains the swipe once after the first page change", async ({
  page,
}) => {
  await openAsInstalled(page);
  await page.goto(PLANS_PATH);
  const planLink = page
    .locator(`a[href*="${PLANS_PATH}/"]:not([href$="/rewards"])`)
    .visible()
    .first();
  await expect(planLink).toBeVisible();
  await page.waitForTimeout(2_000);
  await expect(swipeHint(page)).toHaveCount(0);

  await planLink.click();
  await page.waitForURL("**/auth/sign-in?**");
  await closeHint(page, appBar.swipeBack.title);
  await expect(swipeHint(page)).toHaveCount(0);

  await page.goBack();
  await page.waitForURL(({ pathname }) => pathname === PLANS_PATH);
  await planLink.click();
  await page.waitForURL("**/auth/sign-in?**");
  await page.waitForTimeout(2_000);
  await expect(swipeHint(page)).toHaveCount(0);
});

test("keeps explaining the swipe across pages until the guest closes it", async ({
  page,
}) => {
  await openAsInstalled(page);
  await page.goto(PLANS_PATH);
  await page
    .locator(`a[href*="${PLANS_PATH}/"]:not([href$="/rewards"])`)
    .visible()
    .first()
    .click();
  await page.waitForURL("**/auth/sign-in?**");
  await expectSwipeHint(page);

  await page.goBack();
  await page.waitForURL(({ pathname }) => pathname === PLANS_PATH);
  await page.waitForTimeout(2_000);
  await expectSwipeHint(page);

  await page.goto(MENU_PATH);
  await expectSwipeHint(page);
});

test("keeps the cart bar and the item dialog clear of the swipe hint", async ({
  page,
}) => {
  await openAsInstalled(page);
  await page.goto("/zh-TW/company/about");
  await page.goto(MENU_PATH);
  await expectSwipeHint(page);
  await addLatteWithOatMilk(page);

  const checkout = page.getByRole("link", { name: order.cart.next }).visible();
  for (const top of [0, 100_000]) {
    await page.evaluate((y) => window.scrollTo(0, y), top);
    await expect(async () => {
      const hint = await swipeHint(page).boundingBox();
      const button = await checkout.boundingBox();
      expect(hint!.y + hint!.height).toBeLessThan(button!.y);
    }).toPass();
  }
});

test("keeps the usual gap between the last card and the swipe hint", async ({
  page,
}) => {
  await openAsInstalled(page);
  await page.goto("/zh-TW/company/about");
  await page.goto("/zh-TW/auth/sign-up");
  await expectSwipeHint(page);

  await expect(async () => {
    await page.evaluate(() => window.scrollTo(0, 100_000));
    const hint = await swipeHint(page).boundingBox();
    const contentBottom = await page
      .locator(".MuiCard-root")
      .visible()
      .last()
      .evaluate((card) => card.getBoundingClientRect().bottom);
    expect(hint!.y - contentBottom).toBeCloseTo(16, 0);
  }).toPass();
});

test("shows no swipe hint in a browser tab", async ({ page }) => {
  await page.goto("/zh-TW/company/about");
  await page.goto(PLANS_PATH);

  await page.waitForTimeout(2_000);
  await expect(swipeHint(page)).toHaveCount(0);
});

test("explains the swipe again to the next guest on a store tablet", async ({
  baseURL,
  page,
  playwright,
}) => {
  const owner = await playwright.request.newContext({
    extraHTTPHeaders: { origin: String(baseURL) },
    storageState: OWNER_STATE,
  });
  await openAsInstalled(page);
  const { id } = await pairTablet(page, owner, "E2E 提示", "order");
  const openMenu = async () => {
    await expect(homeTitle(page)).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(2_000);
    await expect(swipeHint(page)).toHaveCount(0);
    await page.getByRole("button", { name: order.mode.counter.label }).click();
    await page.waitForURL(`**${TABLET_PATH}/order/**`);
  };
  await openMenu();
  await closeHint(page, appBar.swipeBack.title);
  await expect(swipeHint(page)).toHaveCount(0);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: tablet.restart }).click();

  await openMenu();
  await expectSwipeHint(page);
  expect((await owner.delete(`${TABLETS_URL}/${id}`)).ok()).toBe(true);
  await owner.dispose();
});

test("explains the swipe again after a guest has ordered", async ({ page }) => {
  await openAsInstalled(page);
  // Safari 經伺服器轉址後，Navigation API 不列出先前的頁面，所以掃碼後要再換頁
  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
  await page.goto("/zh-TW/company/about");
  await page.goto(COUNTER_PATH);
  await closeHint(page, appBar.swipeBack.title);
  await addLatteWithOatMilk(page, COUNTER_PATH);
  await page.goto(`${COUNTER_PATH}/checkout`);
  await fillCashCheckout(page);
  await placeOrder(page, COUNTER_PATH);
  await page.waitForURL("**/complete?**");
  await page.waitForTimeout(2_000);
  await expect(swipeHint(page)).toHaveCount(0);

  await page.goto(COUNTER_PATH);
  await expectSwipeHint(page);
});

test("remembers that the install prompt was closed", async ({ page }) => {
  const scrollDown = () => page.evaluate(() => window.scrollTo(0, 900));
  await page.goto("/zh-TW");
  await expect(async () => {
    await scrollDown();
    await expect(hintCard(page, home.installPrompt.title)).toBeVisible({
      timeout: 1_000,
    });
  }).toPass();
  await closeHint(page, home.installPrompt.title);
  await expect(hintCard(page, home.installPrompt.title)).toHaveCount(0);

  await page.reload();
  await scrollDown();
  await page.waitForTimeout(1_000);
  await expect(hintCard(page, home.installPrompt.title)).toHaveCount(0);
});

test("returns from the terms to the filled sign-up form without adding pages", async ({
  page,
}) => {
  const email = "typed@e2e.test";
  await page.goto("/zh-TW/auth/sign-up");
  const field = page.locator('input[name="email"]').visible();
  await field.fill(email);
  await page
    .getByRole("link", { name: company.legal.terms.label })
    .visible()
    .last()
    .click();
  await page.waitForURL("**/company/terms?**");
  await page.locator('a[href^="#"]').visible().first().click();
  await page.waitForURL(/#/);

  await page.getByRole("link", { name: company.legal.back }).click();

  await page.waitForURL(({ pathname }) => pathname === "/zh-TW/auth/sign-up");
  await expect(field).toHaveValue(email);
  expect(await page.evaluate(() => window.navigation?.canGoBack)).toBe(false);
});
