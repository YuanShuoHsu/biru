import { type Page, expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import common from "../messages/zh-TW/common.json";
import order from "../messages/zh-TW/order.json";

import {
  API_URL,
  COUNTER_PATH,
  CUSTOMER_STATE,
  DINE_IN_PATH,
  MENU_PATH,
  STORE,
  addLatteWithOatMilk,
  clickUntilVisible,
  dineInLabel,
  enterDineIn,
  fillCashCheckout,
  placeCashOrder,
  scanOrderQr,
} from "./fixtures";

const reorderFromMyOrders = async (page: Page, orderNo: string) => {
  await page.goto("/zh-TW/auth/orders");

  const summaries = page.getByRole("button", {
    name: auth.orders.status.OrderPaymentDue,
  });
  const orderNoText = page.getByText(
    `${order.complete.transaction.orderNo} ${orderNo}`,
    { exact: true },
  );
  await expect(summaries.first()).toBeVisible();

  // 其他測試也用同一個會員下單，展開待付款的訂單找出這一筆
  for (const summary of await summaries.all()) {
    await clickUntilVisible(
      summary,
      summary.and(page.getByRole("button", { expanded: true })),
    );
    if (await orderNoText.isVisible()) break;
  }
  await expect(orderNoText).toBeVisible();

  const reorder = page.getByRole("button", {
    name: auth.orders.reorderAs.replace("{mode}", order.mode.pickup.label),
  });
  await expect(reorder).toHaveCount(1);
  await reorder.click();
};

test("shows the not found page at the counter without the QR code", async ({
  page,
}) => {
  await page.goto(COUNTER_PATH);

  await expect(
    page.getByRole("heading", { name: common.notFound.title }),
  ).toBeVisible();
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("pays cash at the counter and reorders it from my orders", async ({
    page,
  }) => {
    await scanOrderQr(page, "counter");
    await page.waitForURL(COUNTER_PATH);

    await addLatteWithOatMilk(page, COUNTER_PATH);
    const orderNo = await placeCashOrder(page, COUNTER_PATH);

    await reorderFromMyOrders(page, orderNo);
    await page.waitForURL(`${MENU_PATH}/cart`);
    await expect(
      page
        .getByRole("region", { name: new RegExp(`^${common.subtotal}.*135$`) })
        .getByText("Oat milk"),
    ).toBeVisible();
  });
});

test("pays cash at a dine-in table as a guest", async ({ page }) => {
  const { search, tableNumber } = await enterDineIn(page, "dineIn");
  await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);
  await placeCashOrder(page, DINE_IN_PATH, search);

  await expect(
    page.getByText(dineInLabel(tableNumber), { exact: true }),
  ).toBeVisible();
});

test("drops the discount when the coupon runs out while placing the order", async ({
  page,
}) => {
  const message = "coupon used up";
  const { search } = await enterDineIn(page, "dineIn");
  await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);

  let usedUp = false;
  const idempotencyKeys: string[] = [];
  await page.route("**/coupons/validate", (route) =>
    route.fulfill(
      usedUp
        ? { json: { message }, status: 400 }
        : {
            json: {
              code: "SAVE",
              discount: "35",
              subtotal: "135",
              total: "100",
            },
            status: 201,
          },
    ),
  );
  await page.route(
    `${API_URL}/api/organizations/${STORE.slug}/orders`,
    async (route) => {
      idempotencyKeys.push(
        (await route.request().headerValue("idempotency-key")) ?? "",
      );
      usedUp = true;
      if (idempotencyKeys.length === 1) return route.abort();
      return route.fulfill({ json: { message }, status: 400 });
    },
  );

  await page.goto(`${DINE_IN_PATH}/checkout${search}`);
  await fillCashCheckout(page);
  const { coupon, placeOrder } = order.checkout;
  const field = page.getByRole("combobox", {
    name: new RegExp(`^${coupon.label}`),
  });
  await field.fill("SAVE");
  await field.press("Tab");
  await expect(
    page.locator("form").getByTestId("CheckCircleIcon"),
  ).toBeVisible();

  const submit = page.getByRole("button", { name: placeOrder });
  await submit.click();
  await expect.poll(() => idempotencyKeys.length).toBe(1);
  await expect(submit).toBeEnabled();

  await submit.click();
  await expect(field).toHaveAccessibleDescription(message);
  await expect(submit).toBeDisabled();
  expect(new Set(idempotencyKeys).size).toBe(1);
});
