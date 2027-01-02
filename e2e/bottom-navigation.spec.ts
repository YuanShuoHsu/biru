import { type Page, expect, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import auth from "../messages/zh-TW/auth.json";
import home from "../messages/zh-TW/home.json";
import order from "../messages/zh-TW/order.json";

import { registerMember, signOut, submitSignIn } from "./accounts";
import {
  CUSTOMER_STATE,
  MENU_PATH,
  addLatteWithOatMilk,
  scanOrderQr,
  scrollBy,
} from "./fixtures";

const bottomNavigation = (page: Page) =>
  page.getByRole("navigation", { name: appBar.bottomNavigation });
const bottomLink = (page: Page, name: string) =>
  bottomNavigation(page).getByRole("link", { name });

test("asks a guest to sign in before the order history", async ({ page }) => {
  await page.goto("/zh-TW");
  await expect(bottomLink(page, home.label)).toHaveAttribute(
    "aria-current",
    "page",
  );

  await bottomLink(page, auth.orders.label).click();
  await page.waitForURL(
    ({ pathname, searchParams }) =>
      pathname === "/zh-TW/auth/sign-in" &&
      !!searchParams.get("redirectTo")?.startsWith("/auth/orders"),
  );
  await expect(bottomNavigation(page)).toBeVisible();
});

test("gives way to the cart while ordering", async ({ page }) => {
  await page.goto("/zh-TW");
  await bottomLink(page, order.label).click();
  await page.waitForURL("**/zh-TW/order/pickup");
  await expect(bottomNavigation(page)).toBeVisible();

  await page.goto(MENU_PATH);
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

test("comes back after leaving the menu with something in the cart", async ({
  page,
}) => {
  await addLatteWithOatMilk(page);
  await expect(bottomNavigation(page)).toBeHidden();

  await page.getByRole("banner").getByRole("link").first().click();
  await page.waitForURL("**/zh-TW");
  await expect(bottomNavigation(page)).toBeInViewport({ ratio: 1 });
  const orderLink = bottomLink(page, order.label);
  await expect(orderLink).toHaveAccessibleName(
    `${order.label} ${order.cart.quantity.replace("{count}", "1")}`,
  );
  await expect(orderLink.getByText("1", { exact: true })).toBeVisible();

  await page.goto("/zh-TW");
  await expect(orderLink.getByText("1", { exact: true })).toBeVisible();

  await orderLink.click();
  await page.waitForURL(`**${MENU_PATH}`);
  await expect(page.locator("[data-bottom-bar]").visible()).toBeVisible();
  await expect(bottomNavigation(page)).toBeHidden();
});

for (const mode of ["counter", "dineIn", "driveThru"] as const)
  test(`goes back to the ${mode} page a guest scanned until they switch to pickup`, async ({
    page,
  }) => {
    await scanOrderQr(page, mode);
    await page.waitForURL(/\/order\/(counter|dine-in|drive-thru)\//);
    const { pathname, search } = new URL(page.url());
    const orderLink = bottomLink(page, order.label);
    await expect(orderLink).toHaveAttribute("href", `${pathname}${search}`);

    await page.goto("/zh-TW/vouchers");
    await expect(orderLink).toHaveAttribute("href", `${pathname}${search}`);
    await orderLink.click();
    await page.waitForURL(
      (url) => url.pathname === pathname && url.search === search,
    );
    // 網址比內容早換好，等內容出現再換頁，不然兩次換頁會互相打斷；內用要先選人數才有菜單
    await expect(
      page
        .getByRole("button", { name: /^Latte/ })
        .last()
        .or(page.getByText(order.mode.dineIn.partySize.prompt.title)),
    ).toBeVisible();

    await page.goto(MENU_PATH);
    await expect(orderLink).toHaveAttribute("href", MENU_PATH);
  });

for (const { from, name, role, to } of [
  { from: "", name: auth.orders.label, role: "link", to: "/auth/orders" },
  { from: "", name: auth.vouchers.label, role: "link", to: "/vouchers" },
  { from: "/prepaid", name: auth.vouchers.label, role: "tab", to: "/vouchers" },
] as const)
  test(`opens ${to} from the ${role} on "/zh-TW${from}" after a guest signs in`, async ({
    page,
  }) => {
    const account = await registerMember(page);
    await signOut(page);

    await page.goto(`/zh-TW${from}`);
    await page.getByRole(role, { name }).click();
    await page.waitForURL("**/zh-TW/auth/sign-in?*");

    expect((await submitSignIn(page, account)).ok()).toBe(true);
    await page.waitForURL(({ pathname }) => pathname === `/zh-TW${to}`);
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
    await scrollBy(page, 400);
    await expect(bottomNavigation(page)).not.toBeInViewport({ timeout: 1_000 });
  }).toPass();
  await expect(page.getByRole("banner")).not.toBeInViewport();

  await scrollBy(page, -200);
  await expect(bottomNavigation(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("banner")).toBeInViewport();
});

test("is only for phone widths", async ({ page }) => {
  await page.goto("/zh-TW");
  await expect(bottomNavigation(page)).toBeVisible();
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(bottomNavigation(page)).toBeHidden();
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("switches between the vouchers and the order history", async ({
    page,
  }) => {
    await page.goto("/zh-TW");
    await bottomLink(page, auth.vouchers.label).click();
    await page.waitForURL("**/zh-TW/vouchers");
    await bottomLink(page, auth.orders.label).click();
    await page.waitForURL("**/zh-TW/auth/orders?*");
    await expect(bottomLink(page, auth.orders.label)).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
