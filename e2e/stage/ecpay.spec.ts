// https://developers.ecpay.com.tw/?p=2856
// https://developers.ecpay.com.tw/8989/

import {
  type BrowserContext,
  type Locator,
  type Page,
  expect,
  test,
} from "@playwright/test";

import dialog from "../../messages/zh-TW/dialog.json";
import order from "../../messages/zh-TW/order.json";

const STORE_SLUG = process.env.E2E_STAGE_STORE;
const ECPAY_STAGE_HOST = /-stage\.ecpay\.com\.tw$/;
const TEST_CARD = {
  cvv: "222",
  // 綠界只收英文字母，有數字會被擋下
  holder: "TEST CARD",
  number: "4311952222222222",
  otp: "1234",
};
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

// https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation
// 不用 extraHTTPHeaders：它會把密鑰一起送到綠界與 API
const passDeploymentProtection = async (
  context: BrowserContext,
  baseURL: string,
) => {
  const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  if (!secret) throw new Error("VERCEL_AUTOMATION_BYPASS_SECRET is required");

  const { headers } = await fetch(baseURL, {
    headers: {
      "x-vercel-protection-bypass": secret,
      "x-vercel-set-bypass-cookie": "true",
    },
    redirect: "manual",
  });
  const { hostname } = new URL(headers.get("location") ?? "", baseURL);
  if (hostname !== new URL(baseURL).hostname)
    throw new Error(`Deployment protection redirected to ${hostname}`);

  await context.addCookies(
    headers.getSetCookie().map((cookie) => {
      const [pair] = cookie.split(";");
      const separator = pair.indexOf("=");

      return {
        name: pair.slice(0, separator),
        url: baseURL,
        value: pair.slice(separator + 1),
      };
    }),
  );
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
  await expect(page.getByRole("listbox", { includeHidden: true })).toBeHidden();
  await page.getByRole("radio", { name: checkout.payment.Credit }).check();
};

// 綠界 SDK 把付款欄位直接寫進 #ECPayPayment。遮罩和檢查掛在按鍵事件上，要逐字輸入；
// 表單剛出現時輸入的字偶爾會掉，所以填完要核對，不對就重填
const typeInto = (field: Locator, text: string) =>
  expect(async () => {
    await field.clear();
    await field.pressSequentially(text, { delay: 100 });
    const value = await field.inputValue();
    if (value.replace(/[\s/]/g, "") !== text.replace(/\s/g, ""))
      console.log("[debug] retype", await field.getAttribute("id"), value);
    expect(value.replace(/[\s/]/g, "")).toBe(text.replace(/\s/g, ""));
  }).toPass({ timeout: 30_000 });

const fillTestCard = async (page: Page) => {
  const expiry = taipeiParts(Date.now() + 62 * 24 * 60 * 60 * 1000);
  const form = page.locator("#ECPayPayment");

  await typeInto(form.locator("#CardNo"), TEST_CARD.number);
  await typeInto(
    form.locator("#CardValid"),
    `${expiry.month}${expiry.year.slice(-2)}`,
  );
  await typeInto(form.locator("#CardCV_V2"), TEST_CARD.cvv);
  await typeInto(form.locator("#CardholderName"), TEST_CARD.holder);
  for (const id of ["CardNo", "CardValid", "CardCV_V2", "CardholderName"])
    console.log(
      "[debug] value",
      id,
      JSON.stringify(await form.locator(`#${id}`).inputValue()),
    );
  console.log("[debug] form", JSON.stringify(await form.innerText()));
};

const passThreeDVerification = async (page: Page) => {
  page.on("dialog", (dialog) => {
    console.log("[debug] dialog", dialog.type(), dialog.message());
    void dialog.accept();
  });
  await page.locator("#GetOTPPwd").click();
  const otp = page
    .locator(
      "input:is([type=text], [type=tel], [type=password], [type=number])",
    )
    .filter({ visible: true })
    .first();
  await otp.fill(TEST_CARD.otp);
  console.log(
    "[debug] otp",
    JSON.stringify(
      await page.evaluate(() =>
        [...document.querySelectorAll("input, a, button")]
          .filter((element) => element.getClientRects().length > 0)
          .map((element) =>
            [
              element.tagName,
              element.id,
              element.getAttribute("name"),
              element.getAttribute("type"),
              element.className,
              element.textContent?.trim(),
            ].join("|"),
          ),
      ),
    ),
  );
  // 按鈕是沒有 role 的 <a>，只能用文字找
  await page
    .getByText(/^\s*送出/)
    .filter({ visible: true })
    .first()
    .click();
};

test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    // 暫時：把畫面上的欄位印進 log，開 PR 前移除
    const { hostname, pathname } = new URL(page.url());
    console.log("[debug] page", hostname, pathname);
    for (const frame of page.frames())
      console.log(
        "[debug] fields",
        new URL(frame.url() || "about:blank").hostname,
        JSON.stringify(
          await frame
            .evaluate(() => ({
              fields: [
                ...document.querySelectorAll(
                  "input:not([type=hidden]), select, button, a",
                ),
              ]
                .filter((element) => element.getClientRects().length > 0)
                .slice(0, location.hostname.includes("ecpay") ? 60 : 0)
                .map((element) =>
                  [
                    element.tagName,
                    element.id,
                    element.getAttribute("name"),
                    element.getAttribute("type"),
                    element.getAttribute("placeholder"),
                    element.className,
                    element.parentElement?.className,
                    element.tagName === "INPUT"
                      ? ""
                      : element.textContent?.trim().slice(0, 30),
                  ].join("|"),
                ),
              text: document.body.innerText.slice(0, 1500),
            }))
            .catch((error: unknown) => String(error)),
        ),
      );
    await testInfo.attach("page.html", {
      body: await page.content(),
      contentType: "text/html",
    });
  }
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
      await expect(page.getByText(INVOICE_NUMBER)).toBeVisible({
        timeout: 5_000,
      });
    }).toPass({ intervals: [10_000], timeout: 3 * 60_000 });
  });
});
