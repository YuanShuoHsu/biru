import { type Page, expect, test } from "@playwright/test";

import common from "../messages/zh-TW/common.json";
import dialog from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";

import { MENU_PATH } from "./fixtures";
import {
  type Admin,
  addToCart,
  createMenuItem,
  newAdmin,
  openMenuItem,
} from "./menuItems";

const { comboSuggestion } = order.cart;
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

const createSet = async () => {
  const main = await createMenuItem(admin, {
    modifiers: [{ displayName: "Mild" }, { displayName: "Spicy" }],
    offer: { price: "160" },
  });
  const drink = await createMenuItem(admin, { offer: { price: "90" } });
  const combo = await createMenuItem(admin, { offer: { price: "229" } });
  for (const [{ catalogItemId }, includedPrice] of [
    [drink, "90"],
    [main, "160"],
  ] as const)
    await admin.send(
      "post",
      `/catalog-items/${combo.catalogItemId}/combo-groups`,
      {
        choices: [{ catalogItemId }],
        displayName: localized("E2E group"),
        includedPrice,
      },
    );

  return { combo, drink, main };
};

const addSpicyMain = async (page: Page, name: string) => {
  const mainDialog = await openMenuItem(page, name);
  await mainDialog.getByRole("checkbox", { name: /^Spicy/ }).check();
  await addToCart(page, name);
};

const cartRegion = (page: Page, amount: number) =>
  page.getByRole("region", {
    name: new RegExp(`^${common.subtotal}.*\\D${amount}$`),
  });

const addSingles = async (page: Page) => {
  const { combo, drink, main } = await createSet();
  await page.goto(MENU_PATH);
  await addSpicyMain(page, main.name);
  await openMenuItem(page, drink.name);
  await addToCart(page, drink.name);

  return combo;
};

const comboSuggestionAlert = (page: Page, name: string) =>
  page.getByRole("alert").filter({
    hasText: comboSuggestion.saving
      .replace("{name}", name)
      .replace("{amount}", "TWD 21"),
  });

test("turns single items in the cart into a cheaper set", async ({ page }) => {
  const combo = await addSingles(page);
  const suggestion = comboSuggestionAlert(page, combo.name);
  await page.goto(`${MENU_PATH}/checkout`);
  await expect(suggestion).toBeVisible();

  await page.goto(`${MENU_PATH}/cart`);
  await expect(cartRegion(page, 250)).toBeVisible();

  await suggestion.getByRole("button", { name: comboSuggestion.apply }).click();
  await expect(
    page.getByRole("region", { name: new RegExp(`^${common.subtotal}`) }),
  ).toContainText(combo.name);
  await expect(cartRegion(page, 229)).toContainText("Spicy");
  await expect(suggestion).toBeHidden();
});

test("suggests the cheaper set again at checkout", async ({ page }) => {
  const combo = await addSingles(page);
  const suggestion = comboSuggestionAlert(page, combo.name);
  await page.goto(`${MENU_PATH}/checkout`);

  await suggestion.getByRole("button", { name: comboSuggestion.apply }).click();
  await expect(
    page.getByRole("button", { name: new RegExp(`^${common.subtotal}`) }),
  ).toContainText("TWD 229");
  await expect(suggestion).toBeHidden();
});

test("upgrades a main that is already in the cart", async ({ page }) => {
  const { combo, drink, main } = await createSet();
  await page.goto(MENU_PATH);
  await addSpicyMain(page, main.name);

  await page.goto(`${MENU_PATH}/cart`);
  await page
    .getByRole("alert")
    .filter({
      hasText: comboSuggestion.upgrade
        .replace("{name}", main.name)
        .replace("{price}", "TWD 69"),
    })
    .getByRole("button", { name: comboUpgrade.label })
    .click();
  await page
    .getByRole("dialog", { name: main.name })
    .getByRole("list", { name: comboUpgrade.label })
    .getByRole("button", { name: new RegExp(`^${combo.name}`) })
    .click();

  const comboDialog = page.getByRole("dialog", { name: combo.name });
  await comboDialog
    .getByRole("radio", { name: new RegExp(`^${drink.name}`) })
    .check();
  await comboDialog.getByRole("button", { name: dialog.updateCart }).click();
  await expect(cartRegion(page, 229)).toContainText("Spicy");
  await expect(cartRegion(page, 229)).toContainText(combo.name);
});

for (const round of [1, 2, 3, 4, 5, 6])
  test(`diagnoses the tap on the suggestion ${round}`, async ({
    browserName,
    page,
  }) => {
    test.skip(browserName !== "webkit");

    await page.addInitScript(() => {
      const logs: string[] = [];
      Object.assign(window, { tapLogs: logs });
      const log = (text: string) =>
        logs.push(`${Math.round(performance.now())} ${text}`);
      const cart = () =>
        `${Object.values(
          (
            JSON.parse(localStorage.getItem("biru-cart") ?? "{}") as {
              state?: { carts?: Record<string, object> };
            }
          ).state?.carts ?? {},
        )
          .map((items) => Object.keys(items).length)
          .join()} lines`;
      for (const type of [
        "pointerdown",
        "mousedown",
        "mouseup",
        "pointerup",
        "pointercancel",
        "click",
      ])
        window.addEventListener(
          type,
          (event) => {
            const { tagName, textContent } = event.target as HTMLElement;
            log(
              `${type} ${tagName} ${textContent?.slice(0, 40)} trusted=${event.isTrusted} ${cart()}`,
            );
            setTimeout(() => log(`after ${type} ${cart()}`), 0);
          },
          true,
        );
      window.addEventListener("storage", ({ key }) =>
        log(`storage ${key} ${cart()}`),
      );
      window.addEventListener("scroll", () => log(`scroll ${window.scrollY}`));
      let last = "";
      const watch = () => {
        const button = [...document.querySelectorAll("[role=alert] button")].at(
          -1,
        );
        const now = button
          ? `${Math.round(button.getBoundingClientRect().top)} props=${Object.keys(button).some((key) => key.startsWith("__reactProps"))}`
          : "none";
        if (now !== last) log(`button ${now} ${cart()}`);
        last = now;
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    });

    const combo = await addSingles(page);
    const suggestion = comboSuggestionAlert(page, combo.name);
    await page.goto(`${MENU_PATH}/checkout`);
    await expect(suggestion).toBeVisible();
    await page.goto(`${MENU_PATH}/cart`);
    await expect(cartRegion(page, 250)).toBeVisible();
    await suggestion
      .getByRole("button", { name: comboSuggestion.apply })
      .click();
    await page.waitForTimeout(3_000);

    const logs = await page.evaluate(
      () => (window as unknown as { tapLogs: string[] }).tapLogs,
    );
    expect(await suggestion.count(), logs.join("\n")).toBe(0);
  });
