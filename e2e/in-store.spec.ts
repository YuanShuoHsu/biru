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
  OWNER_STATE,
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
  // 展開動畫中面板會位移，按下與放開落在不同元素上就不會觸發 click
  // https://mui.com/material-ui/api/collapse/#classes
  await expect(
    page.locator(".MuiCollapse-entered").filter({ has: orderNoText }),
  ).toBeVisible();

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
  await page.route("**/api/organizations/*/orders", async (route) => {
    idempotencyKeys.push(
      (await route.request().headerValue("idempotency-key")) ?? "",
    );
    usedUp = true;
    if (idempotencyKeys.length === 1) return route.abort();
    return route.fulfill({ json: { message }, status: 400 });
  });

  await page.goto(`${DINE_IN_PATH}/checkout${search}`);
  await fillCashCheckout(page);
  const { coupon, placeOrder } = order.checkout;
  const field = page.getByRole("combobox", {
    name: new RegExp(`^${coupon.label}`),
  });
  await field.fill("SAVE");
  const submit = page.getByRole("button", { name: placeOrder });
  await Promise.all([
    page.waitForResponse("**/coupons/validate"),
    field.press("Tab"),
  ]);
  await expect(submit).toBeEnabled();

  await submit.click();
  await expect.poll(() => idempotencyKeys.length).toBe(1);
  await expect(submit).toBeEnabled();

  await Promise.all([
    page.waitForResponse("**/coupons/available?*"),
    submit.click(),
  ]);
  await expect(field).toHaveAccessibleDescription(message);
  await expect(submit).toBeDisabled();
  expect(new Set(idempotencyKeys).size).toBe(1);
});

test("pays cash at a dine-in table as a guest", async ({ page }) => {
  const { search, tableNumber } = await enterDineIn(page, "dineIn");
  await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);
  await placeCashOrder(page, DINE_IN_PATH, search);

  await expect(
    page.getByText(dineInLabel(tableNumber), { exact: true }),
  ).toBeVisible();
});

test("shows one error when the order is refused and none when the barcode check is down", async ({
  page,
}) => {
  const barcodeError = "barcode check is down";
  const orderError = "order refused";
  await page.route("**/api/ecpay/check-barcode", (route) =>
    route.fulfill({ json: { message: barcodeError }, status: 500 }),
  );
  await page.route("**/api/organizations/*/orders", (route) =>
    route.fulfill({ json: { message: orderError }, status: 400 }),
  );
  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
  await addLatteWithOatMilk(page, COUNTER_PATH);
  await page.goto(`${COUNTER_PATH}/checkout`);
  await fillCashCheckout(page);

  const { invoice, placeOrder } = order.checkout;
  await page.getByRole("combobox", { name: invoice.carrierType.label }).click();
  await page.getByRole("option", { name: invoice.mobile }).click();
  await page
    .getByRole("textbox", { name: invoice.carrierNum })
    .fill("/ABC1234");
  await Promise.all([
    page.waitForResponse("**/api/ecpay/check-barcode"),
    page.getByRole("button", { name: placeOrder }).click(),
  ]);

  await expect(page.getByText(orderError).first()).toBeVisible();
  await expect(page.getByText(orderError)).toHaveCount(1);
  await expect(page.getByText(barcodeError)).toHaveCount(0);
});

test("shows on the order page that staff cancelled or refunded the order", async ({
  baseURL,
  page,
  playwright,
}) => {
  test.slow();

  const owner = await playwright.request.newContext({
    extraHTTPHeaders: { origin: String(baseURL) },
    storageState: OWNER_STATE,
  });
  const ordersUrl = `${API_URL}/api/organizations/${STORE.slug}/orders`;
  const moveTo = async (orderId: string, status: string) => {
    const response = await owner.patch(`${ordersUrl}/transitions/${status}`, {
      data: { orderIds: [orderId] },
    });
    expect(response.ok()).toBe(true);
  };
  const placeOrder = async () => {
    await scanOrderQr(page, "counter");
    await page.waitForURL(COUNTER_PATH);
    await addLatteWithOatMilk(page, COUNTER_PATH);
    await placeCashOrder(page, COUNTER_PATH);

    return new URL(page.url()).searchParams.get("orderId") ?? "";
  };

  await moveTo(await placeOrder(), "OrderCancelled");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: order.complete.cancelled.title }),
  ).toBeVisible();

  const refundedId = await placeOrder();
  await moveTo(refundedId, "OrderProcessing");
  await expect(
    page.getByRole("heading", { name: order.complete.success.title }),
  ).toBeVisible({ timeout: 20_000 });
  const refund = await owner.post(`${ordersUrl}/${refundedId}/refunds`, {
    data: { reasonCode: "outOfStock" },
  });
  expect(refund.ok()).toBe(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: order.complete.refunded.title }),
  ).toBeVisible();

  await owner.dispose();
});
