import { readFile } from "node:fs/promises";

import { type Locator, type Page, expect } from "@playwright/test";

import common from "../messages/zh-TW/common.json";
import dialog from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";

export const API_URL =
  process.env.NEXT_PUBLIC_NEST_URL ?? "http://localhost:3001";

// biru-api scripts/seed-e2e.ts 建立的門市與菜單
export const STORE = { name: "E2E Store", slug: "e2e-store" };
export const MENU_PATH = `/zh-TW/order/pickup/${STORE.slug}`;
export const COUNTER_PATH = `/zh-TW/order/counter/${STORE.slug}`;
export const DINE_IN_PATH = `/zh-TW/order/dine-in/${STORE.slug}`;
const PARTY_SIZE = "2";

// global.setup.ts 寫出，給依賴 setup 的測試讀
export const CUSTOMER_STATE = "playwright/.auth/customer.json";
export const OWNER_STATE = "playwright/.auth/owner.json";
export const ORDER_QR_URLS = "playwright/.auth/order-qr.json";

export type OrderQrUrls = Record<"counter" | "dineIn" | "dineInOther", string>;

// 水合完成前的點擊不會有反應，所以重試到畫面出現為止
export const clickUntilVisible = async (target: Locator, expected: Locator) => {
  await expect(async () => {
    if (!(await expected.isVisible())) await target.click({ timeout: 1_000 });
    await expect(expected).toBeVisible({ timeout: 1_000 });
  }).toPass();
};

export const addLatteWithOatMilk = async (page: Page, menuPath = MENU_PATH) => {
  await page.goto(menuPath);

  const itemDialog = page.getByRole("dialog", { name: "Latte" });
  await clickUntilVisible(
    page.getByRole("button", { name: /^Latte/ }).last(),
    itemDialog,
  );
  await itemDialog.getByRole("radio", { name: /^Oat milk/ }).check();
  await itemDialog.getByRole("button", { name: dialog.addToCart }).click();
  await expect(itemDialog).toBeHidden();
};

export const scanOrderQr = async (page: Page, mode: keyof OrderQrUrls) => {
  const urls = JSON.parse(await readFile(ORDER_QR_URLS, "utf8")) as OrderQrUrls;

  await page.goto(urls[mode]);
};

export const fillCashCheckout = async (page: Page) => {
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
  await expect(page.getByRole("listbox", { includeHidden: true })).toBeHidden();
  await page.getByRole("radio", { name: checkout.payment.Cash }).check();
};

export const submitCashCheckout = async (page: Page, menuPath: string) => {
  await fillCashCheckout(page);

  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url() === `${API_URL}/api/organizations/${STORE.slug}/orders`,
    ),
    page.getByRole("button", { name: order.checkout.placeOrder }).click(),
  ]);
  expect(response.ok()).toBe(true);
  const { confirmationNumber, orderNumber } = (await response.json()) as {
    confirmationNumber: string | null;
    orderNumber: string;
  };
  const orderNo = confirmationNumber || orderNumber;

  await page.waitForURL(({ pathname }) => pathname === `${menuPath}/complete`);
  await expect(
    page.getByRole("heading", { name: order.complete.cashDue.title }),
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

export const placeCashOrder = async (
  page: Page,
  menuPath: string,
  search = "",
) => {
  await page.goto(`${menuPath}/checkout${search}`);

  return submitCashCheckout(page, menuPath);
};

export const enterDineIn = async (
  page: Page,
  table: "dineIn" | "dineInOther",
) => {
  await scanOrderQr(page, table);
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

  return { search, tableNumber };
};

export const dineInLabel = (tableNumber: string) =>
  [
    order.mode.dineIn.label,
    order.mode.dineIn.tableNumber.value.replace("{tableNumber}", tableNumber),
  ].join(common.delimiter);
