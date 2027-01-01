import { readFile } from "node:fs/promises";

import {
  type Locator,
  type Page,
  type PlaywrightWorkerArgs,
  expect,
} from "@playwright/test";

import common from "../messages/zh-TW/common.json";
import dialog from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";

export const API_URL =
  process.env.NEXT_PUBLIC_NEST_URL ?? "http://localhost:3001";

// biru-api scripts/seed-e2e.ts 建立的門市與菜單
export const STORE = { name: "E2E Store", slug: "e2e-store" };
export const MENU_PATH = `/zh-TW/order/pickup/${STORE.slug}`;
export const COUNTER_PATH = `/zh-TW/order/counter/${STORE.slug}`;
export const DRIVE_THRU_PATH = `/zh-TW/order/drive-thru/${STORE.slug}`;
export const DINE_IN_PATH = `/zh-TW/order/dine-in/${STORE.slug}`;
const PARTY_SIZE = "2";

// global.setup.ts 寫出，給依賴 setup 的測試讀
export const CUSTOMER_STATE = "playwright/.auth/customer.json";
export const OWNER_STATE = "playwright/.auth/owner.json";
export const PLATFORM_ADMIN_STATE = "playwright/.auth/platform-admin.json";
export const ORDER_QR_URLS = "playwright/.auth/order-qr.json";

export type OrderQrUrls = Record<
  "counter" | "dineIn" | "dineInOther" | "driveThru",
  string
>;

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

export const fillCustomer = async (page: Page) => {
  const { checkout } = order;
  const telephone = page.getByRole("textbox", {
    name: checkout.customer.telephone.label,
  });
  // React 接手前填的內容會被清掉，等購物車載入、按鈕可按才填
  await expect(
    page.getByRole("button", { name: checkout.placeOrder }),
  ).toBeEnabled();
  // 內用以桌號辨識，不問姓名
  if (!page.url().includes("/dine-in/"))
    await page
      .getByRole("textbox", { name: checkout.customer.name.label })
      .fill("E2E");
  await telephone.fill("0912345678");
};

export const pickCarrier = async (page: Page, carrier: string) => {
  const { checkout } = order;
  const carrierType = page.getByRole("combobox", {
    name: checkout.invoice.carrierType.label,
  });
  // 會員的預購券載入後會把下方的欄位往下推，點擊可能落空
  await clickUntilVisible(
    page.getByRole("radio", { name: checkout.invoice.personal }),
    carrierType,
  );
  const option = page.getByRole("option", { name: carrier });
  await clickUntilVisible(carrierType, option);
  await option.click();
  await expect(page.getByRole("listbox", { includeHidden: true })).toBeHidden();
};

// 還沒做完的訂單越多，最早可取餐時間越晚，選明天才不受其他測試的訂單影響
const pickupTimeDigits = () => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      month: "2-digit",
      timeZone: "Asia/Taipei",
      year: "numeric",
    })
      .formatToParts(Date.now() + 24 * 60 * 60 * 1000)
      .map(({ type, value }) => [type, value]),
  );

  return `${parts.year}${parts.month}${parts.day}${parts.hour}30`;
};

export const pickTomorrow = async (page: Page) => {
  const year = page
    .getByRole("group", { name: order.checkout.pickupTime.label })
    .getByRole("spinbutton")
    .first();
  // 先等預設的最早時間帶進來再整個清掉，才不會邊打邊被改
  await expect(year).toHaveText(/^\d{4}$/);
  await year.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Delete");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.type(pickupTimeDigits());
};

export const fillCashCheckout = async (page: Page) => {
  const { checkout } = order;
  await fillCustomer(page);
  await pickCarrier(page, checkout.invoice.none);
  await page.getByRole("radio", { name: checkout.payment.Cash }).check();
};

export const placeOrder = async (
  page: Page,
  menuPath: string,
  slug = STORE.slug,
) => {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url() === `${API_URL}/api/organizations/${slug}/orders`,
    ),
    page.getByRole("button", { name: order.checkout.placeOrder }).click(),
  ]);
  expect(response.ok()).toBe(true);
  const { confirmationNumber, id, orderNumber } = (await response.json()) as {
    confirmationNumber: string | null;
    id: string;
    orderNumber: string;
  };
  await page.waitForURL(({ pathname }) => pathname === `${menuPath}/complete`);

  return { id, orderNo: confirmationNumber || orderNumber };
};

// 訂單完成頁的一列：標籤和值在同一個容器，隱藏的是 Next.js 保留的上一頁
export const infoRow = (page: Page, label: string) =>
  page.getByText(label, { exact: true }).visible().locator("..");

export const submitCashCheckout = async (page: Page, menuPath: string) => {
  await fillCashCheckout(page);
  const { orderNo } = await placeOrder(page, menuPath);

  await expect(
    page.getByRole("heading", { name: order.complete.cashDue.title }),
  ).toBeVisible();
  await expect(
    page
      .getByText(order.complete.transaction.unpaid, { exact: true })
      .visible(),
  ).toBeVisible();
  await expect(infoRow(page, order.complete.transaction.orderNo)).toContainText(
    orderNo,
  );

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
  await page
    .getByRole("link", {
      exact: true,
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

export const LATTE_WITH_OAT_MILK_TOTAL = 135;

export const startCounterCheckout = async (page: Page) => {
  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
  await addLatteWithOatMilk(page, COUNTER_PATH);
  await page.goto(`${COUNTER_PATH}/checkout`);
};

export const newOwner = (
  playwright: PlaywrightWorkerArgs["playwright"],
  baseURL: string | undefined,
) =>
  playwright.request.newContext({
    extraHTTPHeaders: { origin: String(baseURL) },
    storageState: OWNER_STATE,
  });

export const moveOrder = async (
  owner: Awaited<ReturnType<typeof newOwner>>,
  orderId: string,
  status: string,
) => {
  const response = await owner.patch(
    `${API_URL}/api/organizations/${STORE.slug}/orders/transitions/${status}`,
    { data: { orderIds: [orderId] } },
  );
  expect(response.ok()).toBe(true);
};

export const orderIdOf = (page: Page) =>
  new URL(page.url()).searchParams.get("orderId") ?? "";

export const CANCELLATION_URL = "**/cancellation?**";

// 測試環境的綠界特店是假的，查不到付款結果時後端不會取消
export const skipPaymentCheck = (page: Page) =>
  page.route(CANCELLATION_URL, (route) =>
    route.continue({
      url: route
        .request()
        .url()
        .replace(/&?unpaidOnly=true/, ""),
    }),
  );

// Mobile Safari 沒有滾輪；等畫面更新完再捲下一次，不然連續兩次會合成一次
// https://playwright.dev/docs/api/class-mouse#mouse-wheel
export const scrollBy = (page: Page, top: number) =>
  page.evaluate(async (top) => {
    window.scrollBy({ top, behavior: "instant" });
    for (let frame = 0; frame < 2; frame += 1)
      await new Promise(requestAnimationFrame);
  }, top);
