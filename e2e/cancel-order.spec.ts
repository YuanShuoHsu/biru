import {
  type Page,
  type PlaywrightWorkerArgs,
  expect,
  test,
} from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import order from "../messages/zh-TW/order.json";

import {
  API_URL,
  CUSTOMER_STATE,
  MENU_PATH,
  PLATFORM_ADMIN_STATE,
  STORE,
  addLatteWithOatMilk,
  clickUntilVisible,
  fillCustomer,
  pickCarrier,
  pickTomorrow,
  placeOrder,
} from "./fixtures";

const { cancel, cancelling, freeScheduled, refunded } = order.complete;

// 綠界退刷沒有測試環境，用全額折抵的訂單走完整個取消流程
const reserveFreeOrder = async (
  page: Page,
  playwright: PlaywrightWorkerArgs["playwright"],
) => {
  const code = `E2E${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const admin = await playwright.request.newContext({
    extraHTTPHeaders: { origin: "http://localhost:3000" },
    storageState: PLATFORM_ADMIN_STATE,
  });
  const created = await admin.post(`${API_URL}/api/coupons`, {
    data: { code, discountType: "percentage", discountValue: 100 },
  });
  expect(created.ok()).toBe(true);
  await admin.dispose();

  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/checkout`);
  await fillCustomer(page);
  await pickTomorrow(page);
  await pickCarrier(page, order.checkout.invoice.none);
  await page
    .getByRole("radio", { name: order.checkout.payment.Credit })
    .check();
  const coupon = page.getByRole("combobox", {
    name: new RegExp(`^${order.checkout.coupon.label}`),
  });
  await coupon.fill(code);
  await Promise.all([
    page.waitForResponse("**/coupons/validate"),
    coupon.press("Enter"),
  ]);
  const { orderNo } = await placeOrder(page, MENU_PATH);
  await expect(
    page.getByRole("heading", { name: freeScheduled.title }),
  ).toBeVisible();
  await expect(page.getByText(freeScheduled.subtitle)).toBeVisible();

  return orderNo;
};

const cancelButton = (page: Page) =>
  page.getByRole("button", { name: cancel.label, exact: true }).visible();

const openCancelDialog = async (page: Page) => {
  const dialog = page.getByRole("dialog", { name: cancel.label });
  await clickUntilVisible(cancelButton(page).first(), dialog);

  return dialog;
};

test("cancels a scheduled pickup from its order page", async ({
  page,
  playwright,
}) => {
  await reserveFreeOrder(page, playwright);
  await expect(
    page.getByText(cancel.until.split("{time}")[0]).visible().first(),
  ).toBeVisible();

  const kept = await openCancelDialog(page);
  await expect(kept).toContainText(cancel.contentText.free);
  await kept.getByRole("button", { name: cancel.keep }).click();
  await expect(kept).toBeHidden();

  const dialog = await openCancelDialog(page);
  await dialog.getByRole("button", { name: cancel.label }).click();

  await expect(
    page.getByRole("heading", { name: refunded.title }),
  ).toBeVisible();
  await expect(cancelButton(page)).toHaveCount(0);

  await page.reload();
  await expect(
    page.getByRole("heading", { name: refunded.title }),
  ).toBeVisible();
});

test("tells the customer when the refund fails or is still being confirmed", async ({
  page,
  playwright,
}) => {
  await reserveFreeOrder(page, playwright);
  const message = "The refund didn't go through";
  await page.route("**/cancellation?*", (route) =>
    route.fulfill({ json: { code: "cancelFailed", message }, status: 503 }),
  );
  const failed = await openCancelDialog(page);
  await failed.getByRole("button", { name: cancel.label }).click();
  await expect(page.getByText(message)).toBeVisible();
  await expect(failed).toBeHidden();
  await expect(cancelButton(page)).toBeVisible();

  const { searchParams } = new URL(page.url());
  const receipt = (await (
    await page.request.get(
      `${API_URL}/api/organizations/${STORE.slug}/orders/${searchParams.get("orderId")}`,
      { params: { accessToken: searchParams.get("accessToken") ?? "" } },
    )
  ).json()) as object;
  await page.route("**/cancellation?*", (route) =>
    route.fulfill({
      json: { ...receipt, cancellableUntil: null, cancellationPending: true },
    }),
  );
  await (await openCancelDialog(page))
    .getByRole("button", { name: cancel.label })
    .click();

  await expect(
    page.getByRole("heading", { name: cancelling.title }),
  ).toBeVisible();
  await expect(cancelButton(page)).toHaveCount(0);
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("cancels a scheduled pickup from the order history", async ({
    page,
    playwright,
  }) => {
    const orderNo = await reserveFreeOrder(page, playwright);

    await page.goto("/zh-TW/auth/orders");
    const summaries = page.getByRole("button", {
      name: auth.orders.status.OrderProcessing,
    });
    const orderNoText = page
      .getByText(`${order.complete.transaction.orderNo} ${orderNo}`, {
        exact: true,
      })
      .visible();
    await expect(summaries.first()).toBeVisible();
    // 其他測試也用同一個會員下單，逐筆展開找出這一筆
    for (const summary of await summaries.all()) {
      await clickUntilVisible(
        summary,
        summary.and(page.getByRole("button", { expanded: true })),
      );
      if (await orderNoText.isVisible()) break;
    }
    await expect(
      page.locator(".MuiCollapse-entered").filter({ has: orderNoText }),
    ).toBeVisible();

    const [response] = await Promise.all([
      page.waitForResponse((candidate) =>
        candidate.url().endsWith("/cancellation"),
      ),
      openCancelDialog(page).then((dialog) =>
        dialog.getByRole("button", { name: cancel.label }).click(),
      ),
    ]);

    expect(response.ok()).toBe(true);
    await expect(page.getByText(cancel.success, { exact: true })).toBeVisible();
    await expect(cancelButton(page)).toHaveCount(0);
  });
});
