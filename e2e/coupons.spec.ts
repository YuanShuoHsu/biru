import {
  type Page,
  type PlaywrightWorkerArgs,
  expect,
  test,
} from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import auth from "../messages/zh-TW/auth.json";
import dialog from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";

import { registerMember } from "./accounts";
import { couponField, pickFromWallet, typeCoupon } from "./coupons";
import {
  API_URL,
  COUNTER_PATH,
  CUSTOMER_STATE,
  LATTE_WITH_OAT_MILK_TOTAL,
  OWNER_STATE,
  PLATFORM_ADMIN_STATE,
  STORE,
  clickUntilVisible,
  fillCashCheckout,
  fillCustomer,
  infoRow,
  pickCarrier,
  placeOrder,
  startCounterCheckout,
} from "./fixtures";

type Playwright = PlaywrightWorkerArgs["playwright"];

const { checkout, complete } = order;
const COUPONS_PATH = "/zh-TW/vouchers";
const DISCOUNT = 20;

const requestAs = async (
  playwright: Playwright,
  storageState: string,
  method: "patch" | "post",
  path: string,
  data: object,
) => {
  const context = await playwright.request.newContext({
    extraHTTPHeaders: { origin: "http://localhost:3000" },
    storageState,
  });
  const response = await context[method](`${API_URL}/api${path}`, { data });
  expect(response.ok()).toBe(true);
  await context.dispose();
};

// 兩個瀏覽器共用同一個後端和會員，每個測試用自己的券
const createCoupon = async (playwright: Playwright, coupon: object = {}) => {
  const code = `E2E${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  await requestAs(playwright, PLATFORM_ADMIN_STATE, "post", "/coupons", {
    code,
    discountType: "fixed",
    discountValue: DISCOUNT,
    ...coupon,
  });

  return code;
};

const expectDiscounted = async (page: Page, code: string) => {
  await expect(page.getByText(`-$${DISCOUNT}`).visible().first()).toBeVisible();
  await expect(
    page.getByText(new RegExp(code)).visible().first(),
  ).toBeVisible();
  await expect(infoRow(page, complete.cashDue.amount).last()).toContainText(
    `$${LATTE_WITH_OAT_MILK_TOTAL - DISCOUNT}`,
  );
};

const couponCard = (page: Page, code: string) =>
  page.locator(".MuiCard-root").filter({ hasText: code }).last();

test("takes a typed coupon off the total until it is used up", async ({
  page,
  playwright,
}) => {
  const code = await createCoupon(playwright, { totalLimit: 1 });
  await startCounterCheckout(page);
  await fillCashCheckout(page);
  await typeCoupon(page, code);
  await expect(page.getByText(`-$${DISCOUNT}`).visible()).toBeVisible();
  await expect(
    page.getByRole("button", { name: checkout.placeOrder }),
  ).toContainText(`$${LATTE_WITH_OAT_MILK_TOTAL - DISCOUNT}`);
  await placeOrder(page, COUNTER_PATH);
  await expectDiscounted(page, code);

  await startCounterCheckout(page);
  await fillCashCheckout(page);
  await typeCoupon(page, code);

  await expect(couponField(page)).toHaveAttribute("aria-invalid", "true");
  await expect(
    page.getByRole("button", { name: checkout.placeOrder }),
  ).toBeDisabled();
});

test("completes an order that a coupon makes free, without an invoice", async ({
  page,
  playwright,
}) => {
  const code = await createCoupon(playwright, {
    discountType: "percentage",
    discountValue: 100,
  });
  await startCounterCheckout(page);
  await fillCashCheckout(page);
  await typeCoupon(page, code);
  await expect(
    page.getByText(`-$${LATTE_WITH_OAT_MILK_TOTAL}`).visible(),
  ).toBeVisible();
  await placeOrder(page, COUNTER_PATH);

  await expect(
    page.getByRole("heading", { name: complete.freeSuccess.title }),
  ).toBeVisible();
  await expect(infoRow(page, complete.transaction.amount)).toContainText("$0");
  await expect(page.getByText(complete.invoice.title).visible()).toBeHidden();
  for (const label of [
    complete.transaction.status,
    complete.transaction.paymentDate,
  ])
    await expect(page.getByText(label, { exact: true })).toBeHidden();
});

test("completes a free order even if the barcode was left empty before the coupon", async ({
  page,
  playwright,
}) => {
  const code = await createCoupon(playwright, {
    discountType: "percentage",
    discountValue: 100,
  });
  await startCounterCheckout(page);
  await fillCustomer(page);
  await pickCarrier(page, checkout.invoice.mobile);
  await typeCoupon(page, code);
  await placeOrder(page, COUNTER_PATH);

  await expect(
    page.getByRole("heading", { name: complete.freeSuccess.title }),
  ).toBeVisible();
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("claims a coupon and spends it at checkout", async ({
    page,
    playwright,
  }) => {
    const code = await createCoupon(playwright, {
      isClaimable: true,
      perUserLimit: 1,
    });
    await page.goto(COUPONS_PATH);
    await clickUntilVisible(
      couponCard(page, code).getByRole("button", {
        name: auth.coupons.claim.label,
      }),
      page.getByText(auth.coupons.claim.success.replace("{code}", code)),
    );
    const useLink = couponCard(page, code).getByRole("link", {
      name: auth.coupons.use,
    });
    await expect(useLink).toBeVisible();

    await startCounterCheckout(page);
    await page.goto(COUPONS_PATH);
    await expect(useLink).toHaveAttribute("href", COUNTER_PATH);

    await page.goto(`${COUNTER_PATH}/checkout`);
    await fillCashCheckout(page);
    await pickFromWallet(page, code);
    await placeOrder(page, COUNTER_PATH);
    await expectDiscounted(page, code);

    await page.goto(COUPONS_PATH);
    await expect(
      page.getByRole("heading", { name: auth.coupons.label, exact: true }),
    ).toBeVisible();
    await expect(couponCard(page, code)).toHaveCount(0);
  });

  test("trades points for a coupon and spends it at checkout", async ({
    context,
    page,
    playwright,
  }) => {
    test.slow();

    // 門市只能替在本店消費過的會員補點，先付一張訂單
    await startCounterCheckout(page);
    await fillCashCheckout(page);
    const { id, orderNo } = await placeOrder(page, COUNTER_PATH);
    // 完成頁載入後才清空購物車，太早離開會多一杯
    await expect(infoRow(page, complete.transaction.orderNo)).toContainText(
      orderNo,
    );
    await requestAs(
      playwright,
      OWNER_STATE,
      "patch",
      `/organizations/${STORE.slug}/orders/transitions/OrderProcessing`,
      { orderIds: [id] },
    );
    // 會員和其他測試共用，用不會重複的點數認出這一筆
    const pointsCost = 1_000 + Math.floor(Math.random() * 90_000);
    await requestAs(
      playwright,
      OWNER_STATE,
      "post",
      `/organizations/${STORE.slug}/point-transactions/adjustments`,
      {
        email: process.env.E2E_CUSTOMER_EMAIL,
        note: "E2E",
        points: pointsCost,
      },
    );
    const code = await createCoupon(playwright, { pointsCost });

    await page.goto("/zh-TW/rewards");
    const { redeem } = auth.points;
    await expect(
      page.getByText(redeem.validity.replace("{days}", "90")),
    ).toBeVisible();
    const confirm = page.getByRole("dialog", { name: redeem.label });
    await clickUntilVisible(
      couponCard(page, code).getByRole("button", { name: redeem.label }),
      confirm,
    );
    await confirm.getByRole("button", { name: dialog.confirm }).click();
    await expect(
      page.getByText(redeem.success.replace("{code}", code)),
    ).toBeVisible();
    const points = await page.request.get(`${API_URL}/api/users/me/points`);
    const { transactions } = (await points.json()) as {
      transactions: { points: number; type: string }[];
    };
    expect(
      transactions.filter(
        (transaction) =>
          transaction.type === "redeem" && transaction.points === -pointsCost,
      ),
    ).toHaveLength(1);

    // 換完會重新整理頁面，同一頁馬上離開會被拉回來，另開一頁結帳
    const checkout = await context.newPage();
    await startCounterCheckout(checkout);
    await fillCashCheckout(checkout);
    await pickFromWallet(checkout, code);
    await placeOrder(checkout, COUNTER_PATH);
    await expectDiscounted(checkout, code);
  });
});

test("offers a new member's best first-purchase coupon once", async ({
  context,
  page,
  playwright,
}) => {
  test.slow();

  const offer = { isClaimable: true, newCustomerOnly: true };
  const best = await createCoupon(playwright, offer);
  const other = await createCoupon(playwright, { ...offer, discountValue: 10 });
  await registerMember(page);
  await page.goto(COUPONS_PATH);
  for (const code of [other, best])
    await clickUntilVisible(
      couponCard(page, code).getByRole("button", {
        name: auth.coupons.claim.label,
      }),
      page.getByText(auth.coupons.claim.success.replace("{code}", code)),
    );

  // 領完會重新整理頁面，同一頁馬上離開會被拉回來，另開一頁結帳
  const checkout = await context.newPage();
  await startCounterCheckout(checkout);
  await expect(couponField(checkout)).toHaveValue(best);

  await test.step("lets the member go without it", async () => {
    await couponField(checkout).clear();
    await couponField(checkout).blur();
    await expect(couponField(checkout)).toHaveValue("");
  });

  await checkout.reload();
  await expect(couponField(checkout)).toHaveValue(best);
  await fillCashCheckout(checkout);
  await placeOrder(checkout, COUNTER_PATH);
  await expectDiscounted(checkout, best);

  const refusal = auth.coupons.newCustomerRefusal;
  await page.goto(COUPONS_PATH);
  await expect(
    couponCard(page, other).getByRole("button", {
      name: refusal.newCustomerOfferUsed,
    }),
  ).toBeDisabled();
});

test("counts the coupons a member has not seen yet", async ({
  page,
  playwright,
}) => {
  const code = await createCoupon(playwright, {
    isClaimable: true,
    validThrough: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
  });
  const vouchersLink = page
    .getByRole("navigation", { name: appBar.bottomNavigation })
    .getByRole("link", { name: auth.vouchers.label });

  await registerMember(page);
  await page.goto(COUPONS_PATH);
  await expect(couponCard(page, code)).toBeVisible();
  await page.goto("/zh-TW");
  await expect(vouchersLink).toHaveText(auth.vouchers.label);

  const coupons = `${API_URL}/api/users/me/coupons`;
  const claimable = await (
    await page.request.get(`${coupons}/claimable`)
  ).json();
  const { id } = claimable.find(
    (coupon: { code: string }) => coupon.code === code,
  );
  const claimed = await page.request.post(`${coupons}/${id}/claim`, {
    headers: { origin: "http://localhost:3000" },
  });
  expect(claimed.ok()).toBe(true);
  await page.reload();
  await expect(vouchersLink).toHaveText(`1${auth.vouchers.label}`);

  await vouchersLink.click();
  await expect(couponCard(page, code)).toContainText(auth.vouchers.new);
  await expect(couponCard(page, code)).toContainText(
    auth.vouchers.expiringSoon,
  );
  await expect
    .poll(async () =>
      (
        await page.request.get(`${API_URL}/api/users/me/vouchers/unseen`)
      ).json(),
    )
    .toEqual({ expiringSoonCount: 0, newCount: 0 });

  await page.goto("/zh-TW");
  await expect(vouchersLink).toHaveText(auth.vouchers.label);
});
