// https://developers.ecpay.com.tw/?p=2856
// https://developers.ecpay.com.tw/8989/

import { type Page, expect, test } from "@playwright/test";

import dialog from "../../messages/zh-TW/dialog.json";
import order from "../../messages/zh-TW/order.json";

import {
  TEST_CARD,
  fillTestCard,
  passDeploymentProtection,
  taipeiParts,
} from "./helpers";

const STORE_SLUG = process.env.E2E_STAGE_STORE;
const ECPAY_STAGE_HOST = /-stage\.ecpay\.com\.tw$/;
const CUSTOMER = { name: "E2E 自動測試", telephone: "0912345678" };
const INVOICE_NUMBER = /^[A-Z]{2}\d{8}$/;

const stockLeft = new RegExp(
  [order.menuItem.stockLeft, order.menuItem.stockLeftToday]
    .map((text) => text.replace("{stock}", "\\d+"))
    .join("|"),
);

const pickupTimeDigits = () => {
  const parts = taipeiParts(Date.now() + 2 * 60 * 60 * 1000);

  return `${parts.year}${parts.month}${parts.day}${parts.hour}30`;
};

// 最便宜、沒有標示剩餘數量的品項先試；有必選客製的品項加不進購物車，就換下一個
const addCheapestItem = async (page: Page, menuPath: string) => {
  await page.goto(menuPath);

  const items = page
    .getByRole("button")
    .filter({ has: page.getByRole("heading", { level: 6 }) });
  await expect(
    items.first(),
    "點餐頁沒有載入品項：先看 Vercel 專案 biru 的 Runtime Errors 有沒有逾時",
  ).toBeVisible();

  const candidates = (await items.all()).map(async (item, index) => {
    const text = await item.innerText();
    const price = Number(
      text.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*$/)?.[1] ?? NaN,
    );

    return { index, price, stockLimited: stockLeft.test(text) };
  });
  const sorted = (await Promise.all(candidates))
    .filter(({ price, stockLimited }) => !stockLimited && price > 0)
    .sort((a, b) => a.price - b.price);

  const itemDialog = page.getByRole("dialog");
  for (const { index } of sorted.slice(0, 5)) {
    await expect(async () => {
      if (!(await itemDialog.isVisible()))
        await items.nth(index).click({ timeout: 1_000 });
      await expect(itemDialog).toBeVisible({ timeout: 1_000 });
    }).toPass();

    await itemDialog.getByRole("button", { name: dialog.addToCart }).click();
    const added = await itemDialog
      .waitFor({ state: "hidden", timeout: 2_000 })
      .then(
        () => true,
        () => false,
      );
    if (added) return;

    await page.keyboard.press("Escape");
    await expect(itemDialog).toBeHidden();
  }

  throw new Error("No menu item could be added to the cart without options");
};

const fillCheckout = async (page: Page) => {
  const { checkout } = order;
  const telephone = page.getByRole("textbox", {
    name: checkout.customer.telephone.label,
  });
  await expect(telephone).toBeEditable();
  await page
    .getByRole("textbox", { name: checkout.customer.name.label })
    .fill(CUSTOMER.name);
  await telephone.fill(CUSTOMER.telephone);
  await page
    .getByRole("group", { name: checkout.pickupTime.label })
    .getByRole("spinbutton")
    .first()
    .click();
  await page.keyboard.type(pickupTimeDigits());
  await page.getByRole("radio", { name: checkout.invoice.personal }).check();
  await page
    .getByRole("combobox", { name: checkout.invoice.carrierType.label })
    .click();
  await page.getByRole("option", { name: checkout.invoice.none }).click();
  await expect(page.getByRole("listbox", { includeHidden: true })).toBeHidden();
  await page.getByRole("radio", { name: checkout.payment.Credit }).check();
};

const passThreeDVerification = async (page: Page) => {
  await page.locator("#GetOTPPwd").click();
  await page.locator("#OTP").fill(TEST_CARD.otp);
  await page.locator("#OTPSend").click();
};

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus)
    await testInfo.attach("page.html", {
      body: await page.content(),
      contentType: "text/html",
    });
});

test("pays a guest pickup order with ECPay's test card and issues the invoice", async ({
  baseURL,
  context,
  page,
}) => {
  if (!STORE_SLUG) throw new Error("E2E_STAGE_STORE is required");
  if (!baseURL) throw new Error("baseURL is required");
  const menuPath = `/zh-TW/order/pickup/${STORE_SLUG}`;

  await test.step("passes the deployment protection", () =>
    passDeploymentProtection(context, baseURL));

  await test.step("adds an item and fills the checkout", async () => {
    await addCheapestItem(page, menuPath);
    await page.goto(`${menuPath}/checkout`);
    await fillCheckout(page);
  });

  await test.step("opens ECPay's embedded test form", async () => {
    const [tokenResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().endsWith("/api/ecpay/embedded/token"),
        { timeout: 60_000 },
      ),
      page.getByRole("button", { name: order.checkout.placeOrder }).click(),
    ]);
    // stage 後端若被切成綠界正式環境，測試卡號不能送出
    expect(await tokenResponse.json()).toMatchObject({ serverType: "Stage" });
  });

  await test.step("pays with the test card", async () => {
    const pay = page.getByRole("button", {
      name: order.complete.embeddedPayment.pay,
    });
    await expect(pay).toBeVisible({ timeout: 60_000 });
    await fillTestCard(page);
    await pay.click();

    await page.waitForURL((url) => ECPAY_STAGE_HOST.test(url.hostname), {
      timeout: 60_000,
    });
    await passThreeDVerification(page);
    await page.waitForURL((url) => url.pathname === `${menuPath}/complete`, {
      timeout: 3 * 60_000,
    });
  });

  // 後端忽略 SimulatePaid=1 的通知，所以付款成功代表綠界送來的是真的刷卡通知
  await test.step("shows the paid order and its invoice number", async () => {
    await expect(
      page.getByRole("heading", { name: order.complete.success.title }),
    ).toBeVisible({ timeout: 2 * 60_000 });
    await expect(
      page.getByText(order.complete.transaction.orderNo, { exact: true }),
    ).toBeVisible();

    await expect(async () => {
      await page.reload();
      await expect(
        page.getByText(INVOICE_NUMBER),
        "已付款但沒有開出發票：在 Render 的 biru-api-stage 找 Failed to issue invoice；5070350 是綠界共用的測試特店沒有可用字軌，不是程式問題",
      ).toBeVisible({ timeout: 5_000 });
    }).toPass({ intervals: [10_000], timeout: 3 * 60_000 });
  });
});
