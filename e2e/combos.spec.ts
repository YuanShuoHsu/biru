import { type Page, expect, test } from "@playwright/test";

import order from "../messages/zh-TW/order.json";

import { COUNTER_PATH, clickUntilVisible, scanOrderQr } from "./fixtures";
import {
  type Admin,
  addIngredient,
  createMenuItem,
  localized,
  menuCard,
  newAdmin,
  openMenuItem,
} from "./menuItems";

const { labels, priceFrom } = order.menuItem;
const { allergenFilter } = order.mode.storeSlug.tableNumber;

let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await newAdmin(playwright);
});

test.afterAll(() => admin.dispose());

type MenuItem = Awaited<ReturnType<typeof createMenuItem>>;

const createCombo = async (choices: MenuItem[]) => {
  const combo = await createMenuItem(admin, { offer: { price: "200" } });
  await admin.send(
    "post",
    `/catalog-items/${combo.catalogItemId}/combo-groups`,
    {
      choices: choices.map(({ catalogItemId }) => ({ catalogItemId })),
      displayName: localized("E2E drinks"),
      includedPrice: "90",
    },
  );

  return combo;
};

const openCounterMenu = async (page: Page) => {
  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
};

test("starts a set's price at its cheapest choice", async ({ page }) => {
  const included = await createMenuItem(admin, { offer: { price: "90" } });
  const upgrade = await createMenuItem(admin, { offer: { price: "120" } });
  const combo = await createCombo([included, upgrade]);
  const upgradeOnly = await createCombo([upgrade]);
  await openCounterMenu(page);

  await expect(menuCard(page, combo.name)).toContainText(
    priceFrom.replace("{price}", "$200"),
  );
  await expect(menuCard(page, upgradeOnly.name)).toContainText("$230");
  await expect(menuCard(page, upgradeOnly.name)).not.toContainText(
    priceFrom.replace("{price}", "$230"),
  );

  const comboDialog = await openMenuItem(page, combo.name);
  await comboDialog
    .getByRole("radio", { name: new RegExp(`^${upgrade.name}`) })
    .check();
  await expect(comboDialog.getByText("$230", { exact: true })).toBeVisible();
});

test("hides a set only when a group has nothing left without the allergen", async ({
  page,
}) => {
  const milk = await createMenuItem(admin, { offer: { price: "90" } });
  await addIngredient(admin, milk.menuItemId, {
    allergens: ["Milk"],
    containsMilk: true,
    labelsConfirmed: true,
  });
  const milkFree = await createMenuItem(admin, { offer: { price: "90" } });
  const mixed = await createCombo([milk, milkFree]);
  const milkOnly = await createCombo([milk]);
  for (const { menuItemId } of [milkFree, mixed, milkOnly])
    await addIngredient(admin, menuItemId, { labelsConfirmed: true });
  await openCounterMenu(page);
  for (const { name } of [mixed, milkOnly])
    await expect(menuCard(page, name)).toBeVisible();

  const option = page.getByRole("checkbox", {
    name: labels.allergens.options.Milk,
  });
  await clickUntilVisible(
    page.getByRole("button", { name: allergenFilter.label }),
    option,
  );
  await option.click();
  await page.keyboard.press("Escape");

  await expect(menuCard(page, milkFree.name)).toContainText(
    allergenFilter.free,
  );
  await page
    .getByRole("button", { name: allergenFilter.show.split("{count}")[0] })
    .click();
  await expect(menuCard(page, mixed.name)).toContainText(
    allergenFilter.askStaff,
  );
  await expect(menuCard(page, milkOnly.name)).toBeHidden();
});
