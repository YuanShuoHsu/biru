import { expect, test } from "@playwright/test";

import common from "../messages/zh-TW/common.json";
import order from "../messages/zh-TW/order.json";

import {
  COUNTER_PATH,
  CUSTOMER_STATE,
  MENU_PATH,
  fillCashCheckout,
  placeOrder,
  scanOrderQr,
} from "./fixtures";
import {
  type Admin,
  addToCart,
  createPromotedItem,
  menuCard,
  newAdmin,
  openMenuItem,
} from "./menuItems";

const { checkout, menuItem } = order;

let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await newAdmin(playwright);
});

test.afterAll(() => admin.dispose());

const memberPrice = menuItem.memberPrice.replace("{price}", "TWD 80");

test("shows the promotion price and charges it", async ({ page }) => {
  const { name, promotionName } = await createPromotedItem(admin);
  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);

  const card = menuCard(page, name);
  await expect(card.getByText("TWD 80", { exact: true })).toBeVisible();
  await expect(card.getByText(promotionName, { exact: true })).toBeVisible();

  const itemDialog = await openMenuItem(page, name);
  await expect(itemDialog.getByText("TWD 80", { exact: true })).toBeVisible();
  await itemDialog.getByRole("button", { name: common.increase }).click();
  await expect(itemDialog.getByText("TWD 200", { exact: true })).toBeVisible();
  await expect(itemDialog.getByText("TWD 160", { exact: true })).toBeVisible();
  await itemDialog.getByRole("button", { name: common.decrease }).click();
  await addToCart(page, name);

  await page.goto(`${COUNTER_PATH}/checkout`);
  await fillCashCheckout(page);
  await placeOrder(page, COUNTER_PATH);
  await expect(
    page.getByText("TWD 80", { exact: true }).visible().first(),
  ).toBeVisible();
});

test("asks to confirm when the total changed before ordering", async ({
  page,
}) => {
  const { name } = await createPromotedItem(admin);
  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
  await openMenuItem(page, name);
  await addToCart(page, name);
  const total = (amount: number) =>
    page.getByRole("button", {
      name: new RegExp(`^${common.subtotal}.*TWD ${amount}$`),
    });

  // 促銷剛好在填資料時開始，畫面上還是原價
  await page.route("**/orders/quote", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      json: { ...(await response.json()), subtotal: "100.00", total: "100.00" },
      response,
    });
  });
  await page.goto(`${COUNTER_PATH}/checkout`);
  await fillCashCheckout(page);
  await expect(total(100)).toBeVisible();
  await page.unroute("**/orders/quote");

  await page.getByRole("button", { name: checkout.placeOrder }).click();
  await expect(page.getByRole("alert").getByText("TWD 80")).toBeVisible();
  await expect(total(80)).toBeVisible();
  await expect(page).toHaveURL(`${COUNTER_PATH}/checkout`);

  await placeOrder(page, COUNTER_PATH);
});

test("tells guests about the member price", async ({ page }) => {
  const { name, promotionName } = await createPromotedItem(admin, {
    isMemberOnly: true,
  });
  await page.goto(MENU_PATH);

  const card = menuCard(page, name);
  await expect(card.getByText("TWD 100", { exact: true })).toBeVisible();
  await expect(card.getByText(memberPrice, { exact: true })).toBeVisible();

  const itemDialog = await openMenuItem(page, name);
  await expect(itemDialog.getByText("TWD 100", { exact: true })).toBeVisible();
  await expect(
    itemDialog.getByText(
      new RegExp(`${promotionName}.*${menuItem.promotion.signIn}`),
    ),
  ).toBeVisible();
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("gets the member price without the hint", async ({ page }) => {
    const { name } = await createPromotedItem(admin, { isMemberOnly: true });
    await page.goto(MENU_PATH);

    const card = menuCard(page, name);
    await expect(card.getByText("TWD 80", { exact: true })).toBeVisible();
    await expect(card.getByText(memberPrice, { exact: true })).toBeHidden();
  });
});
