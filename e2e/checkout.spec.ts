import { type Page, expect, test } from "@playwright/test";

import common from "../messages/zh-TW/common.json";
import dialog from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";
import validation from "../messages/zh-TW/validation.json";

import { registerMember } from "./accounts";
import {
  API_URL,
  COUNTER_PATH,
  LATTE_WITH_OAT_MILK_TOTAL,
  STORE,
  clickUntilVisible,
  fillCashCheckout,
  fillCustomer,
  infoRow,
  pickCarrier,
  placeOrder,
  startCounterCheckout,
} from "./fixtures";

const { cart, complete, checkout } = order;
const { invoice, payment } = checkout;

const isOrderRequest = (url: string, method: string) =>
  method === "POST" &&
  url === `${API_URL}/api/organizations/${STORE.slug}/orders`;

const payCash = async (page: Page) => {
  await page.getByRole("radio", { name: payment.Cash }).check();
  await placeOrder(page, COUNTER_PATH);
};

const answerBarcodeCheck = (page: Page, isExist: boolean) =>
  page.route("**/api/ecpay/check-barcode", (route) =>
    route.fulfill({ json: { isExist }, status: 201 }),
  );

test("tells the customer what is missing or malformed before ordering", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (isOrderRequest(request.url(), request.method()))
      requests.push(request.url());
  });
  await startCounterCheckout(page);
  const placeOrderButton = page.getByRole("button", {
    name: checkout.placeOrder,
  });
  await clickUntilVisible(
    placeOrderButton,
    page.getByText(validation.name.required, { exact: true }),
  );
  await page
    .getByRole("textbox", { name: checkout.customer.telephone.label })
    .fill("123");
  await page
    .getByRole("textbox", {
      name: new RegExp(`^${checkout.customer.email.label}`),
    })
    .fill("not-an-email");

  await placeOrderButton.click();

  for (const message of [
    validation.name.required,
    validation.telephone.invalid,
    validation.email.invalid,
    validation.invoiceType.notSelected,
    validation.payment.notSelected,
  ])
    await expect(page.getByText(message, { exact: true })).toBeVisible();
  expect(requests).toEqual([]);
});

test("keeps the total, the way back and the next step in view", async ({
  page,
}) => {
  await startCounterCheckout(page);
  const bar = page.locator("[data-bottom-bar]");
  const placeOrderButton = bar.getByRole("button", {
    name: checkout.placeOrder,
  });
  await fillCustomer(page);
  await pickCarrier(page, invoice.none);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(placeOrderButton).toBeInViewport({ ratio: 1 });

  await placeOrderButton.click();
  const message = page.getByText(validation.payment.notSelected);
  await expect(message).toBeInViewport({ ratio: 1 });
  await expect(async () => {
    const messageBox = await message.boundingBox();
    const barBox = await bar.boundingBox();
    expect(messageBox!.y + messageBox!.height).toBeLessThanOrEqual(barBox!.y);
  }).toPass();

  const back = bar.getByRole("button", { name: checkout.back });
  await expect(placeOrderButton).toContainText(`$${LATTE_WITH_OAT_MILK_TOTAL}`);
  await back.click();
  await page.waitForURL(`${COUNTER_PATH}/cart`);

  await expect(bar.getByRole("button", { name: cart.next })).toBeInViewport({
    ratio: 1,
  });
  await bar.getByRole("button", { name: cart.back }).click();
  await page.waitForURL(COUNTER_PATH);
});

test("scrolls to the first thing to fix, also where focusing does not scroll", async ({
  page,
}) => {
  // iOS 對單選鈕等表單元件 focus() 時不會捲動頁面
  await page.addInitScript(() => {
    const { focus } = HTMLElement.prototype;
    HTMLElement.prototype.focus = function (options) {
      focus.call(this, { ...options, preventScroll: true });
    };
  });
  await startCounterCheckout(page);
  await fillCustomer(page);
  const placeOrderButton = page.getByRole("button", {
    name: checkout.placeOrder,
  });
  const name = page.getByRole("textbox", {
    name: checkout.customer.name.label,
  });

  await page.evaluate(() => window.scrollTo(0, 0));
  await placeOrderButton.click();
  await expect(page.getByText(validation.payment.notSelected)).toBeInViewport({
    ratio: 1,
  });

  await name.fill("");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await placeOrderButton.click();
  await expect(
    page.getByText(validation.name.required, { exact: true }),
  ).toBeInViewport({ ratio: 1 });
  await expect(name).toBeFocused();
});

test("says that an invoice needs only a phone number or an email", async ({
  page,
}) => {
  await startCounterCheckout(page);
  const hint = page.getByText(checkout.customer.eitherContactAccepted, {
    exact: true,
  });
  await expect(hint).toBeVisible();
});

test("asks for the invoice type and method instead of choosing them", async ({
  page,
}) => {
  await startCounterCheckout(page);
  await fillCustomer(page);
  const types = page.getByRole("radiogroup", { name: invoice.title });
  const carrierType = page.getByRole("combobox", {
    name: invoice.carrierType.label,
  });
  const placeOrderButton = page.getByRole("button", {
    name: checkout.placeOrder,
  });
  await expect(types.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(carrierType).toBeHidden();

  await placeOrderButton.click();
  await expect(
    page.getByText(validation.invoiceType.notSelected, { exact: true }),
  ).toBeInViewport();
  await expect(types.getByRole("radio").first()).toBeFocused();

  await types.getByRole("radio", { name: invoice.personal }).check();
  await expect(carrierType).toContainText(invoice.carrierType.placeholder);
  await placeOrderButton.click();
  await expect(
    page.getByText(validation.carrierType.notSelected, { exact: true }),
  ).toBeInViewport();
  await expect(carrierType).toBeFocused();

  await pickCarrier(page, invoice.none);
  await payCash(page);
  await expect(infoRow(page, invoice.carrierType.label)).toContainText(
    invoice.none,
  );
});

test("fills in the member's last barcode only after they choose it", async ({
  page,
}) => {
  await answerBarcodeCheck(page, true);
  await registerMember(page);
  await startCounterCheckout(page);
  await fillCustomer(page);
  await pickCarrier(page, invoice.mobile);
  const carrierNum = page.getByRole("textbox", { name: invoice.carrierNum });
  await carrierNum.fill("/ABC1234");
  await payCash(page);

  await startCounterCheckout(page);
  await expect(
    page
      .getByRole("radiogroup", { name: invoice.title })
      .getByRole("radio", { checked: true }),
  ).toHaveCount(0);

  await pickCarrier(page, invoice.certificate);
  await expect(carrierNum).toHaveValue("");
  await pickCarrier(page, invoice.mobile);
  await expect(carrierNum).toHaveValue("/ABC1234");
});

test("keeps a mobile barcode that exists on the order's invoice", async ({
  page,
}) => {
  await answerBarcodeCheck(page, true);
  await startCounterCheckout(page);
  await fillCustomer(page);
  await pickCarrier(page, invoice.mobile);
  await page
    .getByRole("textbox", { name: invoice.carrierNum })
    .fill("/ABC1234");
  await payCash(page);

  await expect(infoRow(page, invoice.carrierType.label)).toContainText(
    invoice.mobile,
  );
  await expect(infoRow(page, invoice.carrierNum)).toContainText("/ABC1234");
});

test("does not order with a mobile barcode that does not exist", async ({
  page,
}) => {
  await answerBarcodeCheck(page, false);
  await startCounterCheckout(page);
  await fillCustomer(page);
  await pickCarrier(page, invoice.mobile);
  await page
    .getByRole("textbox", { name: invoice.carrierNum })
    .fill("/ABC1234");
  await page.getByRole("radio", { name: payment.Cash }).check();
  await page.getByRole("button", { name: checkout.placeOrder }).click();

  await expect(
    page.getByText(validation.carrierNum.mobile.notFound),
  ).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${COUNTER_PATH}/checkout$`));
});

test("keeps the citizen digital certificate on the order's invoice", async ({
  page,
}) => {
  await startCounterCheckout(page);
  await fillCustomer(page);
  await pickCarrier(page, invoice.certificate);
  await page
    .getByRole("textbox", { name: invoice.carrierNum })
    .fill("AB12345678901234");
  await payCash(page);

  await expect(infoRow(page, invoice.carrierNum)).toContainText(
    "AB12345678901234",
  );
});

test("orders with a company invoice", async ({ page }) => {
  const company = {
    address: "桃園市大園區中正東路一段1號",
    name: "範例咖啡有限公司",
    representativeName: "王小明",
  };
  await page.route("**/api/gcis/12345675", (route) =>
    route.fulfill({ json: company }),
  );
  await startCounterCheckout(page);
  await fillCustomer(page);
  await page.getByRole("radio", { name: invoice.company }).check();
  await page
    .getByRole("textbox", { name: invoice.customerIdentifier.label })
    .fill("12345675");
  await expect(
    page.getByRole("textbox", { name: invoice.customerName }),
  ).toHaveValue(company.name);
  await expect(
    page.getByText(
      invoice.refundConsent.replace("{action}", checkout.placeOrder),
    ),
  ).toBeVisible();
  const [request] = await Promise.all([
    page.waitForRequest((request) =>
      isOrderRequest(request.url(), request.method()),
    ),
    payCash(page),
  ]);
  expect(request.postDataJSON()).toMatchObject({ invoiceConsented: true });

  await expect(infoRow(page, invoice.title)).toContainText(invoice.company);
  await expect(infoRow(page, invoice.customerIdentifier.label)).toContainText(
    "12345675",
  );
  await expect(infoRow(page, invoice.customerName)).toContainText(company.name);
});

test("orders with a donated invoice", async ({ page }) => {
  await page.route("**/api/donate-codes", (route) =>
    route.fulfill({
      json: [{ donateCode: "919", donateNm: "社團法人範例協會" }],
    }),
  );
  await startCounterCheckout(page);
  await fillCustomer(page);
  await page.getByRole("radio", { name: invoice.donate }).check();
  await page.getByRole("combobox", { name: invoice.donateCode.label }).click();
  await page.getByRole("option", { name: /社團法人範例協會/ }).click();
  await payCash(page);

  await expect(infoRow(page, invoice.title)).toContainText(invoice.donate);
  await expect(infoRow(page, invoice.donateCode.label)).toContainText("919");
});

test("empties the cart even when the customer leaves before the order opens", async ({
  context,
  page,
}) => {
  await startCounterCheckout(page);
  await fillCashCheckout(page);
  await page.route(/\/complete\?/, () => {});
  await Promise.all([
    page.waitForRequest(/\/complete\?.*orderId=/),
    page.getByRole("button", { name: checkout.placeOrder }).click(),
  ]);

  const newPage = await context.newPage();
  await page.close();
  await newPage.goto(`${COUNTER_PATH}/cart`);
  await expect(
    newPage.getByText(common.empty, { exact: true }).visible().first(),
  ).toBeVisible();
});

test("copies the order number", async ({ browserName, context, page }) => {
  // https://playwright.dev/docs/api/class-browsercontext#browser-context-grant-permissions
  if (browserName === "chromium")
    await context.grantPermissions(["clipboard-write"]);
  await startCounterCheckout(page);
  await fillCustomer(page);
  await pickCarrier(page, invoice.none);
  await payCash(page);

  await page
    .getByRole("button", { name: complete.transaction.orderNo })
    .click();

  await expect(page.getByText(complete.copied)).toBeVisible();
});

test("doesn't carry the last order's choices over to the next order", async ({
  page,
}) => {
  const remark = page
    .getByRole("textbox", {
      name: new RegExp(`^${checkout.customer.remark.label}`),
    })
    .visible();
  await startCounterCheckout(page);
  await fillCashCheckout(page);
  await remark.fill("不要花生");
  await placeOrder(page, COUNTER_PATH);
  // 不重新載入頁面，Next.js 才會留著上一張訂單的結帳頁
  await page.getByRole("button", { name: cart.back }).click();
  await page.waitForURL(COUNTER_PATH);
  const itemDialog = page.getByRole("dialog", { name: "Latte" });
  await clickUntilVisible(
    page
      .getByRole("button", { name: /^Latte/ })
      .visible()
      .last(),
    itemDialog,
  );
  await itemDialog.getByRole("radio", { name: /^Oat milk/ }).check();
  await itemDialog.getByRole("button", { name: dialog.addToCart }).click();
  await page.getByRole("link", { name: cart.view }).visible().last().click();
  await page.waitForURL(`${COUNTER_PATH}/cart`);
  await page.getByRole("button", { name: cart.next }).click();
  await page.waitForURL(`${COUNTER_PATH}/checkout`);

  await expect(
    page.getByRole("radio", { name: invoice.personal }).visible(),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { checked: true }).visible(),
  ).toHaveCount(0);
  await expect(remark).toHaveValue("");

  await page.getByRole("button", { name: checkout.placeOrder }).click();
  await expect(
    page.getByText(validation.invoiceType.notSelected, { exact: true }),
  ).toBeInViewport();
});
