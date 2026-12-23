import { createHash } from "node:crypto";

import {
  type APIRequestContext,
  type Page,
  expect,
  test,
} from "@playwright/test";

import order from "../messages/zh-TW/order.json";

import {
  API_URL,
  CUSTOMER_STATE,
  DRIVE_THRU_PATH,
  MENU_PATH,
  addLatteWithOatMilk,
  infoRow,
  scanOrderQr,
} from "./fixtures";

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

const fillCheckout = async (
  page: Page,
  method: "Credit" | "iPASS" | "Jkopay" | "TWQR" | "WeiXin",
  menuPath = MENU_PATH,
) => {
  await addLatteWithOatMilk(page, menuPath);
  await page.goto(`${menuPath}/checkout`);

  const { checkout } = order;
  const telephone = page.getByRole("textbox", {
    name: checkout.customer.telephone.label,
  });
  await expect(telephone).toBeEditable();
  await page
    .getByRole("textbox", { name: checkout.customer.name.label })
    .fill("E2E");
  await telephone.fill("0912345678");
  if (menuPath === MENU_PATH) {
    await page
      .getByRole("group", { name: checkout.pickupTime.label })
      .getByRole("spinbutton")
      .first()
      .click();
    await page.keyboard.type(pickupTimeDigits());
  }
  await page.getByRole("radio", { name: checkout.invoice.personal }).check();
  await page
    .getByRole("combobox", { name: checkout.invoice.carrierType.label })
    .click();
  await page.getByRole("option", { name: checkout.invoice.none }).click();
  await expect(page.getByRole("listbox", { includeHidden: true })).toBeHidden();
  if (menuPath === MENU_PATH)
    await expect(
      page.getByRole("radio", { name: checkout.payment.Cash }),
    ).toBeDisabled();
  await page.getByRole("radio", { name: checkout.payment[method] }).check();
};

const checkoutAtEcpay = async (
  page: Page,
  method: "iPASS" | "Jkopay" | "WeiXin" = "Jkopay",
  menuPath = MENU_PATH,
) => {
  await fillCheckout(page, method, menuPath);

  await page.route(`${ECPAY_STAGE_URL}**`, (route) =>
    route.fulfill({ body: "", contentType: "text/html" }),
  );
  const [checkoutRequest, ecpayRequest] = await Promise.all([
    page.waitForRequest(
      (request) =>
        request.method() === "POST" && request.url() === `${API_URL}/api/ecpay`,
    ),
    page.waitForRequest((request) => request.url().startsWith(ECPAY_STAGE_URL)),
    page.getByRole("button", { name: order.checkout.placeOrder }).click(),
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
    PaymentType: "DigitalPayment_Jkopay",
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

// https://developers.ecpay.com.tw/8989/
const mockEmbeddedPayment = async (page: Page) => {
  const attempts = { count: 0 };

  await page.route(
    /\/api\/organizations\/[^/]+\/orders(\/|\?|$)/,
    async (route) => {
      const response = await route.fetch();
      const body = await response.json().catch(() => null);

      await (body?.orderStatus
        ? route.fulfill({
            json: { ...body, paymentIntegration: "embedded" },
            response,
          })
        : route.fulfill({ response }));
    },
  );
  await page.route("https://ecpg-stage.ecpay.com.tw/**", (route) =>
    route.fulfill({
      body: `window.ECPay = {
        Language: { enUS: "en-US", zhTW: "zh-TW" },
        initialize: (serverType, isLoading, callback) => callback(null),
        createPayment: (token, language, callback) => {
          document.getElementById("ECPayPayment").textContent = [token, language].join(" ");
          callback(null);
        },
        getPayToken: (callback) => callback({ PayToken: "pay-token" }, null),
      };`,
      contentType: "text/javascript",
    }),
  );
  await page.route(`${API_URL}/api/ecpay/embedded/token`, (route) => {
    attempts.count += 1;

    return route.fulfill({
      json: {
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        merchantTradeNo: `PAY${attempts.count}`,
        serverType: "Stage",
        token: `token-${attempts.count}`,
      },
      status: 201,
    });
  });
  await page.route(`${ECPAY_STAGE_URL}**`, (route) =>
    route.fulfill({ body: "", contentType: "text/html" }),
  );

  return attempts;
};

test.describe("with the embedded ECPay form", () => {
  // https://playwright.dev/docs/network#missing-network-events-and-service-workers
  test.use({ serviceWorkers: "block" });

  test("pays in the embedded ECPay form and opens the 3D verification page", async ({
    page,
  }) => {
    const attempts = await mockEmbeddedPayment(page);
    await page.route(`${API_URL}/api/ecpay/embedded/payment`, (route) =>
      route.fulfill({
        json: {
          threeDUrl: `${ECPAY_STAGE_URL}3d`,
          twqr: null,
          unionPayUrl: null,
        },
        status: 201,
      }),
    );

    await fillCheckout(page, "Credit");
    await page.getByRole("button", { name: order.checkout.placeOrder }).click();

    await expect(page.getByText("token-1 zh-TW")).toBeVisible();
    await expect(page).not.toHaveURL(/[?&]pay=/);

    // 伺服器端的訂單沒有模擬：後端給 aio 時，要等瀏覽器重抓訂單後才會是 embedded
    await page.route(`${API_URL}/api/ecpay`, (route) =>
      route.fulfill({ json: { message: "not embedded yet" }, status: 503 }),
    );
    await page.reload();
    const retry = page.getByRole("button", {
      name: order.complete.pending.retry,
    });
    await expect(async () => {
      if (await retry.isVisible()) await retry.click();
      await expect(page.getByText("token-2 zh-TW")).toBeVisible({
        timeout: 2_000,
      });
    }).toPass({ timeout: 20_000 });
    expect(attempts.count).toBe(2);

    const [paymentRequest] = await Promise.all([
      page.waitForRequest(`${API_URL}/api/ecpay/embedded/payment`),
      page
        .getByRole("button", { name: order.complete.embeddedPayment.pay })
        .click(),
    ]);
    expect(paymentRequest.postDataJSON()).toMatchObject({
      merchantTradeNo: "PAY2",
      payToken: "pay-token",
    });
    await page.waitForURL(`${ECPAY_STAGE_URL}3d`);
  });

  test("shows the TWQR code before opening the payment app", async ({
    page,
  }) => {
    await mockEmbeddedPayment(page);
    await page.route(`${API_URL}/api/ecpay/embedded/payment`, (route) =>
      route.fulfill({
        json: {
          threeDUrl: null,
          twqr: { qrCode: "twqr-code", redirectUrl: `${ECPAY_STAGE_URL}twqr` },
          unionPayUrl: null,
        },
        status: 201,
      }),
    );

    await fillCheckout(page, "TWQR");
    await page.getByRole("button", { name: order.checkout.placeOrder }).click();
    await page
      .getByRole("button", { name: order.complete.embeddedPayment.pay })
      .click();

    await expect(
      page.getByRole("img", { name: order.checkout.payment.TWQR }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: order.complete.embeddedPayment.openApp })
      .click();
    await page.waitForURL(`${ECPAY_STAGE_URL}twqr`);
  });
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("pays a pickup order online", async ({ page }) => {
    const { ecpayUrl, fields, returnUrl } = await checkoutAtEcpay(page);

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
});

test("opens the unpaid order when the browser restores the checkout on going back", async ({
  page,
}) => {
  await fillCheckout(page, "Jkopay");
  await page.route(`${ECPAY_STAGE_URL}**`, (route) =>
    route.fulfill({ status: 204 }),
  );
  await Promise.all([
    page.waitForResponse((response) =>
      response.url().startsWith(ECPAY_STAGE_URL),
    ),
    page.getByRole("button", { name: order.checkout.placeOrder }).click(),
  ]);

  // https://developer.mozilla.org/en-US/docs/Web/API/PageTransitionEvent/persisted
  await page.evaluate(() =>
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    ),
  );

  await page.waitForURL(/\/complete\?.*orderId=/);
  await expect(
    page.getByRole("heading", { name: order.complete.pending.title }),
  ).toBeVisible();
});

for (const { choosePayment, method } of [
  { choosePayment: "DigitalPayment", method: "iPASS" },
  { choosePayment: "WeiXin", method: "WeiXin" },
] as const)
  test(`pays with ${method}`, async ({ page }) => {
    const { fields, returnUrl } = await checkoutAtEcpay(page, method);

    expect(fields.ChoosePayment).toBe(choosePayment);
    expect(fields.TotalAmount).toBe(LATTE_WITH_OAT_MILK_TOTAL);
    const notification = paymentNotification(fields);
    expect(
      await notifyPayment(page.request, fields.ReturnURL, notification),
    ).toBe("1|OK");
    await returnFromEcpay(page, fields.OrderResultURL, notification);
    await page.waitForURL(returnUrl);

    await expect(
      page.getByRole("heading", { name: order.complete.success.title }),
    ).toBeVisible();
  });

test("orders from the drive-thru QR code and pays online", async ({ page }) => {
  await scanOrderQr(page, "driveThru");
  await page.waitForURL(DRIVE_THRU_PATH);

  const { fields, returnUrl } = await checkoutAtEcpay(
    page,
    "Jkopay",
    DRIVE_THRU_PATH,
  );
  expect(fields.TotalAmount).toBe(LATTE_WITH_OAT_MILK_TOTAL);
  const notification = paymentNotification(fields);
  expect(
    await notifyPayment(page.request, fields.ReturnURL, notification),
  ).toBe("1|OK");
  await returnFromEcpay(page, fields.OrderResultURL, notification);
  await page.waitForURL(returnUrl);

  await expect(
    page.getByRole("heading", { name: order.complete.success.title }),
  ).toBeVisible();
  await expect(infoRow(page, order.complete.transaction.mode)).toContainText(
    order.mode.driveThru.label,
  );
});

test("keeps the order unpaid when the signature is wrong", async ({ page }) => {
  const { fields, returnUrl } = await checkoutAtEcpay(page);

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

test("keeps the order unpaid and takes the payment for refund when the paid amount differs", async ({
  page,
}) => {
  const { fields, returnUrl } = await checkoutAtEcpay(page);

  expect(
    await notifyPayment(
      page.request,
      fields.ReturnURL,
      paymentNotification(fields, { TradeAmt: "1" }),
    ),
  ).toBe("1|OK");

  await page.goto(returnUrl);
  await expect(
    page.getByRole("heading", { name: order.complete.pending.title }),
  ).toBeVisible();
  await expect(
    page.getByText(order.complete.returnedPayment.reason.amountMismatch),
  ).toBeVisible();
});

test("shows the payment failure when the payment fails", async ({ page }) => {
  const { fields, returnUrl } = await checkoutAtEcpay(page);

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
