import { expect, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import auth from "../messages/zh-TW/auth.json";
import common from "../messages/zh-TW/common.json";
import order from "../messages/zh-TW/order.json";
import prepaid from "../messages/zh-TW/prepaid.json";
import validation from "../messages/zh-TW/validation.json";

import {
  API_URL,
  COUNTER_PATH,
  CUSTOMER_STATE,
  LATTE_WITH_OAT_MILK_TOTAL,
  MENU_PATH,
  STORE,
  clickUntilVisible,
  fillCashCheckout,
  infoRow,
  pickCarrier,
  placeOrder,
  startCounterCheckout,
} from "./fixtures";
import { localized, newAdmin } from "./menuItems";
import { addMenuItem } from "./stores";

const { checkout, complete } = order;
const PLANS_PATH = "/zh-TW/prepaid";
const COMPLETE_PATH = `${PLANS_PATH}/complete`;
// biru-api scripts/seed-e2e.ts 建立的方案與會員已經買好的券
const PLAN_NAME = "Latte prepaid 5 + 1";
const buyPlan = (count: number) =>
  `${prepaid.plan.buy.replace("{count}", String(count))} ${PLAN_NAME}`;
const BUY_PLAN = buyPlan(6);
const PREPAID_ORDER = "E2EPREPAID";
const LATTE_PRICE = 120;

test("opens the plans from the navigation menu", async ({ page }) => {
  await page.goto("/zh-TW");
  await page.getByRole("button", { name: appBar.openNavigation }).click();
  await page
    .getByRole("link", { name: prepaid.label, exact: true })
    .visible()
    .click();
  await page.waitForURL(({ pathname }) => pathname === PLANS_PATH);

  await expect(
    page
      .getByText(prepaid.plan.redemptionStores.replace("{stores}", STORE.name))
      .visible()
      .first(),
  ).toBeVisible();
});

test("shows what Cat Treats can be redeemed for without signing in", async ({
  page,
}) => {
  await page.goto(PLANS_PATH);
  await page.getByRole("tab", { name: auth.points.label }).click();
  await page.waitForURL(({ pathname }) => pathname === "/zh-TW/rewards");

  await expect(page.getByText(auth.points.signInToSee)).toBeVisible();
  await expect(
    page.getByRole("link", { name: auth.signIn.label }).visible().last(),
  ).toHaveAttribute(
    "href",
    `/zh-TW/auth/sign-in?${new URLSearchParams({ redirectTo: "/rewards" })}`,
  );
});

test("asks for a sign-in before buying a plan", async ({ page }) => {
  await page.goto(PLANS_PATH);
  await page.getByRole("link", { name: BUY_PLAN }).click();

  await page.waitForURL(
    ({ pathname, searchParams }) =>
      pathname === "/zh-TW/auth/sign-in" &&
      !!searchParams.get("redirectTo")?.startsWith("/prepaid/"),
  );
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("names each voucher tab on its own in the breadcrumb", async ({
    page,
  }) => {
    for (const [path, label] of [
      [PLANS_PATH, prepaid.label],
      ["/zh-TW/rewards", auth.points.label],
      ["/zh-TW/vouchers", auth.vouchers.label],
    ]) {
      await page.goto(path);
      await expect(
        page.getByRole("tab", { name: label, selected: true }),
      ).toBeVisible();
      await expect(
        page.getByLabel(appBar.breadcrumb).getByRole("listitem"),
      ).toHaveText([label]);
    }
  });

  test("orders a plan and goes on to payment", async ({ page }) => {
    await page.goto(PLANS_PATH);
    await page.getByRole("link", { name: BUY_PLAN }).click();
    await expect(
      page
        .getByText(
          prepaid.purchase.notice.refund.replaceAll("{unitPrice}", "$120"),
        )
        .visible(),
    ).toBeVisible();
    await expect(
      page
        .getByText(
          prepaid.purchase.notice.refundExample
            .replace("{total}", "$600")
            .replace("{refund}", "$480"),
        )
        .visible(),
    ).toBeVisible();
    await pickCarrier(page, checkout.invoice.none);

    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url().startsWith(`${API_URL}/api/prepaid-plans/`) &&
          response.url().endsWith("/orders"),
      ),
      page.getByRole("button", { name: prepaid.purchase.submit }).click(),
    ]);

    expect(response.ok()).toBe(true);
    await page.waitForURL(({ pathname }) => pathname === COMPLETE_PATH);
  });

  test("buys several sets at once and changes the number at checkout", async ({
    page,
  }) => {
    await page.goto(PLANS_PATH);
    await expect(
      page
        .getByText(prepaid.plan.averagePrice.replace("{amount}", "$100"))
        .visible(),
    ).toBeVisible();
    const sets = page.getByRole("textbox", { name: prepaid.plan.setQuantity });
    await expect(async () => {
      await sets.clear();
      await sets.fill("2");
      await expect(page.getByRole("link", { name: buyPlan(12) })).toBeVisible({
        timeout: 1_000,
      });
    }).toPass();
    await page.getByRole("link", { name: buyPlan(12) }).click();
    await page.waitForURL(
      ({ searchParams }) => searchParams.get("sets") === "2",
    );

    await expect(sets).toHaveValue("2");
    await page.getByRole("button", { name: common.increase }).click();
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
    await page.waitForURL(({ pathname }) => pathname === COMPLETE_PATH);
    await expect(page.getByText("$1,800").visible().first()).toBeVisible();

    await page.getByRole("button", { name: order.cart.back }).click();
    await page.waitForURL(({ pathname }) => pathname === "/zh-TW/order/pickup");
  });

  test("asks to check a company that the lookup cannot find", async ({
    page,
  }) => {
    const { invoice } = checkout;
    await page.route("**/api/gcis/12345675", (route) =>
      route.fulfill({
        json: { message: "請手動填寫名稱與地址" },
        status: 404,
      }),
    );
    await page.goto(PLANS_PATH);
    await page.getByRole("link", { name: BUY_PLAN }).visible().click();
    const identifier = page.getByRole("textbox", {
      name: invoice.customerIdentifier.label,
    });
    await clickUntilVisible(
      page.getByRole("radio", { name: invoice.company }),
      identifier,
    );
    await identifier.fill("12345675");
    const name = page.getByRole("textbox", { name: invoice.customerName });
    await expect(name).toBeEditable();
    await name.fill("範例咖啡有限公司");
    await page
      .getByRole("textbox", { name: invoice.customerAddr })
      .fill("桃園市大園區中正東路一段1號");
    await page.getByRole("button", { name: prepaid.purchase.submit }).click();
    await page
      .getByRole("dialog", { name: invoice.confirmCompany.title })
      .getByRole("button", { name: invoice.confirmCompany.confirm })
      .click();
    await page.waitForURL(({ pathname }) => pathname === COMPLETE_PATH);
  });

  test("starts a new purchase after the last one instead of reusing it", async ({
    page,
  }) => {
    const buy = async () => {
      await page.getByRole("link", { name: BUY_PLAN }).visible().click();
      const type = page
        .getByRole("radio", { name: checkout.invoice.personal })
        .visible();
      await expect(type).toBeVisible();
      await expect(type).not.toBeChecked();
      await pickCarrier(page, checkout.invoice.none);
      const [response] = await Promise.all([
        page.waitForResponse(
          (response) =>
            response.request().method() === "POST" &&
            response.url().endsWith("/orders"),
        ),
        page.getByRole("button", { name: prepaid.purchase.submit }).click(),
      ]);
      await page.waitForURL(({ pathname }) => pathname === COMPLETE_PATH);

      return ((await response.json()) as { id: string }).id;
    };
    await page.goto(PLANS_PATH);
    const firstId = await buy();
    // 不重新載入頁面，Next.js 才會留著上一次的購買頁
    await page.getByRole("button", { name: appBar.openNavigation }).click();
    await page
      .getByRole("link", { name: prepaid.label, exact: true })
      .visible()
      .click();
    await page.waitForURL(({ pathname }) => pathname === PLANS_PATH);

    expect(await buy()).not.toBe(firstId);
  });

  test("goes to the missing invoice type even when no more sets can be added", async ({
    page,
  }) => {
    await page.goto(PLANS_PATH);
    const planPath = await page
      .getByRole("link", { name: BUY_PLAN })
      .getAttribute("href");
    await page.goto(`${planPath}?sets=9999`);
    await expect(
      page.getByRole("button", { name: common.increase }),
    ).toBeDisabled();
    const type = page.getByRole("radio", { name: checkout.invoice.personal });
    await expect(async () => {
      await page.getByRole("button", { name: prepaid.purchase.submit }).click();
      await expect(type).toBeFocused({ timeout: 1_000 });
    }).toPass();

    await expect(
      page.getByText(validation.invoiceType.notSelected, { exact: true }),
    ).toBeInViewport();
  });

  test("asks to check the plan again when it changed after the page opened", async ({
    page,
  }) => {
    await page.goto(PLANS_PATH);
    await page.getByRole("link", { name: BUY_PLAN }).click();
    await pickCarrier(page, checkout.invoice.none);
    const purchasesUrl = `${API_URL}/api/prepaid-plans/*/orders`;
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
    await page.waitForURL(({ pathname }) => pathname === COMPLETE_PATH);
  });

  test("stops selling a plan once the brand discontinues its item", async ({
    page,
    playwright,
  }) => {
    const { dispose, request, send } = await newAdmin(playwright);
    const { catalogItemId, name } = await addMenuItem(
      { send, slug: STORE.slug },
      "100",
    );
    const { id } = await send<{ id: string }>("post", "/prepaid-plans", {
      catalogItemId,
      giftQuantity: 1,
      isActive: true,
      name: localized(name),
      paidQuantity: 5,
      unitPrice: 100,
    });
    const plan = page.getByRole("link", { name: new RegExp(name) });
    await page.goto(PLANS_PATH);
    await plan.click();
    await pickCarrier(page, checkout.invoice.none);

    await send("patch", `/catalog/items/${catalogItemId}`, {
      discontinued: true,
    });
    const [rejected] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url() === `${API_URL}/api/prepaid-plans/${id}/orders`,
      ),
      page.getByRole("button", { name: prepaid.purchase.submit }).click(),
    ]);
    const { code, message } = await rejected.json();
    expect(code).toBe("unavailable");
    await expect(page.getByText(message)).toBeVisible();

    await page.goto(PLANS_PATH);
    await expect(page.getByRole("link", { name: BUY_PLAN })).toBeVisible();
    await expect(plan).toHaveCount(0);

    await request.delete(`${API_URL}/api/prepaid-plans/${id}`);
    await dispose();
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
      await vouchers.getByRole("textbox").clear();
      await vouchers.getByRole("textbox").fill("1");
      await expect(
        page.getByRole("button", { name: new RegExp(`^${common.total}`) }),
      ).toContainText(extra, { timeout: 1_000 });
    }).toPass();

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
    await page.waitForURL(({ pathname }) => pathname === "/zh-TW/vouchers");

    await expect(
      page
        .getByText(
          prepaid.plan.redemptionStores.replace("{stores}", STORE.name),
        )
        .visible()
        .first(),
    ).toBeVisible();
    await clickUntilVisible(
      page.getByRole("button", {
        name: new RegExp(PLAN_NAME.replace("+", "\\+")),
      }),
      page
        .getByText(
          prepaid.tickets.orderNumber.replace("{orderNumber}", PREPAID_ORDER),
        )
        .visible(),
    );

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

  test("requests a refund for one set after checking the amount", async ({
    page,
  }) => {
    const { refund } = prepaid.tickets;
    // e2e 的綠界金鑰是假的，送出退款會失敗
    await page.route(
      `${API_URL}/api/users/me/prepaid-purchases/*/refunds`,
      (route) =>
        route.request().method() === "POST"
          ? route.fulfill({
              headers: {
                "access-control-allow-credentials": "true",
                "access-control-allow-origin": new URL(page.url()).origin,
              },
              json: { amount: 120, isPending: false },
              status: 201,
            })
          : route.fallback(),
    );
    await page.goto("/zh-TW/vouchers");
    await clickUntilVisible(
      page.getByRole("button", {
        name: new RegExp(PLAN_NAME.replace("+", "\\+")),
      }),
      page.getByRole("button", { name: refund.action }),
    );
    await page.getByRole("button", { name: refund.action }).click();

    const next = page.getByRole("button", { name: refund.next });
    await next.click();
    await expect(
      page.getByText(validation.prepaidSets.notSelected),
    ).toBeVisible();

    const secondSet = page.getByRole("checkbox", {
      name: new RegExp(`^${refund.set.split("{number}")[0]}2 `),
    });
    const label = await page
      .locator("label")
      .filter({ has: secondSet })
      .innerText();
    const [amount] = label.match(/\$[\d,]+/) ?? [];
    await secondSet.check();
    await next.click();

    const [request] = await Promise.all([
      page.waitForRequest(
        (request) =>
          request.method() === "POST" && request.url().endsWith("/refunds"),
      ),
      page
        .getByRole("button", {
          name: refund.confirm.replace("{amount}", String(amount)),
        })
        .click(),
    ]);

    expect(request.postDataJSON()).toEqual({
      buyerConsented: true,
      setNumbers: [2],
    });
    await expect(
      page.getByText(
        refund.success.replace("{name}", PLAN_NAME).replace("{amount}", "$120"),
      ),
    ).toBeVisible();
  });
});
