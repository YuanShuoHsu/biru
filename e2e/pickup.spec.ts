import { expect, test } from "@playwright/test";

import appBarEn from "../messages/en/appBar.json";
import appBar from "../messages/zh-TW/appBar.json";
import auth from "../messages/zh-TW/auth.json";
import common from "../messages/zh-TW/common.json";
import home from "../messages/zh-TW/home.json";
import order from "../messages/zh-TW/order.json";

import validation from "../messages/zh-TW/validation.json";
import type { OrderMenu } from "../types/menus";

import {
  API_URL,
  MENU_PATH,
  OWNER_STATE,
  STORE,
  addLatteWithOatMilk,
  clickUntilVisible,
} from "./fixtures";
import { createMenuItem, newAdmin } from "./menuItems";

const { S3_PUBLIC_URL } = process.env;

test("lists the stores on the home page", async ({ page }) => {
  await page.goto("/zh-TW");

  await expect(
    page.getByRole("heading", { name: STORE.name, level: 3 }),
  ).toBeVisible();
});

test("opens a store's pickup menu from the home page", async ({ page }) => {
  await page.goto("/zh-TW");

  await page
    .getByRole("link", { name: home.stores.pickup, exact: true })
    .click();

  await page.waitForURL(MENU_PATH);
  await expect(page.getByRole("tab", { name: "Coffee" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Latte/ }).last(),
  ).toBeVisible();
});

test("shows signature items on the home page and opens the menu from them", async ({
  page,
  playwright,
}) => {
  test.skip(!S3_PUBLIC_URL, "needs the storage biru-api accepts images from");
  test.slow();

  const admin = await newAdmin(playwright);
  await createMenuItem(admin, {
    fields: { image: `${S3_PUBLIC_URL}/catalogItem/${"0".repeat(16)}.png` },
    offer: { price: "100" },
  });
  await admin.dispose();

  const section = page.locator("section").filter({
    has: page.getByRole("link", { name: home.signatureItems.viewMenu }),
  });
  // 首頁的品項有快取，剛上架的要等快取更新
  await expect(async () => {
    await page.goto("/zh-TW");
    await expect(section).toBeVisible({ timeout: 1_000 });
  }).toPass({ intervals: [5_000], timeout: 150_000 });

  const names = section.getByRole("heading", { level: 3 });
  expect(await names.count()).toBeLessThanOrEqual(4);
  await names.first().click();
  await page.waitForURL(MENU_PATH);
});

test("adds a customized item to the cart", async ({ page }) => {
  await addLatteWithOatMilk(page);

  await page.getByRole("link", { name: order.cart.view }).click();

  await page.waitForURL(`${MENU_PATH}/cart`);
  await expect(
    page
      .getByRole("region", { name: new RegExp(`^${common.total}.*135$`) })
      .getByText("Oat milk"),
  ).toBeVisible();
});

test("shows the checkout form without placing the order", async ({ page }) => {
  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/cart`);

  await page.getByRole("button", { name: order.cart.next }).click();

  await page.waitForURL(`${MENU_PATH}/checkout`);
  await expect(
    page.getByRole("heading", { name: order.checkout.title }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: order.checkout.placeOrder }),
  ).toBeVisible();
  // 取餐時間和付款方式都不預先選，不能用的現金也留在第一個
  const pickupTime = page.getByRole("group", {
    name: order.checkout.pickupTime.label,
  });
  const year = pickupTime.getByRole("spinbutton").first();
  await expect(year).toHaveText("YYYY");
  await page.getByRole("button", { name: order.checkout.placeOrder }).click();
  await expect(
    page.getByText(validation.pickupTime.notSelected, { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: new RegExp(`^${order.checkout.pickupTime.earliest.split("{")[0]}`),
    })
    .click();
  await expect(year).toHaveText(/^\d{4}$/);
  await expect(
    page.getByText(validation.pickupTime.notSelected, { exact: true }),
  ).toBeHidden();
  await expect(
    page
      .getByRole("radiogroup", { name: order.checkout.paymentMethod })
      .getByRole("radio")
      .first(),
  ).toHaveAccessibleName(new RegExp(`^${order.checkout.payment.Cash}`));
});

test("recalculates the cart when the quantity changes", async ({ page }) => {
  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/cart`);

  const cart = page.getByRole("region", {
    name: new RegExp(`^${common.total}.*270$`),
  });
  const increase = page.getByRole("button", { name: common.increase });
  await expect(cart).toBeHidden();
  await increase.click();

  await expect(cart).toBeVisible();
});

test("doesn't take the order while the cart can't be priced", async ({
  page,
}) => {
  await addLatteWithOatMilk(page);
  await page.route("**/orders/quote", (route) => route.abort());
  await page.goto(`${MENU_PATH}/checkout`);

  await expect(
    page.getByRole("button", {
      name: new RegExp(`^${common.total}.*–$`),
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: order.checkout.placeOrder }),
  ).toBeDisabled();
});

test("applies only the coupon code the customer picks or types", async ({
  page,
}) => {
  await addLatteWithOatMilk(page);
  await page.route("**/coupons/available?*", (route) =>
    route.fulfill({
      json: [
        {
          code: "SAVE10",
          discountCurrency: "TWD",
          discountType: "fixed",
          discountValue: "10",
          expiresAt: null,
          id: "save10",
          isActive: true,
          scope: "order",
          userCouponId: null,
        },
      ],
    }),
  );
  await page.route("**/coupons/validate", (route) =>
    route.fulfill({
      json: { code: "SAVE", discount: "5", subtotal: "135", total: "130" },
      status: 201,
    }),
  );
  await page.goto(`${MENU_PATH}/checkout`);

  const { label } = order.checkout.coupon;
  const coupon = page.getByRole("combobox", { name: new RegExp(`^${label}`) });
  await clickUntilVisible(coupon, page.getByRole("option", { name: "SAVE10" }));
  await page.getByRole("heading", { name: order.checkout.title }).click();
  await expect(page.getByRole("option")).toBeHidden();
  await expect(coupon).toHaveValue("");

  await coupon.fill("SAVE");
  const [validated] = await Promise.all([
    page.waitForResponse("**/coupons/validate"),
    coupon.press("Enter"),
  ]);
  expect(validated.request().postDataJSON()).toMatchObject({ code: "SAVE" });
  await expect(coupon).toHaveValue("SAVE");
  await expect(
    page.getByRole("button", { name: order.checkout.placeOrder }),
  ).toBeEnabled();
  await coupon.press("Enter");
  await coupon.press("Enter");
  await expect(
    page.getByRole("textbox", { name: order.checkout.customer.name.label }),
  ).toHaveAttribute("aria-invalid", "false");
});

test("sends the member to LINE to verify a new customer offer", async ({
  page,
}) => {
  await addLatteWithOatMilk(page);
  await page.route("**/coupons/available?*", (route) =>
    route.fulfill({
      json: [
        {
          code: "WELCOME",
          discountCurrency: "TWD",
          discountType: "fixed",
          discountValue: "20",
          expiresAt: null,
          id: "welcome",
          isActive: true,
          newCustomerOnly: true,
          scope: "order",
          userCouponId: null,
          verificationRequired: true,
        },
      ],
    }),
  );
  await page.route("**/api/auth/link-social", (route) =>
    route.fulfill({ json: { redirect: false } }),
  );
  await page.goto(`${MENU_PATH}/checkout`);

  const { lineVerification } = auth;
  const { label } = order.checkout.coupon;
  await clickUntilVisible(
    page.getByRole("combobox", { name: new RegExp(`^${label}`) }),
    page.getByRole("option", { name: lineVerification.required }),
  );
  await page.getByRole("heading", { name: order.checkout.title }).click();
  await page.getByRole("button", { name: lineVerification.use }).click();

  const dialog = page.getByRole("dialog", { name: lineVerification.title });
  await expect(dialog).toContainText(lineVerification.description);
  const [linked] = await Promise.all([
    page.waitForRequest("**/api/auth/link-social"),
    dialog.getByRole("button", { name: lineVerification.confirm }).click(),
  ]);
  const { callbackURL, provider } = linked.postDataJSON();
  expect(provider).toBe("line");
  expect(callbackURL).toContain(`${MENU_PATH}/checkout`);

  // 提示 5 秒後會自己消失，goto 等圖片載完才回來可能就看不到了，所以先開始等
  await Promise.all([
    page.getByText(lineVerification.success).waitFor(),
    page.goto(callbackURL),
  ]);
});

test("offers to remove an item the store just took off the menu", async ({
  page,
}) => {
  const message = "Latte is no longer available";
  await addLatteWithOatMilk(page);
  await page.route("**/orders/quote", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            amount: null,
            unavailable: { code: "menuItemUnavailable", message },
            unitPrice: null,
          },
        ],
        subtotal: "0.00",
        total: "0.00",
      },
      status: 201,
    }),
  );
  await page.goto(MENU_PATH);
  const cartLink = page.getByRole("link", { name: order.cart.view });
  await expect(cartLink).toHaveAccessibleDescription(
    order.cart.hasInvalidItems,
  );
  const cartButton = page.getByRole("button", {
    name: appBar.cart,
    exact: true,
  });
  await expect(cartButton).toHaveAccessibleDescription(
    order.cart.hasInvalidItems,
  );
  await expect(
    page.getByRole("tab", { name: "Coffee" }),
  ).toHaveAccessibleDescription(order.cart.hasInvalidItems);
  await expect(
    page.getByRole("button", { name: /^Latte/ }).last(),
  ).toHaveAccessibleDescription(order.cart.hasInvalidItems);
  await expect(
    page.getByRole("button", { name: /^Americano/ }).last(),
  ).not.toHaveAccessibleDescription(order.cart.hasInvalidItems);
  await cartLink.click();
  await page.waitForURL(`${MENU_PATH}/cart`);

  await expect(
    page.getByRole("button", { name: order.cart.next }),
  ).toBeDisabled();
  await page
    .getByRole("listitem")
    .filter({ hasText: message })
    .getByRole("button", { name: common.delete })
    .click();
  await expect(page.getByText(common.empty).visible().first()).toBeVisible();
  await expect(cartButton).not.toHaveAccessibleDescription(
    order.cart.hasInvalidItems,
  );
});

test("refreshes the cart amount when the store updates its menu", async ({
  baseURL,
  page,
  playwright,
}) => {
  const owner = await playwright.request.newContext({
    extraHTTPHeaders: { origin: String(baseURL) },
    storageState: OWNER_STATE,
  });
  const organization = await owner.get(
    `${API_URL}/api/organizations/${STORE.slug}`,
  );
  const { id } = (await organization.json()) as { id: string };
  const menu = await owner.get(
    `${API_URL}/api/organizations/${id}/order-menu?lang=en`,
  );
  const { sections } = (await menu.json()) as OrderMenu;
  const latte = sections
    .flatMap(({ menuItems }) => menuItems)
    .find(({ name }) => name === "Latte");

  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/cart`);
  await expect(
    page.getByRole("region", {
      name: new RegExp(`^${common.total}.*135$`),
    }),
  ).toBeVisible();

  await page.route("**/orders/quote", (route) =>
    route.fulfill({
      json: {
        items: [{ amount: "150.00", unavailable: null, unitPrice: "150.00" }],
        subtotal: "150.00",
        total: "150.00",
      },
      status: 201,
    }),
  );
  // 加入門市房間前的推播收不到，所以重送到金額更新為止
  await expect(async () => {
    const updated = await owner.patch(
      `${API_URL}/api/offers/${latte?.offers[0].id}/availability`,
      { data: { availability: "InStock" } },
    );
    expect(updated.ok()).toBe(true);
    await expect(
      page.getByRole("region", {
        name: new RegExp(`^${common.total}.*150$`),
      }),
    ).toBeVisible({ timeout: 2_000 });
  }).toPass();

  await owner.dispose();
});

test("shows the not found page for an unknown store", async ({ page }) => {
  await page.goto("/zh-TW/order/pickup/no-such-store");

  await expect(
    page.getByRole("heading", { name: common.notFound.title }),
  ).toBeVisible();
});

test("stays on the same page when switching the language", async ({ page }) => {
  await page.goto(MENU_PATH);

  await clickUntilVisible(
    page.getByRole("button", { name: appBar.languageSwitcher }),
    page.getByRole("menu"),
  );
  await page.getByRole("menuitem", { name: "English" }).click();

  await page.waitForURL(`/en/order/pickup/${STORE.slug}`);
  await expect(
    page.getByRole("button", { name: appBarEn.languageSwitcher }),
  ).toBeVisible();
});

// 種子資料的品項沒有食譜，推算不出標示
test("tells customers an item's labels aren't available yet", async ({
  page,
}) => {
  await page.goto(MENU_PATH);

  const itemDialog = page.getByRole("dialog", { name: "Latte" });
  await clickUntilVisible(
    page.getByRole("button", { name: /^Latte/ }).last(),
    itemDialog,
  );
  await expect(
    itemDialog.getByText(order.menuItem.labels.underivable),
  ).toBeVisible();
});

test("sets items without labels aside when excluding an allergen", async ({
  page,
}) => {
  await page.goto(MENU_PATH);

  await clickUntilVisible(
    page.getByRole("button", {
      name: order.mode.storeSlug.tableNumber.allergenFilter.label,
    }),
    page.getByRole("dialog"),
  );
  await page
    .getByRole("checkbox", {
      name: order.menuItem.labels.allergens.options.Egg,
    })
    .click();
  await page.keyboard.press("Escape");

  const latte = page.getByRole("button", { name: /^Latte/ }).last();
  await expect(latte).toHaveCount(0);
  await page
    .getByRole("button", {
      name: order.mode.storeSlug.tableNumber.allergenFilter.show.split(
        "{count}",
      )[0],
    })
    .click();
  await expect(latte).toContainText(
    order.mode.storeSlug.tableNumber.allergenFilter.askStaff,
  );
});
