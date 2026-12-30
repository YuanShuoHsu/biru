import { type Page, expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import order from "../messages/zh-TW/order.json";
import partnerResults from "../messages/zh-TW/partnerResults.json";

import { registerMember } from "./accounts";
import { couponField, pickFromWallet, typeCoupon } from "./coupons";
import {
  API_URL,
  COUNTER_PATH,
  clickUntilVisible,
  fillCashCheckout,
  fillCustomer,
  infoRow,
  moveOrder,
  newOwner,
  placeOrder,
  startCounterCheckout,
} from "./fixtures";
import {
  type Admin,
  addToCart,
  localized,
  newAdmin,
  openMenuItem,
} from "./menuItems";
import { createPartner } from "./partners";
import { createStore } from "./stores";

const { checkout, complete } = order;
let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await newAdmin(playwright);
});

test.afterAll(() => admin.dispose());

// 最近的月份排在第一列：分潤、訂單、新客、點擊
const expectThisMonth = (page: Page, amounts: string[]) =>
  expect(page.getByRole("row").nth(1).getByRole("cell")).toHaveText([
    /./,
    ...amounts,
  ]);

test("shows a partner their results until the link is revoked", async ({
  page,
}) => {
  const { code, id, name, resultsPath } = await createPartner(admin);

  await page.goto(resultsPath);
  await expect(page.getByText(name).visible()).toBeVisible();
  await expect(page.getByText(code).visible()).toBeVisible();
  await expect(
    page.getByText(partnerResults.noSettlements).visible(),
  ).toBeVisible();

  const revoked = await admin.request.delete(
    `${API_URL}/api/partners/${id}/results-link`,
  );
  expect(revoked.ok()).toBe(true);
  await page.reload();
  await expect(page.getByText(partnerResults.invalid).visible()).toBeVisible();
});

test("earns a commission once a member who claimed the code picks up the order", async ({
  baseURL,
  context,
  page,
  playwright,
}) => {
  test.slow();

  const { claimPath, code, resultsPath } = await createPartner(admin);
  await registerMember(page);
  await page.goto(claimPath);
  await clickUntilVisible(
    page.getByRole("button", { name: auth.coupons.claim.label, exact: true }),
    page.getByText(auth.coupons.claim.success.replace("{code}", code)),
  );

  // 領完會換到我的優惠券，同一頁馬上離開會被拉回來，另開一頁結帳
  const checkoutPage = await context.newPage();
  await startCounterCheckout(checkoutPage);
  await fillCashCheckout(checkoutPage);
  await pickFromWallet(checkoutPage, code);
  const { id } = await placeOrder(checkoutPage, COUNTER_PATH);

  const owner = await newOwner(playwright, baseURL);
  for (const status of ["OrderProcessing", "OrderPickupAvailable"])
    await moveOrder(owner, id, status);
  const results = await context.newPage();
  await results.goto(resultsPath);
  await expectThisMonth(results, ["$0", "0", "0", "1"]);

  await moveOrder(owner, id, "OrderDelivered");
  await owner.dispose();
  await results.reload();
  // 燕麥奶拿鐵 135 折 20，實付 115，新客的分潤是 20%
  await expectThisMonth(results, ["$23", "1", "1", "1"]);
  await expect(
    infoRow(results, partnerResults.unsettledCommission),
  ).toContainText("$23");
});

test("treats a guest to a free order with a one-use voucher", async ({
  page,
  playwright,
}) => {
  test.slow();

  const { code, resultsPath } = await createPartner(admin, {
    discountValue: 300,
    isTreat: true,
  });
  const store = await createStore(playwright, {
    openingHours: "Mo-Su 00:00-00:00",
  });
  const storeUrl = `${API_URL}/api/organizations/${store.slug}`;
  // 招待的部分以門市為買受人開發票，門市要有統編
  const registered = await store.request.put(`${storeUrl}/tax-registration`, {
    data: {
      taxDeregisteredOn: null,
      taxId: "04595257",
      taxResumedOn: null,
      taxSuspendedFrom: null,
    },
  });
  expect(registered.ok(), await registered.text()).toBe(true);
  const itemName = `E2E ${crypto.randomUUID().slice(0, 8)}`;
  const { id: sectionId } = await store.send<{ id: string }>(
    "post",
    "/catalog/sections",
    { name: localized(`${itemName} section`) },
  );
  const { id: catalogItemId } = await store.send<{ id: string }>(
    "post",
    `/catalog/sections/${sectionId}/items`,
    { name: localized(itemName) },
  );
  await store.send("post", `/organizations/${store.slug}/menu-items`, {
    catalogItemId,
    offer: { price: "240" },
  });

  await registerMember(page);
  const counterPath = `/zh-TW/order/counter/${store.slug}`;
  const counterToken = await store.request.get(
    `${storeUrl}/order-modes/counter/token`,
  );
  const { token } = (await counterToken.json()) as { token: string };
  const payment = page.getByRole("radio", { name: checkout.payment.Cash });
  const startCheckout = async () => {
    // 櫃檯 QR code 印的網址
    await page.goto(
      `/order/counter/${store.slug}?${new URLSearchParams({ modeToken: token })}`,
    );
    await page.waitForURL(({ pathname }) => pathname === counterPath);
    await openMenuItem(page, itemName);
    await addToCart(page, itemName);
    await page.goto(`${counterPath}/checkout`);
    await fillCustomer(page);
    await expect(payment).toBeVisible();
    await typeCoupon(page, code);
  };

  await startCheckout();
  // 不用付錢就不問付款方式
  await expect(payment).toBeHidden();
  const { id } = await placeOrder(page, counterPath, store.slug);
  await expect(
    page.getByRole("heading", { name: complete.success.title }),
  ).toBeVisible();
  await expect(page.getByText("-$240").visible().first()).toBeVisible();
  await expect(infoRow(page, complete.transaction.amount)).toContainText("$0");
  // 視為銷售的發票開給門市，不是客人的
  await expect(page.getByText(complete.invoice.title).visible()).toBeHidden();

  await test.step("can't be used twice", async () => {
    await startCheckout();
    await expect(couponField(page)).toHaveAttribute("aria-invalid", "true");
  });

  // 有未完成訂單的門市不能停業
  for (const status of ["OrderPickupAvailable", "OrderDelivered"])
    await store.send(
      "patch",
      `/organizations/${store.slug}/orders/transitions/${status}`,
      { orderIds: [id] },
    );
  await page.goto(resultsPath);
  await expectThisMonth(page, ["$0", "0", "0", "0"]);
  await store.remove();
});
