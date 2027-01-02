import { type Page, expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import common from "../messages/zh-TW/common.json";
import order from "../messages/zh-TW/order.json";

import {
  API_URL,
  COUNTER_PATH,
  CUSTOMER_STATE,
  DINE_IN_PATH,
  LATTE_WITH_OAT_MILK_TOTAL,
  MENU_PATH,
  STORE,
  addLatteWithOatMilk,
  clickUntilVisible,
  dineInLabel,
  enterDineIn,
  fillCashCheckout,
  moveOrder,
  newOwner,
  orderIdOf,
  placeCashOrder,
  placeOrder,
  scanOrderQr,
} from "./fixtures";
import { addToCart, openMenuItem } from "./menuItems";
import { addMenuItem, createStore, openCounter } from "./stores";

const reorderFromMyOrders = async (page: Page, orderNo: string) => {
  await page.goto("/zh-TW/auth/orders");

  const summaries = page.getByRole("button", {
    name: auth.orders.status.OrderPaymentDue,
  });
  const orderNoText = page
    .getByText(`${order.complete.transaction.orderNo} ${orderNo}`, {
      exact: true,
    })
    .visible();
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

test("asks to scan again at the counter without the QR code", async ({
  page,
}) => {
  await page.goto(COUNTER_PATH);

  await expect(
    page.getByRole("heading", { name: order.qrInvalid.title }),
  ).toBeVisible();
});

test("takes Meow-thru orders only while the store has it turned on", async ({
  page,
  playwright,
}) => {
  const store = await createStore(playwright, {
    openingHours: "Mo-Su 00:00-00:00",
  });
  const setDriveThru = (driveThruEnabled: boolean) =>
    store.send("patch", `/organizations/${store.slug}/drive-thru`, {
      driveThruEnabled,
    });
  const path = `/zh-TW/order/drive-thru/${store.slug}`;
  const invalid = page.getByRole("heading", { name: order.qrInvalid.title });

  await setDriveThru(true);
  const { token } = (await (
    await store.request.get(
      `${API_URL}/api/organizations/${store.slug}/order-modes/driveThru/token`,
    )
  ).json()) as { token: string };
  const scan = () =>
    page.goto(
      `/order/drive-thru/${store.slug}?${new URLSearchParams({ modeToken: token })}`,
    );

  await scan();
  await page.waitForURL(path);
  await expect(
    page.getByText(store.name, { exact: true }).visible().first(),
  ).toBeVisible();
  await expect(invalid).toHaveCount(0);

  await setDriveThru(false);
  for (const url of [path, `${path}/cart`, `${path}/checkout`]) {
    await page.goto(url);
    await expect(invalid).toBeVisible();
  }
  await scan();
  await expect(invalid).toBeVisible();

  await store.remove();
});

test("only takes cash at a store that isn't set up for online payment", async ({
  page,
  playwright,
}) => {
  // 新門市還沒設定直營或加盟，綠界收不了款；也沒有現金機台，由店員收現金
  const store = await createStore(playwright, {
    openingHours: "Mo-Su 00:00-00:00",
  });
  const { name } = await addMenuItem(store, "100");
  const counterPath = await openCounter(page, store);
  await openMenuItem(page, name);
  await addToCart(page, name);
  await page.goto(`${counterPath}/checkout`);

  const { payment } = order.checkout;
  await expect(page.getByRole("radio", { name: payment.Cash })).toBeEnabled();
  const credit = page.getByRole("radio", { name: payment.Credit });
  await expect(credit).toBeDisabled();
  await expect(credit).toHaveAccessibleName(
    new RegExp(payment.unavailableReason.onlinePaymentUnavailableForStore),
  );

  await fillCashCheckout(page);
  const { id } = await placeOrder(page, counterPath, store.slug);
  await expect(
    page.getByRole("heading", { name: order.complete.staffCashDue.title }),
  ).toBeVisible();

  // 還有沒完成的訂單，門市不能停業
  await store.send(
    "patch",
    `/organizations/${store.slug}/orders/transitions/OrderCancelled`,
    { orderIds: [id] },
  );
  await store.remove();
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
        .getByRole("region", { name: new RegExp(`^${common.total}.*135$`) })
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

  let isOffline = true;
  let usedUp = false;
  const discountCodes: string[] = [];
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
    discountCodes.push(route.request().postDataJSON().discountCode);
    usedUp = true;
    if (isOffline) return route.abort();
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
  await expect.poll(() => idempotencyKeys.length, { timeout: 15_000 }).toBe(3);
  await expect(submit).toBeEnabled();
  isOffline = false;

  await Promise.all([
    page.waitForResponse("**/coupons/validate"),
    page.evaluate(() => window.dispatchEvent(new Event("online"))),
  ]);
  await expect(submit).toBeEnabled();
  await expect(field).not.toHaveAccessibleDescription(message);

  await Promise.all([
    page.waitForResponse("**/coupons/available?*"),
    submit.click(),
  ]);
  await expect(field).toHaveAccessibleDescription(message);
  await expect(submit).toBeDisabled();
  expect(new Set(idempotencyKeys).size).toBe(1);
  expect(discountCodes).toEqual(["SAVE", "SAVE", "SAVE", "SAVE"]);
});

test("places one order when another tab changes the cart while its response is lost", async ({
  page,
}) => {
  const { search } = await enterDineIn(page, "dineIn");
  await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);

  const orderIds: string[] = [];
  await page.route("**/api/organizations/*/orders", async (route) => {
    const response = await route.fetch();
    const { id } = (await response.json()) as { id: string };
    orderIds.push(id);
    if (orderIds.length < 3) return route.abort();
    return route.fulfill({ response });
  });

  const otherTab = await page.context().newPage();
  await otherTab.goto(`${DINE_IN_PATH}/cart${search}`);
  const increase = otherTab.getByRole("button", { name: common.increase });
  await expect(increase).toBeEnabled();

  await page.goto(`${DINE_IN_PATH}/checkout${search}`);
  await fillCashCheckout(page);
  await page.getByRole("button", { name: order.checkout.placeOrder }).click();
  await expect.poll(() => orderIds.length).toBeGreaterThan(0);
  await expect(
    page.locator("[inert]").filter({ hasText: common.total }),
  ).toBeVisible();
  await increase.click();

  await page.waitForURL(
    ({ pathname }) => pathname === `${DINE_IN_PATH}/complete`,
  );
  expect(orderIds).toHaveLength(3);
  expect(new Set(orderIds).size).toBe(1);

  await page.goto(`${DINE_IN_PATH}/cart${search}`);
  await expect(
    page.getByRole("textbox", { name: common.quantity }),
  ).toHaveValue("2");
});

const loseOrderResponses = async (page: Page) => {
  const orderIds: string[] = [];
  let hasLostResponses = false;
  await page.route("**/api/organizations/*/orders", async (route) => {
    if (hasLostResponses) return route.continue();

    const response = await route.fetch();
    const { id } = (await response.json()) as { id: string };
    orderIds.push(id);

    return route.abort();
  });

  return {
    orderIds,
    stopLosing: () => {
      hasLostResponses = true;
    },
  };
};

const addOneMoreInAnotherTab = async (
  page: Page,
  cartUrl: string,
  quantity = 2,
) => {
  const otherTab = await page.context().newPage();
  await otherTab.goto(cartUrl);
  await otherTab.getByRole("button", { name: common.increase }).click();
  await expect(
    page.getByRole("region", {
      name: new RegExp(
        `^${common.total}.*${Number(LATTE_WITH_OAT_MILK_TOTAL) * quantity}$`,
      ),
    }),
  ).toBeVisible();
  await otherTab.close();
};

const openPlacedOrder = async (page: Page) => {
  await page
    .getByRole("dialog", { name: order.checkout.alreadyPlaced.title })
    .getByRole("button", { name: auth.orders.detail })
    .click();
  await page.waitForURL(
    ({ pathname }) => pathname === `${DINE_IN_PATH}/complete`,
  );
};

for (const [change, edit] of [
  [
    "details",
    (page: Page) =>
      page
        .getByRole("textbox", {
          name: new RegExp(`^${order.checkout.customer.remark.label}`),
        })
        .fill("Less ice"),
  ],
  ["cart", addOneMoreInAnotherTab],
  [
    "cart and reloading the page",
    async (page: Page, cartUrl: string) => {
      await page.reload();
      await addOneMoreInAnotherTab(page, cartUrl);
      await fillCashCheckout(page);
    },
  ],
] as const)
  test(`opens the order placed earlier instead of placing another after changing the ${change}`, async ({
    page,
  }) => {
    const { search } = await enterDineIn(page, "dineIn");
    await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);
    const { orderIds, stopLosing } = await loseOrderResponses(page);

    await page.goto(`${DINE_IN_PATH}/checkout${search}`);
    await fillCashCheckout(page);
    const submit = page.getByRole("button", {
      name: order.checkout.placeOrder,
    });
    await submit.click();
    await expect.poll(() => orderIds.length, { timeout: 15_000 }).toBe(3);
    await expect(submit).toBeEnabled();
    stopLosing();

    await edit(page, `${DINE_IN_PATH}/cart${search}`);
    await submit.click();
    await openPlacedOrder(page);
    expect(new Set([...orderIds, orderIdOf(page)]).size).toBe(1);
  });

test("opens the order placed earlier when the page was reloaded while waiting for it", async ({
  page,
}) => {
  const { search } = await enterDineIn(page, "dineIn");
  await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);

  const orderIds: string[] = [];
  await page.route(
    "**/api/organizations/*/orders",
    async (route) => {
      const response = await route.fetch();
      const { id } = (await response.json()) as { id: string };
      orderIds.push(id);
    },
    { times: 1 },
  );

  await page.goto(`${DINE_IN_PATH}/checkout${search}`);
  await fillCashCheckout(page);
  const submit = page.getByRole("button", { name: order.checkout.placeOrder });
  await submit.click();
  await expect.poll(() => orderIds.length).toBe(1);
  await page.reload();

  await addOneMoreInAnotherTab(page, `${DINE_IN_PATH}/cart${search}`);
  await fillCashCheckout(page);
  await submit.click();
  await openPlacedOrder(page);
  expect(orderIdOf(page)).toBe(orderIds[0]);
});

test("opens the order placed earlier after failing to send a changed cart", async ({
  page,
}) => {
  const { search } = await enterDineIn(page, "dineIn");
  await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);
  const { orderIds, stopLosing } = await loseOrderResponses(page);

  await page.goto(`${DINE_IN_PATH}/checkout${search}`);
  await fillCashCheckout(page);
  const submit = page.getByRole("button", { name: order.checkout.placeOrder });
  await submit.click();
  await expect.poll(() => orderIds.length, { timeout: 15_000 }).toBe(3);
  await expect(submit).toBeEnabled();

  let unsentCount = 0;
  await page.route(
    "**/api/organizations/*/orders",
    (route) => {
      unsentCount += 1;
      return route.abort();
    },
    { times: 3 },
  );
  await addOneMoreInAnotherTab(page, `${DINE_IN_PATH}/cart${search}`);
  await submit.click();
  await expect.poll(() => unsentCount, { timeout: 15_000 }).toBe(3);
  await expect(submit).toBeEnabled();
  stopLosing();

  await addOneMoreInAnotherTab(page, `${DINE_IN_PATH}/cart${search}`, 3);
  await submit.click();
  await openPlacedOrder(page);
  expect(new Set([...orderIds, orderIdOf(page)]).size).toBe(1);
});

test("keeps resending one order while the server is busy", async ({ page }) => {
  const { busy, placeOrder } = order.checkout;
  const { search } = await enterDineIn(page, "dineIn");
  await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);

  const idempotencyKeys: string[] = [];
  await page.route("**/api/organizations/*/orders", async (route) => {
    idempotencyKeys.push(
      (await route.request().headerValue("idempotency-key")) ?? "",
    );
    if (idempotencyKeys.length > 4) return route.continue();
    return route.fulfill({
      json: { code: "serverBusy", message: "busy" },
      status: 503,
    });
  });

  await page.goto(`${DINE_IN_PATH}/checkout${search}`);
  await fillCashCheckout(page);
  await page.getByRole("button", { name: placeOrder }).click();
  await expect(page.getByRole("status").getByText(busy.title)).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(
    new RegExp(`^${busy.remaining.replace("{seconds}", "\\d+")}$`),
  );

  await page.waitForURL(
    ({ pathname }) => pathname === `${DINE_IN_PATH}/complete`,
  );
  expect(idempotencyKeys).toHaveLength(5);
  expect(new Set(idempotencyKeys).size).toBe(1);
});

test("shows the current preparation time at checkout", async ({ page }) => {
  const estimatedMinutes = 25;
  await page.route("**/orders/prep-estimate", (route) =>
    route.fulfill({ json: { estimatedMinutes } }),
  );
  const { search } = await enterDineIn(page, "dineIn");
  await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);

  await page.goto(`${DINE_IN_PATH}/checkout${search}`);
  await expect(
    page
      .getByText(
        order.prepEstimate.label.replace("{minutes}", String(estimatedMinutes)),
      )
      .visible(),
  ).toBeVisible();
});

test("pays cash at a dine-in table as a guest", async ({ page }) => {
  const { search, tableNumber } = await enterDineIn(page, "dineIn");
  await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);
  await placeCashOrder(page, DINE_IN_PATH, search);

  await expect(
    page.getByText(dineInLabel(tableNumber), { exact: true }).visible(),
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

  const owner = await newOwner(playwright, baseURL);
  const placeOrder = async () => {
    await scanOrderQr(page, "counter");
    await page.waitForURL(COUNTER_PATH);
    await addLatteWithOatMilk(page, COUNTER_PATH);
    await placeCashOrder(page, COUNTER_PATH);

    return orderIdOf(page);
  };

  await moveOrder(owner, await placeOrder(), "OrderCancelled");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: order.complete.cancelled.title }),
  ).toBeVisible();

  const refundedId = await placeOrder();
  await moveOrder(owner, refundedId, "OrderProcessing");
  await expect(
    page.getByRole("heading", { name: order.complete.success.title }),
  ).toBeVisible({ timeout: 20_000 });
  const refund = await owner.post(
    `${API_URL}/api/organizations/${STORE.slug}/orders/${refundedId}/refunds`,
    { data: { reasonCode: "outOfStock" } },
  );
  expect(refund.ok()).toBe(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: order.complete.refunded.title }),
  ).toBeVisible();

  await owner.dispose();
});

test("does not show someone else's order", async ({ browser, page }) => {
  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
  await addLatteWithOatMilk(page, COUNTER_PATH);
  await placeCashOrder(page, COUNTER_PATH);

  // 只有訂單編號，沒有下單的人才有的憑證
  const stranger = await (await browser.newContext()).newPage();
  await stranger.goto(`${MENU_PATH}/complete?orderId=${orderIdOf(page)}`);
  await expect(
    stranger.getByRole("heading", { name: order.complete.notFound.title }),
  ).toBeVisible();
  await expect(stranger.getByText("Oat milk")).toHaveCount(0);
  await stranger.context().close();
});

test("rates a picked-up order, changes it and goes on to Google", async ({
  baseURL,
  page,
  playwright,
}) => {
  test.slow();

  const { review } = order.complete;
  const googleReviewUrl = "https://g.page/r/e2e/review";
  const owner = await newOwner(playwright, baseURL);
  const settings = await owner.patch(
    `${API_URL}/api/organizations/${STORE.slug}/review-settings`,
    { data: { googleReviewUrl } },
  );
  expect(settings.ok()).toBe(true);

  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
  await addLatteWithOatMilk(page, COUNTER_PATH);
  await placeCashOrder(page, COUNTER_PATH);
  const title = page.getByText(review.title, { exact: true }).visible();
  await expect(title).toBeHidden();
  for (const status of [
    "OrderProcessing",
    "OrderPickupAvailable",
    "OrderDelivered",
  ])
    await moveOrder(owner, orderIdOf(page), status);
  await page.reload();
  await expect(title).toBeVisible();

  const stars = page.getByRole("radiogroup", { name: review.title });
  const comment = page.getByRole("textbox", { name: review.comment.label });
  const submit = page.getByRole("button", { name: review.submit });
  const like = page.getByRole("button", { exact: true, name: review.like });
  // 水合完成前送出會重新載入頁面，先等讚按得下去
  await clickUntilVisible(
    like,
    like.and(page.getByRole("button", { pressed: true })),
  );
  await submit.click();
  await expect(page.getByText(review.rating.required)).toBeVisible();

  // 星星的 radio 是隱藏的，點上面的標籤
  await stars.locator("label").nth(3).click();
  await comment.fill("E2E");
  await submit.click();
  await expect(page.getByText(review.sent)).toBeVisible();
  await expect(
    page.getByRole("link", { name: review.google.action }),
  ).toHaveAttribute("href", googleReviewUrl);

  await comment.fill("E2E 2");
  await page.getByRole("button", { name: review.update }).click();
  await expect(page.getByText(review.updated)).toBeVisible();
  await page.reload();
  await expect(comment).toHaveValue("E2E 2");
  await expect(like).toHaveAttribute("aria-pressed", "true");
  await expect(stars.getByRole("radio", { checked: true })).toHaveValue("4");

  await owner.dispose();
});
