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
  const uncheckedMilkDialog = await openMenuItem(page, uncheckedMilk);
  await expect(
    uncheckedMilkDialog.getByText(
      labels.incompleteKnown.replace(
        "{allergens}",
        labels.allergens.options.Milk,
      ),
    ),
  ).toBeVisible();

  await openCounterMenu(page);
  for (const name of [milk, peanut, unchecked, uncheckedMilk])
    await expect(menuCard(page, name)).toBeVisible();
  const option = page.getByRole("checkbox", {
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
  const clearOption = page.getByRole("button", {
    name: allergenFilter.clear,
  });
  await openFilter();
  await expect(clearOption).toBeDisabled();
  await option.click();
  await clearOption.click();
  await expect(option).not.toBeChecked();
  await expect(clearOption).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(menuCard(page, milk)).toBeVisible();

  await openFilter();
  await option.click();
  await page.keyboard.press("Escape");

  await expect(menuCard(page, milk)).toBeHidden();
  await expect(menuCard(page, uncheckedMilk)).toBeHidden();
  await expect(menuCard(page, unchecked)).toBeHidden();
  await expect(menuCard(page, peanut)).toContainText(allergenFilter.free);

  await expect(page.getByText(allergenFilter.notice)).toHaveCount(1);
  await page
    .getByRole("button", { name: allergenFilter.show.split("{count}")[0] })
    .click();
  await expect(menuCard(page, unchecked)).toContainText(
    allergenFilter.askStaff,
  );
  await expect(menuCard(page, milk)).toBeHidden();
  await expect(menuCard(page, uncheckedMilk)).toBeHidden();
  const dialog = await openMenuItem(page, unchecked);
  await expect(dialog.getByText(labels.incomplete)).toBeVisible();
  await expect(dialog.getByText(allergenFilter.unconfirmedItem)).toHaveCount(0);
  await dialog
    .getByRole("button", { name: dialogMessages.close })
    .last()
    .click();
  await expect(dialog).toBeHidden();

  await page
    .getByRole("button", { name: allergenFilter.hide.split("{count}")[0] })
    .click();
  await expect(menuCard(page, unchecked)).toBeHidden();

  const search = page.getByPlaceholder(
    order.mode.storeSlug.tableNumber.search.placeholder,
  );
  await search.fill(peanut);
  await expect(menuCard(page, peanut)).toBeVisible();
  await expect(
    page.getByRole("button", { name: allergenFilter.show.split("{count}")[0] }),
  ).toBeHidden();
  await search.fill(unchecked);
  await expect(page.getByText(allergenFilter.noneFree)).toBeVisible();
  await expect(
    page.getByRole("button", { name: allergenFilter.show.split("{count}")[0] }),
  ).toBeVisible();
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

  const option = page.getByRole("checkbox", {
    name: labels.allergens.options.Milk,
  });
  await clickUntilVisible(
    page.getByRole("button", { name: allergenFilter.label }),
    option,
  );
  await option.click();
  await page.keyboard.press("Escape");

  await expect(menuCard(page, free)).toContainText(allergenFilter.free);
  await page
    .getByRole("button", { name: allergenFilter.show.split("{count}")[0] })
    .click();
  for (const name of [milkOption, uncheckedOption, optionWithoutRecipe])
    await expect(menuCard(page, name)).toContainText(allergenFilter.askStaff);
  const dialog = await openMenuItem(page, milkOption);
  await expect(dialog.getByText(allergenFilter.unconfirmedItem)).toBeVisible();
});

test("marks add-ons by whether they contain a chosen allergen", async ({
  page,
}) => {
  const milk = await createMenuItem(admin, { offer: { price: "50" } });
  const unchecked = await createMenuItem(admin, { offer: { price: "50" } });
  const main = await createMenuItem(admin, {
    addOns: [milk, unchecked].map(({ catalogItemId }) => ({
      catalogItemId,
      price: "30",
    })),
    offer: { price: "100" },
  });
  await addIngredient(admin, milk.menuItemId, {
    allergens: ["Milk"],
    containsMilk: true,
    labelsConfirmed: true,
  });
  await addIngredient(admin, unchecked.menuItemId, {});
  await addIngredient(admin, main.menuItemId, { labelsConfirmed: true });
  await openCounterMenu(page);

  const option = page.getByRole("checkbox", {
    name: labels.allergens.options.Milk,
  });
  await clickUntilVisible(
    page.getByRole("button", { name: allergenFilter.label }),
    option,
  );
  await option.click();
  await page.keyboard.press("Escape");

  await expect(menuCard(page, main.name)).toContainText(allergenFilter.free);
  const dialog = await openMenuItem(page, main.name);
  await expect(
    dialog.getByRole("checkbox", {
      name: new RegExp(`^${milk.name}.*${allergenFilter.contains}`),
    }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("checkbox", {
      name: new RegExp(`^${unchecked.name}.*${allergenFilter.askStaff}`),
    }),
  ).toBeVisible();
});
