import { createHash } from "node:crypto";

import {
  type APIRequestContext,
  type Page,
  expect,
  test,
} from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import order from "../messages/zh-TW/order.json";

import { MENU_PATH, addLatteWithOatMilk } from "./fixtures";

const API_URL = process.env.NEXT_PUBLIC_NEST_URL ?? "http://localhost:3001";
const ECPAY_STAGE_URL = "https://payment-stage.ecpay.com.tw/";
const ECPAY_AIO_CHECKOUT_URL = `${ECPAY_STAGE_URL}Cashier/AioCheckOut/V5`;
const LATTE_WITH_OAT_MILK_TOTAL = "135";

// https://developers.ecpay.com.tw/?p=2902
const checkMacValue = (fields: Record<string, string>) => {
  const { ECPAY_BASE_HASH_IV, ECPAY_BASE_HASH_KEY } = process.env;
  if (!ECPAY_BASE_HASH_KEY || !ECPAY_BASE_HASH_IV)
    throw new Error(
      "ECPAY_BASE_HASH_KEY and ECPAY_BASE_HASH_IV must match biru-api",
    );

  const sorted = Object.keys(fields)
    .sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1))
    .map((key) => `${key}=${fields[key]}`)
    .join("&");
  const raw = `HashKey=${ECPAY_BASE_HASH_KEY}&${sorted}&HashIV=${ECPAY_BASE_HASH_IV}`;
  const encoded = encodeURIComponent(raw)
    .replace(/[!'()*~]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)
    .toLowerCase()
    .replace(/%20/g, "+")
    .replace(/%2d/g, "-")
    .replace(/%5f/g, "_")
    .replace(/%2e/g, ".")
    .replace(/%21/g, "!")
    .replace(/%2a/g, "*")
    .replace(/%28/g, "(")
    .replace(/%29/g, ")");

  return createHash("sha256").update(encoded).digest("hex").toUpperCase();
};

const signIn = async (page: Page) => {
  const email = process.env.E2E_CUSTOMER_EMAIL ?? "";

  await page.goto("/zh-TW/auth/sign-in");
  await page.getByRole("textbox", { name: auth.email.label }).fill(email);
  await page
    .getByRole("textbox", { name: auth.password.label, exact: true })
    .fill(process.env.E2E_CUSTOMER_PASSWORD ?? "");
  await page
    .getByRole("button", { name: auth.signIn.label, exact: true })
    .click();

  await expect(
    page.getByText(auth.signIn.success.replace("{email}", email)),
  ).toBeVisible();
};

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
      .formatToParts(Date.now() + 2 * 60 * 60 * 1000)
      .map(({ type, value }) => [type, value]),
  );

  return `${parts.year}${parts.month}${parts.day}${parts.hour}30`;
};

const checkoutWithCreditCard = async (page: Page) => {
  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/checkout`);

  const { checkout } = order;
  const telephone = page.getByRole("textbox", {
    name: checkout.customer.telephone.label,
  });
  await expect(telephone).toBeEditable();
  await page
    .getByRole("textbox", { name: checkout.customer.name.label })
    .fill("E2E");
  await telephone.fill("0912345678");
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

  await page.route(`${ECPAY_STAGE_URL}**`, (route) =>
    route.fulfill({ body: "", contentType: "text/html" }),
  );
  const [checkoutRequest, ecpayRequest] = await Promise.all([
    page.waitForRequest(
      (request) =>
        request.method() === "POST" && request.url() === `${API_URL}/api/ecpay`,
    ),
    page.waitForRequest((request) => request.url().startsWith(ECPAY_STAGE_URL)),
    page.getByRole("button", { name: checkout.placeOrder }).click(),
  ]);

  await page.waitForURL(`${ECPAY_STAGE_URL}**`);

  const fields = Object.fromEntries(
    new URLSearchParams(ecpayRequest.postData() ?? ""),
  );
  const { returnUrl } = checkoutRequest.postDataJSON() as {
    returnUrl: string;
  };

  return { ecpayUrl: ecpayRequest.url(), fields, returnUrl };
};

const paymentNotification = (
  checkoutFields: Record<string, string>,
  overrides: Record<string, string> = {},
) => {
  const fields: Record<string, string> = {
    CustomField1: checkoutFields.CustomField1,
    CustomField2: "",
    CustomField3: "",
    CustomField4: "",
    MerchantID: checkoutFields.MerchantID,
    MerchantTradeNo: checkoutFields.MerchantTradeNo,
    PaymentDate: checkoutFields.MerchantTradeDate,
    PaymentType: "Credit_CreditCard",
    PaymentTypeChargeFee: "3",
    RtnCode: "1",
    RtnMsg: "交易成功",
    SimulatePaid: "0",
    StoreID: "",
    TradeAmt: checkoutFields.TotalAmount,
    TradeDate: checkoutFields.MerchantTradeDate,
    TradeNo: `E2E${Date.now()}`,
    ...overrides,
  };

  return { ...fields, CheckMacValue: checkMacValue(fields) };
};

// https://developers.ecpay.com.tw/?p=2878
const notifyPayment = async (
  request: APIRequestContext,
  returnUrl: string,
  form: Record<string, string>,
) => {
  const response = await request.post(returnUrl, { form });
  expect(response.ok()).toBe(true);

  return response.text();
};

const returnFromEcpay = async (
  page: Page,
  orderResultUrl: string,
  form: Record<string, string>,
) => {
  await page.evaluate(
    ({ action, fields }) => {
      const element = document.createElement("form");
      element.method = "POST";
      element.action = action;

      for (const [name, value] of Object.entries(fields)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = value;
        element.appendChild(input);
      }

      document.body.appendChild(element);
      element.submit();
    },
    { action: orderResultUrl, fields: form },
  );
};

// better-auth 的登入限流在 CI 是全平台共用一個 bucket（3 次／10 秒），所以只有這條登入
test("signs in and pays a pickup order online as a member", async ({
  page,
}) => {
  await signIn(page);
  const { ecpayUrl, fields, returnUrl } = await checkoutWithCreditCard(page);

  expect(ecpayUrl).toBe(ECPAY_AIO_CHECKOUT_URL);
  expect(fields.TotalAmount).toBe(LATTE_WITH_OAT_MILK_TOTAL);
  expect(fields.MerchantTradeNo).toBeTruthy();
  expect(fields.ReturnURL).toBe(`${API_URL}/api/ecpay/return`);
  expect(fields.OrderResultURL).toBe(`${API_URL}/api/ecpay/result`);
  expect(fields.ClientBackURL).toBe(
    `${API_URL}/api/ecpay/back/${fields.MerchantTradeNo}`,
  );

  const notification = paymentNotification(fields);
  expect(
    await notifyPayment(page.request, fields.ReturnURL, notification),
  ).toBe("1|OK");

  await returnFromEcpay(page, fields.OrderResultURL, notification);
  await page.waitForURL(returnUrl);
  await expect(
    page.getByRole("heading", { name: order.complete.success.title }),
  ).toBeVisible();

  expect(
    await notifyPayment(page.request, fields.ReturnURL, notification),
  ).toBe("1|OK");

  const points = await page.request.get(`${API_URL}/api/users/me/points`);
  const { transactions } = (await points.json()) as {
    transactions: { confirmationNumber: string | null; type: string }[];
  };
  expect(
    transactions.filter(
      (transaction) =>
        transaction.confirmationNumber === fields.CustomField1 &&
        transaction.type === "earn",
    ),
  ).toHaveLength(1);
});

test("keeps the order unpaid when the signature is wrong", async ({ page }) => {
  const { fields, returnUrl } = await checkoutWithCreditCard(page);

  const notification = {
    ...paymentNotification(fields),
    CheckMacValue: "0".repeat(64),
  };
  expect(
    await notifyPayment(page.request, fields.ReturnURL, notification),
  ).toBe("0|FAIL");

  await page.goto(returnUrl);
  await expect(
    page.getByRole("heading", { name: order.complete.pending.title }),
  ).toBeVisible();
});

test("keeps the order unpaid when the paid amount differs", async ({
  page,
}) => {
  const { fields, returnUrl } = await checkoutWithCreditCard(page);

  expect(
    await notifyPayment(
      page.request,
      fields.ReturnURL,
      paymentNotification(fields, { TradeAmt: "1" }),
    ),
  ).toBe("0|FAIL");

  await page.goto(returnUrl);
  await expect(
    page.getByRole("heading", { name: order.complete.pending.title }),
  ).toBeVisible();
});

test("shows the payment failure when the payment fails", async ({ page }) => {
  const { fields, returnUrl } = await checkoutWithCreditCard(page);

  const notification = paymentNotification(fields, {
    RtnCode: "10100058",
    RtnMsg: "付款失敗",
  });
  expect(
    await notifyPayment(page.request, fields.ReturnURL, notification),
  ).toBe("1|OK");

  await returnFromEcpay(page, fields.OrderResultURL, notification);
  await page.waitForURL(returnUrl);
  await expect(
    page.getByRole("heading", { name: order.complete.error.title }),
  ).toBeVisible();
});
