import { expect, test } from "@playwright/test";

import common from "../messages/zh-TW/common.json";
import order from "../messages/zh-TW/order.json";

import { MENU_PATH } from "./fixtures";
import {
  type Admin,
  addToCart,
  createMenuItem,
  newAdmin,
  openMenuItem,
} from "./menuItems";

const { comboUpgrade } = order.menuItem;

let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await newAdmin(playwright);
});

test.afterAll(() => admin.dispose());

const localized = (text: string) =>
  Object.fromEntries(
    ["zh-TW", "zh-CN", "en", "ja", "ko"].map((language) => [language, text]),
  );

test("upgrades a main to a set and keeps its choices", async ({ page }) => {
  const addOn = await createMenuItem(admin, { offer: { price: "50" } });
  const main = await createMenuItem(admin, {
    addOns: [{ catalogItemId: addOn.catalogItemId, price: "50" }],
    modifiers: [
      { displayName: "Mild" },
      { displayName: "Extra bacon", priceAdjustment: "20" },
    ],
    offer: { price: "180" },
  });
  const drink = await createMenuItem(admin, { offer: { price: "90" } });
  const combo = await createMenuItem(admin, { offer: { price: "220" } });
  // 新建的群組排在最前面，主餐要最後建
  for (const { catalogItemId, includedPrice } of [
    { catalogItemId: drink.catalogItemId, includedPrice: "90" },
    { catalogItemId: main.catalogItemId, includedPrice: "160" },
  ])
    await admin.send(
      "post",
      `/catalog-items/${combo.catalogItemId}/combo-groups`,
      {
        choices: [{ catalogItemId }],
        displayName: localized("E2E group"),
        includedPrice,
      },
    );
  await page.goto(MENU_PATH);

  const drinkDialog = await openMenuItem(page, drink.name);
  await expect(drinkDialog.getByText("TWD 90", { exact: true })).toBeVisible();
  await expect(drinkDialog.getByText(comboUpgrade.label)).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(drinkDialog).toBeHidden();

  const mainDialog = await openMenuItem(page, main.name);
  await mainDialog.getByRole("checkbox", { name: /^Extra bacon/ }).check();
  await mainDialog
    .getByRole("checkbox", { name: new RegExp(`^${addOn.name}`) })
    .check();
  await mainDialog.getByRole("button", { name: common.increase }).click();
  await mainDialog
    .getByRole("list", { name: comboUpgrade.label })
    .getByRole("button", { name: new RegExp(`^${combo.name}.*\\+TWD 60$`) })
    .click();

  const comboDialog = page.getByRole("dialog", { name: combo.name });
  await expect(
    comboDialog.getByRole("radio", { name: new RegExp(`^${main.name}`) }),
  ).toBeChecked();
  await expect(
    comboDialog.getByRole("checkbox", { name: /^Extra bacon/ }),
  ).toBeChecked();
  await expect(
    page.getByText(comboUpgrade.addOnsRemoved.replace("{names}", addOn.name)),
  ).toBeVisible();
  await comboDialog
    .getByRole("radio", { name: new RegExp(`^${drink.name}`) })
    .check();
  await expect(comboDialog.getByText("TWD 520", { exact: true })).toBeVisible();
  await addToCart(page, combo.name);

  await page.goto(`${MENU_PATH}/cart`);
  await expect(
    page.getByRole("region", {
      name: new RegExp(`^${common.subtotal}.*\\D520$`),
    }),
  ).toContainText("Extra bacon");
});
