import { readFile } from "node:fs/promises";

import { type Page, expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import common from "../messages/zh-TW/common.json";
import order from "../messages/zh-TW/order.json";

import {
  API_URL,
  CUSTOMER_STATE,
  MENU_PATH,
  ORDER_QR_URLS,
  type OrderQrUrls,
  STORE,
  addLatteWithOatMilk,
  clickUntilVisible,
} from "./fixtures";

const COUNTER_PATH = `/zh-TW/order/counter/${STORE.slug}`;
const DINE_IN_PATH = `/zh-TW/order/dine-in/${STORE.slug}`;
const PARTY_SIZE = "2";

const scanOrderQr = async (page: Page, mode: keyof OrderQrUrls) => {
  const urls = JSON.parse(await readFile(ORDER_QR_URLS, "utf8")) as OrderQrUrls;

  await page.goto(urls[mode]);
};

const placeCashOrder = async (page: Page, menuPath: string, search = "") => {
  await page.goto(`${menuPath}/checkout${search}`);

  const { checkout } = order;
  const telephone = page.getByRole("textbox", {
    name: checkout.customer.telephone.label,
  });
  await expect(telephone).toBeEditable();
  await page
    .getByRole("textbox", { name: checkout.customer.name.label })
    .fill("E2E");
  await telephone.fill("0912345678");
  await page.getByRole("radio", { name: checkout.invoice.personal }).check();
  await page
    .getByRole("combobox", { name: checkout.invoice.carrierType.label })
    .click();
  await page.getByRole("option", { name: checkout.invoice.none }).click();
  await page.getByRole("radio", { name: checkout.payment.Cash }).check();

  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url() === `${API_URL}/api/organizations/${STORE.slug}/orders`,
    ),
    page.getByRole("button", { name: checkout.placeOrder }).click(),
  ]);
  expect(response.ok()).toBe(true);
  const { confirmationNumber, orderNumber } = (await response.json()) as {
    confirmationNumber: string | null;
    orderNumber: string;
  };
  const orderNo = confirmationNumber || orderNumber;

  await page.waitForURL(({ pathname }) => pathname === `${menuPath}/complete`);
  await expect(
    page.getByRole("heading", { name: order.complete.success.title }),
  ).toBeVisible();
  await expect(
    page.getByText(order.complete.transaction.unpaid, { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByText(order.complete.transaction.orderNo, { exact: true })
      .locator(".."),
  ).toContainText(orderNo);

  return orderNo;
};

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
  await scanOrderQr(page, "dineIn");
  await page.waitForURL(
    ({ pathname, searchParams }) =>
      pathname === DINE_IN_PATH && searchParams.has("tableNumber"),
  );
  const tableNumber = new URL(page.url()).searchParams.get("tableNumber") ?? "";

  const { partySize } = order.mode.dineIn;
  await clickUntilVisible(
    page.getByRole("combobox", { name: partySize.select.label }),
    page.getByRole("listbox"),
  );
  await page
    .getByRole("option", {
      name: partySize.select.value.replace("{count}", PARTY_SIZE),
    })
    .click();
  await page.waitForURL(
    ({ searchParams }) => searchParams.get("partySize") === PARTY_SIZE,
  );

  const search = `?${new URLSearchParams({ partySize: PARTY_SIZE, tableNumber })}`;
  await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);
  await placeCashOrder(page, DINE_IN_PATH, search);

  await expect(
    page.getByText(
      [
        order.mode.dineIn.label,
        order.mode.dineIn.tableNumber.value.replace(
          "{tableNumber}",
          tableNumber,
        ),
      ].join(common.delimiter),
      { exact: true },
    ),
  ).toBeVisible();
});
