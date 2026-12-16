import { type Locator, type Page, expect, test } from "@playwright/test";

import appBarEn from "../messages/en/appBar.json";
import appBar from "../messages/zh-TW/appBar.json";
import common from "../messages/zh-TW/common.json";
import dialog from "../messages/zh-TW/dialog.json";
import home from "../messages/zh-TW/home.json";
import order from "../messages/zh-TW/order.json";

// biru-api scripts/seed-e2e.ts 建立的門市與菜單
const STORE = { name: "E2E Store", slug: "e2e-store" };
const MENU_PATH = `/zh-TW/order/pickup/${STORE.slug}`;

// 水合完成前的點擊不會有反應，所以重試到畫面出現為止
const clickUntilVisible = async (target: Locator, expected: Locator) => {
  await expect(async () => {
    if (!(await expected.isVisible())) await target.click({ timeout: 1_000 });
    await expect(expected).toBeVisible({ timeout: 1_000 });
  }).toPass();
};

const addLatteWithOatMilk = async (page: Page) => {
  await page.goto(MENU_PATH);

  const itemDialog = page.getByRole("dialog", { name: "Latte" });
  await clickUntilVisible(
    page.getByRole("button", { name: /^Latte/ }).last(),
    itemDialog,
  );
  await itemDialog.getByRole("radio", { name: /^Oat milk/ }).check();
  await itemDialog.getByRole("button", { name: dialog.addToCart }).click();
  await expect(itemDialog).toBeHidden();
};

test("lists the stores on the home page", async ({ page }) => {
  await page.goto("/zh-TW");

  await expect(
    page.getByRole("heading", { name: STORE.name, level: 3 }),
  ).toBeVisible();
});

test("opens a store's pickup menu from the home page", async ({ page }) => {
  await page.goto("/zh-TW");

  await page
    .getByRole("link", { name: home.stores.pickup, exact: true })
    .click();

  await page.waitForURL(MENU_PATH);
  await expect(page.getByRole("tab", { name: "Coffee" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Latte/ }).last(),
  ).toBeVisible();
});

test("adds a customized item to the cart", async ({ page }) => {
  await addLatteWithOatMilk(page);

  await page.getByRole("link", { name: order.cart.view }).click();

  await page.waitForURL(`${MENU_PATH}/cart`);
  await expect(
    page
      .getByRole("region", { name: new RegExp(`^${common.subtotal}.*135$`) })
      .getByText("Oat milk"),
  ).toBeVisible();
});

test("shows the checkout form without placing the order", async ({ page }) => {
  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/cart`);

  await page.getByRole("button", { name: order.cart.next }).click();

  await page.waitForURL(`${MENU_PATH}/checkout`);
  await expect(
    page.getByRole("heading", { name: order.checkout.title }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: order.checkout.placeOrder }),
  ).toBeVisible();
});

test("shows the not found page for an unknown store", async ({ page }) => {
  await page.goto("/zh-TW/order/pickup/no-such-store");

  await expect(
    page.getByRole("heading", { name: common.notFound.title }),
  ).toBeVisible();
});

test("stays on the same page when switching the language", async ({ page }) => {
  await page.goto(MENU_PATH);

  await clickUntilVisible(
    page.getByRole("button", { name: appBar.languageSwitcher }),
    page.getByRole("menu"),
  );
  await page.getByRole("menuitem", { name: "English" }).click();

  await page.waitForURL(`/en/order/pickup/${STORE.slug}`);
  await expect(
    page.getByRole("button", { name: appBarEn.languageSwitcher }),
  ).toBeVisible();
});
