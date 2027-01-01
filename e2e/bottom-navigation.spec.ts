import { type Locator, type Page, expect, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import auth from "../messages/zh-TW/auth.json";
import home from "../messages/zh-TW/home.json";
import order from "../messages/zh-TW/order.json";

import {
  CUSTOMER_STATE,
  MENU_PATH,
  addLatteWithOatMilk,
  scanOrderQr,
} from "./fixtures";

const bottomNavigation = (page: Page) =>
  page.getByRole("navigation", { name: appBar.bottomNavigation });
const bottomLink = (page: Page, name: string) =>
  bottomNavigation(page).getByRole("link", { name });

test("asks a guest to sign in before the member barcode", async ({ page }) => {
  await page.goto("/zh-TW");
  await expect(bottomLink(page, home.label)).toHaveAttribute(
    "aria-current",
    "page",
  );

  await bottomLink(page, auth.memberBarcode.label).click();
  await page.waitForURL(
    ({ pathname, searchParams }) =>
      pathname === "/zh-TW/auth/sign-in" &&
      searchParams.get("redirectTo") === "/auth/member-barcode",
  );
  await expect(bottomNavigation(page)).toBeVisible();
});

test("gives way to the cart while ordering", async ({ page }) => {
  await page.goto("/zh-TW");
  await bottomLink(page, order.label).click();
  await page.waitForURL(`**${MENU_PATH}`);
  await expect(bottomNavigation(page)).toBeVisible();

  await page.goto(`${MENU_PATH}/cart`);
  await expect(bottomNavigation(page)).toBeVisible();

  await addLatteWithOatMilk(page);
  await expect(page.locator("[data-bottom-bar]")).toBeVisible();
  await expect(bottomNavigation(page)).toBeHidden();

  await page.goto(`${MENU_PATH}/cart`);
  await expect(bottomNavigation(page)).toBeHidden();

  await page.goto(`${MENU_PATH}/checkout`);
  await expect(bottomNavigation(page)).toHaveCount(0);
});

test("stays hidden for guests who scan the table QR code", async ({ page }) => {
  await scanOrderQr(page, "dineIn");
  await page.waitForURL("**/order/dine-in/**");
  await expect(bottomNavigation(page)).toHaveCount(0);
});

test("leaves the end of the page uncovered", async ({ page }) => {
  await page.goto("/zh-TW");
  await expect(bottomNavigation(page)).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

  await expect(async () => {
    const footer = await page.locator("footer").boundingBox();
    const navigation = await bottomNavigation(page).boundingBox();
    expect(footer!.y + footer!.height).toBeLessThanOrEqual(navigation!.y + 1);
  }).toPass();
});

test("slides away while scrolling down, like the app bar", async ({ page }) => {
  await page.goto("/zh-TW");
  await expect(bottomNavigation(page)).toBeInViewport();

  await expect(async () => {
    await page.mouse.wheel(0, 400);
    await expect(bottomNavigation(page)).not.toBeInViewport({ timeout: 1_000 });
  }).toPass();
  await expect(page.getByRole("banner")).not.toBeInViewport();

  await page.mouse.wheel(0, -200);
  await expect(bottomNavigation(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("banner")).toBeInViewport();
});

test("keeps the bottom buttons above the home indicator", async ({
  browserName,
  page,
}) => {
  test.skip(browserName !== "chromium", "只有 CDP 能模擬安全區域");

  const homeIndicatorHeight = 34;
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { bottom: homeIndicatorHeight },
  });
  const limit = page.viewportSize()!.height - homeIndicatorHeight + 1;
  const bottomOf = async (locator: Locator) => {
    const { height, y } = (await locator.boundingBox())!;

    return y + height;
  };

  await page.goto("/zh-TW");
  await expect
    .poll(() => bottomOf(bottomLink(page, home.label)))
    .toBeLessThanOrEqual(limit);

  await addLatteWithOatMilk(page);
  await expect
    .poll(() => bottomOf(page.locator("[data-bottom-bar]")))
    .toBeLessThanOrEqual(limit);
});

test("is only for phone widths", async ({ page }) => {
  await page.goto("/zh-TW");
  await expect(bottomNavigation(page)).toBeVisible();
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(bottomNavigation(page)).toBeHidden();
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("switches between the vouchers and the member barcode", async ({
    page,
  }) => {
    await page.goto("/zh-TW");
    await bottomLink(page, auth.vouchers.label).click();
    await page.waitForURL("**/zh-TW/vouchers");
    await bottomLink(page, auth.memberBarcode.label).click();
    await page.waitForURL("**/zh-TW/auth/member-barcode");
    await expect(bottomLink(page, auth.memberBarcode.label)).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
