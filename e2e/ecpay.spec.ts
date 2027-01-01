import { createHash } from "node:crypto";

import {
  type APIRequestContext,
  type Page,
  expect,
  test,
} from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import order from "../messages/zh-TW/order.json";

import { ECPAY_STAGE_URL, mockEmbeddedPayment } from "./embeddedPayment";
import {
  API_URL,
  CUSTOMER_STATE,
  DRIVE_THRU_PATH,
  MENU_PATH,
  addLatteWithOatMilk,
  infoRow,
  pickCarrier,
  pickTomorrow,
  scanOrderQr,
} from "./fixtures";

const [paymentDueTitle] = order.complete.pending.title.split("{amount}");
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

const fillCheckout = async (
  page: Page,
  method: "ApplePay" | "Credit" | "iPASS" | "Jkopay" | "TWQR" | "WeiXin",
  menuPath = MENU_PATH,
) => {
  await addLatteWithOatMilk(page, menuPath);
  await page.goto(`${menuPath}/checkout`);

  const { checkout } = order;
  const telephone = page.getByRole("textbox", {
    name: checkout.customer.telephone.label,
  });
  // React 接手前填的內容會被清掉，等購物車載入、按鈕可按才填
  await expect(
    page.getByRole("button", { name: checkout.placeOrder }),
  ).toBeEnabled();
  await page
    .getByRole("textbox", { name: checkout.customer.name.label })
    .fill("E2E");
  await telephone.fill("0912345678");
  if (menuPath === MENU_PATH) await pickTomorrow(page);
  await pickCarrier(page, checkout.invoice.none);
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

// https://playwright.dev/docs/api/class-page#page-unroute-all
test.afterEach(({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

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

test.describe("with Apple Pay in the embedded ECPay form", () => {
  test.use({ serviceWorkers: "block" });

  const { complete } = order;

  const openApplePay = async (page: Page, applePayResult?: unknown[]) => {
    await page.addInitScript((result) => {
      Object.assign(
        window,
        result
          ? { ApplePaySession: class {}, applePayResult: result }
          : { ApplePaySession: undefined },
      );
    }, applePayResult);
    const attempts = await mockEmbeddedPayment(page);
    await fillCheckout(page, "ApplePay");
    await page.getByRole("button", { name: order.checkout.placeOrder }).click();

    const pay = page.getByRole("button", {
      name: complete.embeddedPayment.pay,
    });
    await pay.click();

    return { attempts, pay };
  };

  test("waits for the result once Apple Pay is authorized", async ({
    page,
  }) => {
    const { pay } = await openApplePay(page, [
      { RtnCode: 1, RtnMsg: "" },
      null,
    ]);

    await expect(
      page.getByText(complete.embeddedPayment.submitted),
    ).toBeVisible();
    await expect(pay).toBeHidden();
  });

  test("lets the customer pay again after closing the Apple Pay sheet", async ({
    page,
  }) => {
    const { attempts, pay } = await openApplePay(page, [null, "Cancel"]);

    await expect(pay).toBeEnabled();
    expect(attempts.count).toBe(1);
  });

  test("starts a new attempt after Apple Pay is declined", async ({ page }) => {
    const { attempts } = await openApplePay(page, [
      { RtnCode: 10100058, RtnMsg: "付款失敗" },
      null,
    ]);

    await expect(page.getByText("付款失敗")).toBeVisible();
    await page.getByRole("button", { name: complete.pending.retry }).click();
    await expect(page.getByText("token-2 zh-TW")).toBeVisible();
    expect(attempts.count).toBe(2);
  });

  test("explains when the browser does not support Apple Pay", async ({
    page,
  }) => {
    const { pay } = await openApplePay(page);

    await expect(
      page.getByText(complete.embeddedPayment.applePayUnsupported),
    ).toBeVisible();
    await expect(pay).toBeEnabled();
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

test("keeps the cart when the payment fails", async ({ page }) => {
  const { fields } = await checkoutAtEcpay(page);
  const notification = paymentNotification(fields, {
    RtnCode: "10100058",
    RtnMsg: "付款失敗",
  });
  await notifyPayment(page.request, fields.ReturnURL, notification);
  await returnFromEcpay(page, fields.OrderResultURL, notification);
  await page.waitForURL(/\/complete\?.*orderId=/);

  await page.goto(`${MENU_PATH}/cart`);
  await expect(page.getByText("Latte").visible().first()).toBeVisible();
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
    page.getByRole("heading", { name: paymentDueTitle }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: appBar.bottomNavigation }),
  ).toBeHidden();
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
    await expect(
      page.getByRole("navigation", { name: appBar.bottomNavigation }),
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
    page.getByRole("heading", { name: paymentDueTitle }),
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
    page.getByRole("heading", { name: paymentDueTitle }),
  ).toBeVisible();
  await expect(
    page
      .getByText(order.complete.returnedPayment.reason.amountMismatch)
      .visible(),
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
