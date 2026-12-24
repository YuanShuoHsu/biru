import { expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import order from "../messages/zh-TW/order.json";

import { registerMember } from "./accounts";
import {
  API_URL,
  COUNTER_PATH,
  clickUntilVisible,
  fillCashCheckout,
  infoRow,
  moveOrder,
  newOwner,
  placeOrder,
  scanOrderQr,
} from "./fixtures";
import {
  type Admin,
  addToCart,
  createMenuItem,
  newAdmin,
  openMenuItem,
} from "./menuItems";

const { coupons, points } = auth;
const { checkout, complete, menuItem } = order;

const GIFT_CODE = "FREEDRINK";
const DRINK_PRICE = 3_000;
const EXTRA_PRICE = 20;

interface MyMemberTier {
  gifts: { name: string; requiredPoints: number }[];
  name: string;
}

let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await newAdmin(playwright);
});

test.afterAll(() => admin.dispose());

test("gives a free drink for reaching a tier, which still charges the options", async ({
  baseURL,
  page,
  playwright,
}) => {
  test.slow();

  const drink = await createMenuItem(admin, {
    fields: { servingTemperatures: ["Hot", "Iced"] },
    modifiers: [
      { displayName: "Extra shot", priceAdjustment: String(EXTRA_PRICE) },
    ],
    offer: { price: String(DRINK_PRICE) },
  });
  const checkOutDrink = async () => {
    await scanOrderQr(page, "counter");
    await page.waitForURL(COUNTER_PATH);
    const itemDialog = await openMenuItem(page, drink.name);
    await itemDialog
      .getByRole("radio", {
        name: menuItem.servingTemperatureLevels.Hot,
        exact: true,
      })
      .check();
    await itemDialog.getByRole("checkbox", { name: /^Extra shot/ }).check();
    await addToCart(page, drink.name);
    await page.goto(`${COUNTER_PATH}/checkout`);
    await fillCashCheckout(page);
  };

  await registerMember(page);
  await checkOutDrink();
  const { id } = await placeOrder(page, COUNTER_PATH);
  const owner = await newOwner(playwright, baseURL);
  await moveOrder(owner, id, "OrderProcessing");
  await owner.dispose();

  await test.step("the points page lists the gift of every tier", async () => {
    const response = await page.request.get(
      `${API_URL}/api/users/me/member-tier?lang=zh-TW`,
    );
    const { gifts, name } = (await response.json()) as MyMemberTier;
    expect(name).toBe(gifts[0].name);

    await page.goto("/zh-TW/auth/points/transactions");
    const list = page.getByRole("list", { name: points.tier.gift.label });
    await expect(list.getByRole("listitem")).toHaveText(
      gifts.map(({ name }) => new RegExp(`^${name}`)),
    );
  });

  await test.step("the wallet holds the gift", async () => {
    await page.goto("/zh-TW/auth/coupons");
    const card = page.locator(".MuiCard-root").filter({ hasText: GIFT_CODE });
    await expect(card).toHaveCount(1);
    await expect(card.getByText(coupons.memberTierRevocable)).toBeVisible();
  });

  await test.step("the gift pays for the drink only", async () => {
    await checkOutDrink();
    const option = page.getByRole("option", {
      name: new RegExp(`^${GIFT_CODE}`),
    });
    await clickUntilVisible(
      page.getByRole("combobox", {
        name: new RegExp(`^${checkout.coupon.label}`),
      }),
      option,
    );
    await Promise.all([
      page.waitForResponse("**/coupons/validate"),
      option.click(),
    ]);
    await placeOrder(page, COUNTER_PATH);
    await expect(infoRow(page, complete.cashDue.amount).last()).toContainText(
      `TWD ${EXTRA_PRICE}`,
    );
  });
});
