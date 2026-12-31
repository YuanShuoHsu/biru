import { expect, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import common from "../messages/zh-TW/common.json";
import order from "../messages/zh-TW/order.json";
import prepaid from "../messages/zh-TW/prepaid.json";

import {
  API_URL,
  COUNTER_PATH,
  CUSTOMER_STATE,
  LATTE_WITH_OAT_MILK_TOTAL,
  MENU_PATH,
  STORE,
  fillCashCheckout,
  infoRow,
  pickCarrier,
  placeOrder,
  startCounterCheckout,
} from "./fixtures";

const { checkout, complete } = order;
const PLANS_PATH = `/zh-TW/prepaid/${STORE.slug}`;
// biru-api scripts/seed-e2e.ts 建立的方案與會員已經買好的券
const PLAN_NAME = "Latte prepaid 5 + 1";
const buyPlan = (count: number) =>
  `${prepaid.plan.buy.replace("{count}", String(count))} ${PLAN_NAME}`;
const BUY_PLAN = buyPlan(6);
const PREPAID_ORDER = "E2EPREPAID";
const LATTE_PRICE = 120;

test("opens the store picker from the navigation menu", async ({ page }) => {
  await page.goto("/zh-TW");
  await page.getByRole("button", { name: appBar.openNavigation }).click();
  await page
    .getByRole("link", { name: prepaid.label, exact: true })
    .visible()
    .click();
  await page.waitForURL(({ pathname }) => pathname === "/zh-TW/prepaid");
});

test("asks for a sign-in before buying a plan", async ({ page }) => {
  await page.goto(MENU_PATH);
  await page.getByRole("link", { name: prepaid.viewPlans }).click();
  await page.waitForURL(({ pathname }) => pathname === PLANS_PATH);

  await page.getByRole("link", { name: BUY_PLAN }).click();

  await page.waitForURL(
    ({ pathname, searchParams }) =>
      pathname === "/zh-TW/auth/sign-in" &&
      !!searchParams.get("redirectTo")?.startsWith(`/prepaid/${STORE.slug}/`),
  );
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("orders a plan and goes on to payment", async ({ page }) => {
    await page.goto(PLANS_PATH);
    await page.getByRole("link", { name: BUY_PLAN }).click();
    await expect(
      page
        .getByText(
          prepaid.purchase.notice.refund.replace("{unitPrice}", "$120"),
        )
        .visible(),
    ).toBeVisible();
    await pickCarrier(page, checkout.invoice.none);

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().startsWith(`${API_URL}/api/organizations/`) &&
          response.url().endsWith("/orders"),
      ),
      page.getByRole("button", { name: prepaid.purchase.submit }).click(),
    ]);

    expect(response.ok()).toBe(true);
    await page.waitForURL(
      ({ pathname }) => pathname === `${MENU_PATH}/complete`,
    );
  });

  test("buys several sets at once and changes the number at checkout", async ({
    page,
  }) => {
    await page.goto(PLANS_PATH);
    await expect(
      page
        .getByText(prepaid.plan.averagePrice.replace("{amount}", "$100"), {
          exact: true,
        })
        .visible(),
    ).toBeVisible();
    const increase = page.getByRole("button", { name: common.increase });
    await expect(async () => {
      await increase.click({ timeout: 1_000 });
      await expect(page.getByRole("link", { name: buyPlan(12) })).toBeVisible({
        timeout: 1_000,
      });
    }).toPass();
    await page.getByRole("link", { name: buyPlan(12) }).click();
    await page.waitForURL(
      ({ searchParams }) => searchParams.get("sets") === "2",
    );

    const sets = page.getByRole("textbox", { name: prepaid.plan.setQuantity });
    await expect(sets).toHaveValue("2");
    await increase.click();
    await expect(sets).toHaveValue("3");
    await expect(
      page.getByRole("button", { name: common.total }),
    ).toContainText("$1,800");
    await pickCarrier(page, checkout.invoice.none);
    const [request] = await Promise.all([
      page.waitForRequest(
        (request) =>
          request.method() === "POST" && request.url().endsWith("/orders"),
      ),
      page.getByRole("button", { name: prepaid.purchase.submit }).click(),
    ]);

    expect(request.postDataJSON()).toMatchObject({
      giftQuantity: 1,
      paidQuantity: 5,
      setQuantity: 3,
    });
    await page.waitForURL(
      ({ pathname }) => pathname === `${MENU_PATH}/complete`,
    );
    await expect(page.getByText("$1,800").visible().first()).toBeVisible();
  });

  test("asks to check the plan again when it changed after the page opened", async ({
    page,
  }) => {
    await page.goto(PLANS_PATH);
    await page.getByRole("link", { name: BUY_PLAN }).click();
    await pickCarrier(page, checkout.invoice.none);
    const purchasesUrl = `${API_URL}/api/organizations/${STORE.slug}/prepaid-plans/*/orders`;
    await page.route(purchasesUrl, (route) =>
      route.request().method() === "POST"
        ? route.continue({
            postData: { ...route.request().postDataJSON(), giftQuantity: 99 },
          })
        : route.fallback(),
    );
    const submit = page.getByRole("button", { name: prepaid.purchase.submit });

    const [rejected] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().endsWith("/orders"),
      ),
      submit.click(),
    ]);
    const { code, message } = await rejected.json();
    expect(code).toBe("planChanged");
    await expect(page.getByText(message)).toBeVisible();

    await page.unroute(purchasesUrl);
    await submit.click();
    await page.waitForURL(
      ({ pathname }) => pathname === `${MENU_PATH}/complete`,
    );
  });

  test("marks the menu items that vouchers can be used on", async ({
    page,
  }) => {
    await page.goto(MENU_PATH);
    const owned = new RegExp(
      prepaid.tickets.owned.replace("{count}", "[1-9]\\d*"),
    );

    await expect(
      page
        .getByRole("button", { name: /Latte/ })
        .filter({ hasText: owned })
        .visible()
        .first(),
    ).toBeVisible();
    await expect(
      page
        .getByRole("button", { name: /Americano/ })
        .filter({ hasText: owned }),
    ).toHaveCount(0);
  });

  test("uses a voucher at checkout and pays only for the extra", async ({
    page,
  }) => {
    await startCounterCheckout(page);
    await fillCashCheckout(page);
    const vouchers = page
      .locator(".MuiFormControl-root")
      .filter({ hasText: /^Latte.*Oat milk/ });
    const extra = `$${LATTE_WITH_OAT_MILK_TOTAL - LATTE_PRICE}`;
    await expect(async () => {
      await vouchers
        .getByRole("button", { name: common.increase })
        .click({ timeout: 1_000 });
      await expect(vouchers.getByRole("textbox")).toHaveValue("1", {
        timeout: 1_000,
      });
    }).toPass();
    await expect(page.getByText(extra).visible().first()).toBeVisible();

    await placeOrder(page, COUNTER_PATH);

    await expect(infoRow(page, complete.cashDue.amount).last()).toContainText(
      extra,
    );
    await expect(
      page
        .getByText(order.prepaidUsed.replace("{count}", "1"), { exact: true })
        .visible(),
    ).toBeVisible();
  });

  test("offers a retry when the vouchers fail to load at checkout", async ({
    page,
  }) => {
    const purchasesUrl = `${API_URL}/api/users/me/prepaid-purchases`;
    await page.route(purchasesUrl, (route) => route.abort());
    await startCounterCheckout(page);

    const vouchers = page.getByText(checkout.prepaidTickets.label);
    const retry = page.getByRole("button", { name: common.error.retry });
    await expect(vouchers).toBeVisible();

    await page.unroute(purchasesUrl);
    await retry.click();
    await expect(retry).toBeHidden();
    await expect(vouchers).toBeVisible();
  });

  test("lists the vouchers bought earlier", async ({ page }) => {
    await page.goto("/zh-TW/auth/prepaid-tickets");

    await page
      .getByRole("button", { name: new RegExp(PLAN_NAME.replace("+", "\\+")) })
      .click();
    await expect(
      page
        .getByText(
          prepaid.tickets.purchasedFrom.replace(
            "{organizationName}",
            STORE.name,
          ),
        )
        .visible(),
    ).toBeVisible();
    await expect(
      page
        .getByText(
          prepaid.tickets.orderNumber.replace("{orderNumber}", PREPAID_ORDER),
        )
        .visible(),
    ).toBeVisible();

    const ticketNo = page
      .getByText(prepaid.tickets.ticketNo.replace("{ticketNo}", "E2E00050"))
      .visible();
    await expect(ticketNo).toBeHidden();
    await page
      .getByRole("button", {
        name: new RegExp(`^${prepaid.tickets.set.replace("{number}", "2")}`),
      })
      .click();
    await expect(ticketNo).toBeVisible();
  });
});
