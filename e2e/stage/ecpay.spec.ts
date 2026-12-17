// https://developers.ecpay.com.tw/?p=49114

import { type Page, expect, test } from "@playwright/test";

import dialog from "../../messages/zh-TW/dialog.json";
import order from "../../messages/zh-TW/order.json";

const STORE_SLUG = process.env.E2E_STAGE_STORE;
const ECPAY_STAGE_URL = "https://payment-stage.ecpay.com.tw/";
const TEST_CARD = { cvv: "222", number: "4311952222222222" };
const CUSTOMER = { name: "E2E 自動測試", telephone: "0912345678" };
const INVOICE_NUMBER = /^[A-Z]{2}\d{8}$/;

const stockLeft = new RegExp(
  [order.menuItem.stockLeft, order.menuItem.stockLeftToday]
    .map((text) => text.replace("{stock}", "\\d+"))
    .join("|"),
);

const taipeiParts = (time: number) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      month: "2-digit",
      timeZone: "Asia/Taipei",
      year: "numeric",
    })
      .formatToParts(time)
      .map(({ type, value }) => [type, value]),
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
  await expect(items.first()).toBeVisible();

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
  await page.getByRole("radio", { name: checkout.payment.Credit }).check();
};

// 綠界測試環境的信用卡付款頁；欄位 id 以第一次實際執行的 trace 為準
const payWithTestCard = async (page: Page) => {
  const expiry = taipeiParts(Date.now() + 62 * 24 * 60 * 60 * 1000);

  for (const [index, part] of (
    TEST_CARD.number.match(/\d{4}/g) ?? []
  ).entries())
    await page.locator(`#CCpart${index + 1}`).fill(part);

  for (const [selector, value] of [
    ["#creditMM", expiry.month],
    ["#creditYY", expiry.year.slice(-2)],
  ] as const) {
    const field = page.locator(selector);
    if ((await field.evaluate((element) => element.tagName)) === "SELECT")
      await field.selectOption(value);
    else await field.fill(value);
  }

  await page.locator("#CreditBackThree").fill(TEST_CARD.cvv);

  const cellPhone = page.locator("#CellPhoneCheck");
  if (await cellPhone.isVisible()) await cellPhone.fill(CUSTOMER.telephone);

  await page.locator("#CreditPaySubmit").click();
};

test("pays a guest pickup order with ECPay's test card and issues the invoice", async ({
  page,
}) => {
  if (!STORE_SLUG) throw new Error("E2E_STAGE_STORE is required");
  const menuPath = `/zh-TW/order/pickup/${STORE_SLUG}`;

  await test.step("adds an item and fills the checkout", async () => {
    await addCheapestItem(page, menuPath);
    await page.goto(`${menuPath}/checkout`);
    await fillCheckout(page);
  });

  await test.step("goes to ECPay's test cashier", async () => {
    await page.getByRole("button", { name: order.checkout.placeOrder }).click();
    await page.waitForURL(
      (url) =>
        url.hostname === "payment.ecpay.com.tw" ||
        url.href.startsWith(ECPAY_STAGE_URL),
      { timeout: 60_000 },
    );
    // stage 後端若被切成綠界正式環境，測試卡號不能送出
    expect(page.url()).toMatch(new RegExp(`^${ECPAY_STAGE_URL}`));
  });

  await test.step("pays with the test card", async () => {
    await payWithTestCard(page);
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
      await expect(page.getByText(INVOICE_NUMBER)).toBeVisible({
        timeout: 5_000,
      });
    }).toPass({ intervals: [10_000], timeout: 3 * 60_000 });
  });
});
