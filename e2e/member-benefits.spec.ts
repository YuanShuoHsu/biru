import { expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import home from "../messages/zh-TW/home.json";
import order from "../messages/zh-TW/order.json";

import { registerMember } from "./accounts";
import {
  API_URL,
  COUNTER_PATH,
  LATTE_WITH_OAT_MILK_TOTAL,
  MENU_PATH,
  addLatteWithOatMilk,
  clickUntilVisible,
  moveOrder,
  newOwner,
  orderIdOf,
  placeCashOrder,
  scanOrderQr,
} from "./fixtures";
import { type Admin, newAdmin } from "./menuItems";

const { points } = auth;
const { checkout, mode } = order;

const DAY = 24 * 60 * 60 * 1000;

interface MyPoints {
  balance: number;
  transactions: { points: number; type: string }[];
}

interface MyMemberTier {
  name: string;
  pointsToNextTier: number;
  qualifyingPoints: number;
}

let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await newAdmin(playwright);
});

test.afterAll(() => admin.dispose());

test("shows the points earned, the way to the next tier and what the member usually orders", async ({
  baseURL,
  page,
  playwright,
}) => {
  test.slow();

  await registerMember(page);
  await page.goto("/zh-TW");
  await page
    .getByRole("link", { name: home.highlights.items.points.description })
    .click();
  await page.waitForURL("**/zh-TW/auth/points/transactions**");
  await expect(
    page.getByText(points.transactions.empty).visible(),
  ).toBeVisible();

  // 點過兩次才算常點
  const owner = await newOwner(playwright, baseURL);
  for (let count = 0; count < 2; count += 1) {
    await expect(async () => {
      await scanOrderQr(page, "counter");
      await page.waitForURL(COUNTER_PATH, { timeout: 10_000 });
    }).toPass();
    await addLatteWithOatMilk(page, COUNTER_PATH);
    await placeCashOrder(page, COUNTER_PATH);
    await moveOrder(owner, orderIdOf(page), "OrderProcessing");
  }
  await owner.dispose();

  await test.step("points and tier", async () => {
    const [{ balance, transactions }, tier] = (await Promise.all(
      ["points", "member-tier?lang=zh-TW"].map(async (path) =>
        (await page.request.get(`${API_URL}/api/users/me/${path}`)).json(),
      ),
    )) as [MyPoints, MyMemberTier];
    expect(transactions.map(({ type }) => type)).toEqual(["earn", "earn"]);
    expect(balance).toBe(transactions[0].points * 2);

    await page.goto("/zh-TW/auth/points/transactions");
    const visible = (text: string) =>
      page.getByText(text, { exact: true }).visible();
    const row = (label: string) =>
      page.getByRole("listitem").filter({ hasText: label }).visible();
    await expect(row(points.balance)).toContainText(
      points.points.replace("{points}", String(balance)),
    );
    await expect(visible(points.type.earn)).toHaveCount(2);

    await page.getByRole("tab", { name: points.tier.label }).click();
    await page.waitForURL("**/zh-TW/auth/points/tier");
    await expect(visible(tier.name)).toBeVisible();
    await expect(row(points.tier.qualifyingPoints)).toContainText(
      points.points.replace("{points}", String(tier.qualifyingPoints)),
    );
    await expect(
      page.getByRole("progressbar", {
        name: points.tier.toNextTier.replace(
          "{points}",
          String(tier.pointsToNextTier),
        ),
      }),
    ).toHaveAttribute("aria-valuenow", String(tier.qualifyingPoints));
  });

  await test.step("usual items with the last choices", async () => {
    await scanOrderQr(page, "counter");
    await page.waitForURL(COUNTER_PATH);
    await expect(
      page.getByRole("heading", {
        name: mode.storeSlug.tableNumber.frequent,
      }),
    ).toBeVisible();

    // 常點的排在菜單最上面
    const latte = page.getByRole("dialog", { name: "Latte" });
    await clickUntilVisible(
      page
        .getByRole("button", { name: /^Latte/ })
        .visible()
        .first(),
      latte,
    );
    await expect(latte.getByRole("radio", { name: /^Oat milk/ })).toBeChecked();
    await expect(
      latte.getByText(`TWD ${LATTE_WITH_OAT_MILK_TOTAL}`).first(),
    ).toBeVisible();
  });
});

test("shows a coupon from the store, its limits and when it can be used", async ({
  page,
}) => {
  const { email } = await registerMember(page);
  const code = `E2E${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const { id } = await admin.send<{ id: string }>("post", "/coupons", {
    code,
    discountType: "fixed",
    discountValue: 20,
    minSubtotal: 200,
    validFrom: new Date(Date.now() + DAY).toISOString(),
  });
  await admin.send("post", `/coupons/${id}/grant`, { email });

  await page.goto("/zh-TW/auth/coupons");
  const card = page.locator(".MuiCard-root").filter({ hasText: code }).last();
  await expect(
    card.getByRole("button", { name: auth.coupons.notYetValid }),
  ).toBeDisabled();
  for (const text of [
    "-TWD 20",
    auth.coupons.source.granted,
    auth.coupons.minSubtotal.replace("{amount}", "TWD 200"),
    auth.coupons.validFrom.replace("{date}", ""),
  ])
    await expect(card).toContainText(text);
});

test("doesn't offer cash for online pickup", async ({ page }) => {
  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/checkout`);

  await expect(
    page.getByRole("radio", { name: checkout.payment.Credit }),
  ).toBeEnabled();
  await expect(
    page.getByRole("radio", { name: checkout.payment.Cash }),
  ).toBeDisabled();
  await expect(
    page
      .getByText(checkout.payment.unavailableReason.cashUnavailableForMode)
      .visible(),
  ).toBeVisible();
});
