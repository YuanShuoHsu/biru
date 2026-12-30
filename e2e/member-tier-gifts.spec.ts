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

const { coupons, memberTier } = auth;
const { checkout, complete, menuItem } = order;

const GIFT_CODE = "FREEDRINK";
const DRINK_PRICE = 3_000;
const EXTRA_PRICE = 20;

interface MyMemberTier {
  gifts: { name: string; retentionPoints: number }[];
  name: string;
  nextTierName: string;
  pointsToRetain: number;
  qualifyingPoints: number;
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
  const { id, orderNo } = await placeOrder(page, COUNTER_PATH);
  // 完成頁載入後才清空購物車，太早離開會多一杯
  await expect(infoRow(page, complete.transaction.orderNo)).toContainText(
    orderNo,
  );
  const owner = await newOwner(playwright, baseURL);
  await moveOrder(owner, id, "OrderProcessing");
  await owner.dispose();

  await test.step("the tier page shows both progress bars and the gift of every tier", async () => {
    const response = await page.request.get(
      `${API_URL}/api/users/me/member-tier?lang=zh-TW`,
    );
    const { gifts, name, nextTierName, pointsToRetain, qualifyingPoints } =
      (await response.json()) as MyMemberTier;
    expect(name).toBe(gifts[0].name);
    // 升級當天的消費只算升級，保級從隔天重新累積
    expect(pointsToRetain).toBe(gifts[0].retentionPoints);

    await page.goto("/zh-TW/auth/member-tier");
    await expect(
      page
        .getByRole("list", { name: memberTier.ladder })
        .getByRole("listitem")
        .and(page.locator("[aria-current=step]")),
    ).toContainText(name);
    const { retain, upgrade } = memberTier.progress;
    for (const [label, value] of [
      [retain.label.replace("{tier}", name), 0],
      [upgrade.label.replace("{tier}", nextTierName), qualifyingPoints],
    ] as const)
      await expect(
        page.getByRole("progressbar", { name: label }),
      ).toHaveAttribute("aria-valuenow", String(value));

    const table = page.getByRole("table", { name: memberTier.rules.label });
    await expect(table.getByRole("rowheader")).toHaveText(
      gifts.map(({ name }) => name),
    );
  });

  await test.step("the wallet holds the gift", async () => {
    await page.goto("/zh-TW/auth/coupons");
    await expect(page.getByText(coupons.memberTierRevocable)).toHaveCount(1);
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
      `$${EXTRA_PRICE}`,
    );
  });
});
