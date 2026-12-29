// https://developers.ecpay.com.tw/32150/

import { type APIResponse, type Page, expect, test } from "@playwright/test";

import auth from "../../messages/zh-TW/auth.json";
import common from "../../messages/zh-TW/common.json";
import dialog from "../../messages/zh-TW/dialog.json";
import order from "../../messages/zh-TW/order.json";
import prepaid from "../../messages/zh-TW/prepaid.json";

import { clickUntilVisible, fillCustomer, pickCarrier } from "../fixtures";
import { secretOf, totpOf } from "../accounts";

import { fillTestCard, passDeploymentProtection, taipeiParts } from "./helpers";

const API_URL = process.env.E2E_STAGE_API_URL;
const STORE_SLUG = process.env.E2E_STAGE_STORE;
const ACCOUNT = {
  email: "e2e-stage-prepaid@e2e.test",
  password: process.env.E2E_STAGE_PASSWORD ?? "",
};
// 由人先在 stage 資料庫建立：付費 3 張、贈送 1 張
const PLAN_NAME = "【測試】薯餅 3 送 1";
const ITEM_NAME = "薯餅";
const PAID = 3;
const USABLE = 4;

test.setTimeout(12 * 60_000);

const ok = async (response: APIResponse) => {
  expect(
    response.ok(),
    `${response.url()} ${response.status()} ${response.ok() ? "" : await response.text()}`,
  ).toBe(true);

  return response;
};

const api = async <T>(
  page: Page,
  origin: string,
  method: "GET" | "PATCH" | "POST",
  path: string,
  data?: object,
) => {
  const response = await ok(
    await page.request.fetch(`${API_URL}/api/${path}`, {
      data,
      headers: { origin },
      method,
    }),
  );

  return (await response.json()) as T;
};

interface Ticket {
  status: string;
  ticketNo: string | null;
  type: string;
}

interface Purchase {
  escrowExpiresOn: string | null;
  issuedAt: string | null;
  orderId: string;
  tickets: Ticket[];
}

const statusesOf = ({ tickets }: Purchase) =>
  tickets.map(({ status, type }) => `${type}:${status}`).sort();

const noonTomorrow = () => {
  const parts = taipeiParts(Date.now() + 24 * 60 * 60 * 1000);

  return `${parts.year}${parts.month}${parts.day}1230`;
};

test("buys, receives, uses and refunds prepaid vouchers", async ({
  baseURL,
  context,
  page,
}) => {
  if (!STORE_SLUG || !API_URL || !baseURL || !ACCOUNT.password)
    throw new Error("Missing stage settings");
  const store = `organizations/${STORE_SLUG}`;
  const menuPath = `/zh-TW/order/pickup/${STORE_SLUG}`;
  const findPurchase = async (orderId: string) => {
    const purchases = await api<Purchase[]>(
      page,
      baseURL,
      "GET",
      "users/me/prepaid-purchases",
    );
    const found = purchases.find((purchase) => purchase.orderId === orderId);
    if (!found) throw new Error(`Purchase ${orderId} is not listed`);

    return found;
  };
  let purchaseId = "";

  await test.step("signs in as the member", async () => {
    await passDeploymentProtection(context, baseURL);
    await page.goto("/zh-TW/auth/sign-in");
    await expect(async () => {
      await page
        .getByRole("textbox", { name: auth.email.label, exact: true })
        .fill(ACCOUNT.email);
      await page
        .getByRole("textbox", { name: auth.password.label, exact: true })
        .fill(ACCOUNT.password);
      await page
        .getByRole("button", { name: auth.signIn.label, exact: true })
        .click();
      await page.waitForURL(
        ({ pathname }) => !pathname.endsWith("/auth/sign-in"),
        { timeout: 15_000 },
      );
    }).toPass({ timeout: 60_000 });
  });

  await test.step("buys the plan with ECPay's test card", async () => {
    await page.goto(`/zh-TW/prepaid/${STORE_SLUG}`);
    await page
      .getByRole("link", { name: `${prepaid.plan.buy} ${PLAN_NAME}` })
      .click();
    await fillCustomer(page);
    await pickCarrier(page, order.checkout.invoice.none);
    const [created, tokenResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          /\/prepaid-plans\/[^/]+\/orders$/.test(response.url()),
      ),
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().endsWith("/api/ecpay/embedded/token"),
        { timeout: 60_000 },
      ),
      page.getByRole("button", { name: prepaid.purchase.submit }).click(),
    ]);
    purchaseId = ((await created.json()) as { id: string }).id;
    expect(await tokenResponse.json()).toMatchObject({ serverType: "Stage" });

    const pay = page.getByRole("button", {
      name: order.complete.embeddedPayment.pay,
    });
    await expect(pay).toBeVisible({ timeout: 60_000 });
    await fillTestCard(page);
    await pay.click();

    await expect(
      page.getByRole("heading", { name: prepaid.complete.title }),
    ).toBeVisible({ timeout: 3 * 60_000 });
  });

  await test.step("receives the vouchers in the account", async () => {
    await expect(async () => {
      expect((await findPurchase(purchaseId)).issuedAt).not.toBeNull();
    }).toPass({ intervals: [10_000], timeout: 6 * 60_000 });
    const purchase = await findPurchase(purchaseId);
    expect(purchase.tickets).toHaveLength(USABLE);
    expect(purchase.escrowExpiresOn).not.toBeNull();

    await page.goto("/zh-TW/auth/prepaid-tickets");
    await expect(
      page
        .getByText(prepaid.tickets.usable.replace("{count}", String(USABLE)))
        .visible()
        .first(),
    ).toBeVisible();
    await page.getByRole("button", { name: PLAN_NAME }).first().click();
    await page.screenshot({ fullPage: true, path: "test-results/tickets.png" });
  });

  const redeemed = await test.step("uses one voucher at checkout", async () => {
    await page.goto(menuPath);
    const itemDialog = page.getByRole("dialog", { name: ITEM_NAME });
    await clickUntilVisible(
      page
        .getByRole("button")
        .filter({
          has: page.getByRole("heading", { name: ITEM_NAME, exact: true }),
        })
        .first(),
      itemDialog,
    );
    await itemDialog.getByRole("button", { name: dialog.addToCart }).click();
    await expect(itemDialog).toBeHidden();

    await page.goto(`${menuPath}/checkout`);
    await fillCustomer(page);
    await page
      .getByRole("group", { name: order.checkout.pickupTime.label })
      .getByRole("spinbutton")
      .first()
      .click();
    await page.keyboard.type(noonTomorrow());
    await pickCarrier(page, order.checkout.invoice.none);
    const vouchers = page
      .locator(".MuiFormControl-root")
      .filter({ hasText: new RegExp(`^${ITEM_NAME}`) });
    await expect(async () => {
      await vouchers
        .getByRole("button", { name: common.increase })
        .click({ timeout: 1_000 });
      await expect(vouchers.getByRole("textbox")).toHaveValue("1", {
        timeout: 1_000,
      });
    }).toPass();
    const credit = page.getByRole("radio", {
      name: order.checkout.payment.Credit,
    });
    if (await credit.isVisible()) await credit.check();
    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url() === `${API_URL}/api/${store}/orders`,
      ),
      page.getByRole("button", { name: order.checkout.placeOrder }).click(),
    ]);
    const created = (await response.json()) as {
      id: string;
      orderStatus: string;
      total: string;
    };
    expect(response.ok(), JSON.stringify(created)).toBe(true);
    expect(created.orderStatus).toBe("OrderProcessing");
    await page.waitForURL(
      ({ pathname }) => pathname === `${menuPath}/complete`,
    );
    await expect(
      page
        .getByText(order.prepaidUsed.replace("{count}", "1"))
        .visible()
        .first(),
    ).toBeVisible();
    await page.screenshot({ fullPage: true, path: "test-results/redeem.png" });

    return created;
  });

  await test.step("serves the order and refunds the rest as staff", async () => {
    const { password } = ACCOUNT;
    const { totpURI } = await api<{ totpURI: string }>(
      page,
      baseURL,
      "POST",
      "auth/two-factor/enable",
      { password },
    );
    const secret = secretOf(totpURI);
    const verifyTotp = () =>
      api(page, baseURL, "POST", "auth/two-factor/verify-totp", {
        code: totpOf(secret),
      });
    await verifyTotp();

    try {
      // 啟用時沿用密碼登入的 session，重新登入才算通過兩步驟驗證
      await api(page, baseURL, "POST", "auth/sign-out", {});
      await api(page, baseURL, "POST", "auth/sign-in/email", ACCOUNT);
      await verifyTotp();

      for (const status of ["OrderPickupAvailable", "OrderDelivered"])
        await api(
          page,
          baseURL,
          "PATCH",
          `${store}/orders/transitions/${status}`,
          {
            orderIds: [redeemed.id],
          },
        );
      await expect(async () => {
        expect(statusesOf(await findPurchase(purchaseId))).toEqual([
          "gift:unused",
          "paid:redeemed",
          "paid:unused",
          "paid:unused",
        ]);
      }).toPass({ intervals: [5_000], timeout: 2 * 60_000 });

      const refunds = await api<{ amount: string; status: string }[]>(
        page,
        baseURL,
        "POST",
        `${store}/orders/${purchaseId}/prepaid-refunds`,
        { reason: "E2E", reasonCode: "other" },
      );
      expect(refunds).toMatchObject([
        { amount: String(45 * (PAID - 1)) + ".00" },
      ]);
      await expect(async () => {
        expect(statusesOf(await findPurchase(purchaseId))).toEqual([
          "gift:invalid",
          "paid:redeemed",
          "paid:refunded",
          "paid:refunded",
        ]);
      }).toPass({ intervals: [5_000], timeout: 2 * 60_000 });
    } finally {
      await api(page, baseURL, "POST", "auth/two-factor/disable", { password });
    }
  });
});
