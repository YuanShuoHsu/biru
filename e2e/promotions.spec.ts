import { expect, test } from "@playwright/test";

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
  createMenuItem,
  localized,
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

const createPromotedItem = async (promotion: object = {}) => {
  const item = await createMenuItem(admin, { offer: { price: "100" } });
  const promotionName = `${item.name} deal`;
  await admin.send("post", "/promotions", {
    // 單店獨家的品項只能用在只適用該門市的促銷
    applicableOrganizationIds: [item.ownerOrganizationId],
    catalogItemIds: [item.catalogItemId],
    discountType: "percentage",
    discountValue: 20,
    name: localized(promotionName),
    ...promotion,
  });

  return { ...item, promotionName };
};

const memberPrice = menuItem.memberPrice.replace("{price}", "TWD 80");

test("shows the promotion price and charges it", async ({ page }) => {
  const { name, promotionName } = await createPromotedItem();
  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);

  const card = menuCard(page, name);
  await expect(card.getByText("TWD 80", { exact: true })).toBeVisible();
  await expect(card.getByText(promotionName, { exact: true })).toBeVisible();

  const itemDialog = await openMenuItem(page, name);
  await expect(itemDialog.getByText("TWD 80", { exact: true })).toBeVisible();
  await addToCart(page, name);

  await page.goto(`${COUNTER_PATH}/checkout`);
  await fillCashCheckout(page);
  await placeOrder(page, COUNTER_PATH);
  await expect(
    page.getByText("TWD 80", { exact: true }).filter({ visible: true }).first(),
  ).toBeVisible();
});

test("asks to confirm when the total changed before ordering", async ({
  page,
}) => {
  const { name } = await createPromotedItem();
  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
  await openMenuItem(page, name);
  await addToCart(page, name);
  await page.goto(`${COUNTER_PATH}/checkout`);
  await fillCashCheckout(page);

  // 促銷時段剛好在填資料時結束
  await page.route("**/orders/quote", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      json: { ...(await response.json()), subtotal: "100.00", total: "100.00" },
      response,
    });
  });
  await page.getByRole("button", { name: checkout.placeOrder }).click();
  await expect(page.getByText(checkout.repriced)).toBeVisible();

  await placeOrder(page, COUNTER_PATH);
});

test("tells guests about the member price", async ({ page }) => {
  const { name, promotionName } = await createPromotedItem({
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
    const { name } = await createPromotedItem({ isMemberOnly: true });
    await page.goto(MENU_PATH);

    const card = menuCard(page, name);
    await expect(card.getByText("TWD 80", { exact: true })).toBeVisible();
    await expect(card.getByText(memberPrice, { exact: true })).toBeHidden();
  });
});
