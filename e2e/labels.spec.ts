import { type Page, expect, test } from "@playwright/test";

import dialogMessages from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";

import { COUNTER_PATH, clickUntilVisible, scanOrderQr } from "./fixtures";
import {
  type Admin,
  addIngredient,
  createMenuItem,
  menuCard,
  newAdmin,
  openMenuItem,
} from "./menuItems";

const { labels } = order.menuItem;
const { allergenFilter } = order.mode.storeSlug.tableNumber;

let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await newAdmin(playwright);
});

test.afterAll(() => admin.dispose());

const createLabelledItem = async (ingredient: object) => {
  const { menuItemId, name } = await createMenuItem(admin, {
    offer: { price: "100" },
  });
  await addIngredient(admin, menuItemId, ingredient);

  return name;
};

const openCounterMenu = async (page: Page) => {
  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
};

test("shows allergens, meat origins and vegetarian labels before ordering", async ({
  page,
}) => {
  const burger = await createLabelledItem({
    allergens: ["Milk", "Gluten"],
    animalOrigins: { beef: ["AU"] },
    containsMeat: true,
    containsMilk: true,
    labelsConfirmed: true,
  });
  const salad = await createLabelledItem({ labelsConfirmed: true });
  await openCounterMenu(page);

  const burgerDialog = await openMenuItem(page, burger);
  await expect(
    burgerDialog.getByText(new RegExp(`^${labels.allergens.label}`)),
  ).toContainText(labels.allergens.options.Milk);
  await expect(
    burgerDialog.getByText(new RegExp(`^${labels.allergens.label}`)),
  ).toContainText(labels.allergens.options.Gluten);
  await expect(
    burgerDialog.getByText(new RegExp(`^${labels.origins.beef}.*澳洲`)),
  ).toBeVisible();
  await expect(
    burgerDialog.getByText(labels.vegetarianCategory.Vegan),
  ).toHaveCount(0);
  await expect(burgerDialog.getByText(labels.incomplete)).toHaveCount(0);

  await openCounterMenu(page);
  const saladDialog = await openMenuItem(page, salad);
  await expect(
    saladDialog.getByText(labels.vegetarianCategory.Vegan),
  ).toBeVisible();
  await expect(
    saladDialog.getByText(new RegExp(`^${labels.allergens.label}`)),
  ).toHaveCount(0);
});

test("hides items with a chosen allergen and marks the ones free of it", async ({
  page,
}) => {
  const milk = await createLabelledItem({
    allergens: ["Milk"],
    containsMilk: true,
    labelsConfirmed: true,
  });
  const peanut = await createLabelledItem({
    allergens: ["Peanut"],
    labelsConfirmed: true,
  });
  const unchecked = await createLabelledItem({});
  const uncheckedMilk = await createLabelledItem({ allergens: ["Milk"] });
  await openCounterMenu(page);
  const uncheckedDialog = await openMenuItem(page, unchecked);
  await expect(uncheckedDialog.getByText(labels.incomplete)).toBeVisible();

  await openCounterMenu(page);
  for (const name of [milk, peanut, unchecked, uncheckedMilk])
    await expect(menuCard(page, name)).toBeVisible();
  const option = page.getByRole("menuitem", {
    name: labels.allergens.options.Milk,
  });
  const openFilter = () =>
    expect(async () => {
      if (!(await option.isVisible()))
        await page
          .getByRole("button", { name: allergenFilter.label })
          .click({ timeout: 1_000 });
      await expect(option).toBeVisible({ timeout: 1_000 });
    }).toPass();
  const clearOption = page.getByRole("menuitem", {
    name: allergenFilter.clear,
  });
  await openFilter();
  await expect(clearOption).toBeDisabled();
  await option.click();
  await clearOption.click();
  await expect(option).toBeHidden();
  await expect(menuCard(page, milk)).toBeVisible();

  await openFilter();
  await option.click();
  await page.keyboard.press("Escape");

  await expect(page.getByText(allergenFilter.unconfirmed)).toBeVisible();
  await expect(menuCard(page, milk)).toBeHidden();
  await expect(menuCard(page, uncheckedMilk)).toBeHidden();
  await expect(menuCard(page, peanut)).toContainText(allergenFilter.free);
  await expect(menuCard(page, unchecked)).toBeVisible();
  await expect(menuCard(page, unchecked)).not.toContainText(
    allergenFilter.free,
  );
  const dialog = await openMenuItem(page, unchecked);
  await expect(dialog).toContainText(
    allergenFilter.mayContain.replace(
      "{allergens}",
      labels.allergens.options.Milk,
    ),
  );
  await expect(dialog.getByText(labels.incomplete)).toHaveCount(0);
  await dialog
    .getByRole("button", { name: dialogMessages.close })
    .last()
    .click();
  await expect(dialog).toBeHidden();

  const search = page.getByPlaceholder(
    order.mode.storeSlug.tableNumber.search.placeholder,
  );
  await search.fill(peanut);
  await expect(menuCard(page, peanut)).toBeVisible();
  await expect(page.getByText(allergenFilter.unconfirmed)).toBeHidden();
  await search.fill(milk);
  await expect(
    page.getByText(order.mode.storeSlug.tableNumber.search.noResults),
  ).toBeVisible();
  await expect(page.getByRole("tablist")).toHaveCount(0);

  await page.getByRole("button", { name: allergenFilter.clear }).click();
  await expect(menuCard(page, milk)).toBeVisible();
});

test("marks an item free of an allergen only when all its options are", async ({
  page,
}) => {
  const createItemWithOption = async (option?: object) => {
    const { menuItemId, modifierIds, name } = await createMenuItem(admin, {
      modifiers: [{ displayName: "E2E option" }],
      offer: { price: "100" },
    });
    await addIngredient(admin, menuItemId, { labelsConfirmed: true });
    if (option)
      await addIngredient(
        admin,
        { modifierId: modifierIds.get("E2E option")! },
        option,
      );

    return name;
  };
  const free = await createItemWithOption({ labelsConfirmed: true });
  const milkOption = await createItemWithOption({
    allergens: ["Milk"],
    containsMilk: true,
    labelsConfirmed: true,
  });
  const uncheckedOption = await createItemWithOption({});
  const optionWithoutRecipe = await createItemWithOption();
  await openCounterMenu(page);

  const option = page.getByRole("menuitem", {
    name: labels.allergens.options.Milk,
  });
  await clickUntilVisible(
    page.getByRole("button", { name: allergenFilter.label }),
    option,
  );
  await option.click();
  await page.keyboard.press("Escape");

  await expect(menuCard(page, free)).toContainText(allergenFilter.free);
  for (const name of [milkOption, uncheckedOption, optionWithoutRecipe]) {
    await expect(menuCard(page, name)).toBeVisible();
    await expect(menuCard(page, name)).not.toContainText(allergenFilter.free);
  }
});
