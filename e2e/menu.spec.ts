import { type Page, expect, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import common from "../messages/zh-TW/common.json";
import dialogMessages from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";
import validation from "../messages/zh-TW/validation.json";

import {
  API_URL,
  COUNTER_PATH,
  CUSTOMER_STATE,
  MENU_PATH,
  STORE,
  addLatteWithOatMilk,
  enterDineIn,
  fillCashCheckout,
  infoRow,
  placeOrder,
  scanOrderQr,
  scrollBy,
} from "./fixtures";
import {
  type Admin,
  addToCart,
  createMenuItem,
  menuCard,
  newAdmin,
  openMenuItem,
} from "./menuItems";

const { menuItem } = order;
const { eligibleQuantity } = menuItem;
const menuPage = order.mode.storeSlug.tableNumber;

let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await newAdmin(playwright);
});

test.afterAll(() => admin.dispose());

const openCounterMenu = async (page: Page) => {
  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
};

const orderAtCounter = async (page: Page) => {
  await page.goto(`${COUNTER_PATH}/checkout`);
  await fillCashCheckout(page);

  return placeOrder(page, COUNTER_PATH);
};

// 付現訂單開始製作後才算賣出
const sellAtCounter = async (page: Page, names: string[]) => {
  await openCounterMenu(page);
  for (const name of names) {
    await openMenuItem(page, name);
    await addToCart(page, name);
  }
  const { id } = await orderAtCounter(page);
  await admin.send(
    "patch",
    `/organizations/${STORE.slug}/orders/transitions/OrderProcessing`,
    { orderIds: [id] },
  );
  await page.goto(COUNTER_PATH);
};

const expectOrderTotal = (page: Page, total: number) =>
  expect(infoRow(page, order.complete.cashDue.amount).last()).toContainText(
    `$${total}`,
  );

const cartWithSubtotal = (page: Page, subtotal: number) =>
  page.getByRole("region", {
    name: new RegExp(`^${common.total}.*\\D${subtotal}$`),
  });

test("charges the add-on price for an item added to another one", async ({
  page,
}) => {
  const addOn = await createMenuItem(admin, { offer: { price: "50" } });
  const { name } = await createMenuItem(admin, {
    addOns: [{ catalogItemId: addOn.catalogItemId, price: "30" }],
    offer: { price: "100" },
  });
  await openCounterMenu(page);

  const itemDialog = await openMenuItem(page, name);
  await itemDialog
    .getByRole("checkbox", { name: new RegExp(`^${addOn.name}`) })
    .check();
  await expect(itemDialog.getByText("$130", { exact: true })).toBeVisible();
  await addToCart(page, name);
  await orderAtCounter(page);

  await expectOrderTotal(page, 130);
});

test("takes 5 off for a customer's own cup", async ({ page }) => {
  const { name } = await createMenuItem(admin, {
    modifiers: [
      { displayName: "Own cup", customerProvidedCup: true },
      { displayName: "Shop cup" },
    ],
    offer: { price: "100" },
  });
  await openCounterMenu(page);

  const itemDialog = await openMenuItem(page, name);
  await itemDialog.getByRole("checkbox", { name: /^Own cup/ }).check();
  await addToCart(page, name);
  await orderAtCounter(page);

  await expectOrderTotal(page, 95);
  await expect(page.getByText(order.ownCupNotice).visible()).toBeVisible();
});

test("stops at the purchase limit", async ({ page }) => {
  const { name } = await createMenuItem(admin, {
    offer: { price: "100", dailyLimit: 5, eligibleQuantity: { maxValue: 2 } },
  });
  await openCounterMenu(page);

  const itemDialog = await openMenuItem(page, name);
  const increase = itemDialog.getByRole("button", { name: common.increase });
  await increase.click();
  await expect(
    itemDialog.getByText(eligibleQuantity.left.replace("{quantity}", "2")),
  ).toBeVisible();
  await expect(increase).toBeDisabled();
  await addToCart(page, name);

  await openMenuItem(page, name);
  await expect(itemDialog.getByText(eligibleQuantity.reached)).toBeVisible();
  await expect(increase).toBeDisabled();
});

test("stops at the remaining stock", async ({ page }) => {
  const { name } = await createMenuItem(admin, {
    offer: { price: "100", inventoryLevel: { value: 1 } },
  });
  await openCounterMenu(page);

  const itemDialog = await openMenuItem(page, name);

  await expect(
    itemDialog.getByText(
      dialogMessages.maxStock
        .replace("{label}", name)
        .replace("{quantity}", "1"),
    ),
  ).toBeVisible();
  await expect(
    itemDialog.getByRole("button", { name: common.increase }),
  ).toBeDisabled();
});

test("marks an item as sold out while the menu is open", async ({ page }) => {
  const { name, offerId } = await createMenuItem(admin, {
    offer: { price: "100" },
  });
  await openCounterMenu(page);
  const soldOut = menuCard(page, name).getByRole("button", {
    name: common.soldOut,
  });
  await expect(menuCard(page, name)).toBeVisible();
  await expect(soldOut).toBeHidden();

  // 加入門市房間前的推播收不到，所以重送到畫面更新為止
  await expect(async () => {
    await admin.send("patch", `/offers/${offerId}/availability`, {
      availability: "SoldOut",
    });
    await expect(soldOut).toBeVisible({ timeout: 2_000 });
  }).toPass();
});

test("doesn't sell an item outside its serving hours", async ({ page }) => {
  // 三天後的星期，跨過半夜也不會變成今天
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Taipei",
    weekday: "short",
  })
    .format(Date.now() + 3 * 24 * 60 * 60 * 1000)
    .slice(0, 2);
  const { name } = await createMenuItem(admin, {
    offer: { price: "100", availableHours: `${day} 09:00-10:00` },
  });
  await openCounterMenu(page);

  await expect(
    menuCard(page, name).getByRole("button", {
      name: menuItem.outsideAvailableHours,
    }),
  ).toBeVisible();
});

test("shows the drink labels of each cup size", async ({ page }) => {
  const { caffeineLevels, labels } = menuItem;
  const { name } = await createMenuItem(admin, {
    fields: {
      drinkFacts: [
        {
          caffeineMaxMg: 134,
          caloriesMaxKcal: 298,
          cupSize: "12oz",
          sugarMaxG: 39,
        },
        {
          caffeineMaxMg: 234,
          caloriesMaxKcal: 394,
          cupSize: "16oz",
          sugarMaxG: 53,
        },
      ],
      ingredientOrigins: { coffee: ["CO", "BR"] },
    },
    offer: { price: "100" },
  });
  await openCounterMenu(page);

  await expect(
    menuCard(page, name).getByRole("img", { name: caffeineLevels.Red }),
  ).toBeVisible();

  const itemDialog = await openMenuItem(page, name);
  await expect(
    itemDialog.getByText(labels.cupSizes["12oz"], { exact: true }),
  ).toBeHidden();
  await itemDialog
    .getByRole("button", { name: labels.drinkFacts.label })
    .click();
  for (const text of [
    labels.cupSizes["12oz"],
    labels.cupSizes["16oz"],
    "總糖量最高值 39 公克（約 7.8 顆方糖）",
    "總熱量最高值 298 大卡",
    "總咖啡因最高值 134 毫克",
    "總糖量最高值 53 公克（約 10.6 顆方糖）",
    "總熱量最高值 394 大卡",
    "總咖啡因最高值 234 毫克",
    `${labels.origins.coffee}：哥倫比亞和巴西`,
  ])
    await expect(itemDialog.getByText(text, { exact: true })).toBeVisible();
  await expect(
    itemDialog.getByRole("img", { name: caffeineLevels.Yellow }),
  ).toBeVisible();
});

test("stops selling an item when its serving hours end while the menu is open", async ({
  page,
}) => {
  const days = [0, 1].map((offset) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Taipei",
      weekday: "short",
    })
      .format(Date.now() + offset * 24 * 60 * 60 * 1000)
      .slice(0, 2),
  );
  const { name } = await createMenuItem(admin, {
    offer: { price: "100", availableHours: `${days.join(",")} 00:00-00:00` },
  });
  // 快轉會讓 socket 重連並重抓菜單，不擋掉就測不出畫面有沒有隨時間更新
  await page.route("**/socket.io/**", (route) => route.abort());
  await page.clock.install();
  await openCounterMenu(page);

  const outsideHours = menuCard(page, name).getByRole("button", {
    name: menuItem.outsideAvailableHours,
  });
  await expect(menuCard(page, name)).toBeVisible();
  await expect(outsideHours).toBeHidden();
  await page.waitForLoadState("networkidle");

  await page.clock.fastForward(3 * 24 * 60 * 60 * 1000);
  await expect(outsideHours).toBeVisible();
});

test("asks for the required choices and drops the ones that no longer apply", async ({
  page,
}) => {
  const { servingTemperatureLevels, sweetnessLevels } = menuItem;
  const { name } = await createMenuItem(admin, {
    fields: { servingTemperatures: ["Hot", "Iced"], sweetness: "Adjustable" },
    modifiers: [
      { displayName: "Boba", servingTemperatures: ["Iced"] },
      { displayName: "Pudding" },
      { displayName: "Grass jelly", excludes: ["Pudding"] },
    ],
    offer: { price: "100" },
  });
  await openCounterMenu(page);

  const itemDialog = await openMenuItem(page, name);
  await itemDialog
    .getByRole("button", { name: dialogMessages.addToCart })
    .click();
  for (const message of [
    validation.servingTemperatureLevel.notSelected.replace(
      "{label}",
      menuItem.servingTemperatures.label,
    ),
    validation.sweetnessLevel.notSelected,
    menuItem.selectAtLeast.replace("{count}", "1"),
  ])
    await expect(itemDialog.getByText(message)).toBeVisible();
  // 捲到第一個漏選的題目
  await expect(itemDialog.getByRole("radio").first()).toBeFocused();

  const boba = itemDialog.getByRole("checkbox", { name: /^Boba/ });
  const pudding = itemDialog.getByRole("checkbox", { name: /^Pudding/ });
  const grassJelly = itemDialog.getByRole("checkbox", { name: /^Grass jelly/ });
  await itemDialog
    .getByRole("radio", { name: servingTemperatureLevels.LessIce })
    .check();
  await boba.check();
  await pudding.check();
  await expect(grassJelly).toBeDisabled();

  await itemDialog
    .getByRole("radio", { name: servingTemperatureLevels.Hot, exact: true })
    .check();
  await expect(
    page.getByText(menuItem.modifiersDeselected.replace("{names}", "Boba")),
  ).toBeVisible();
  await expect(boba).toHaveCount(0);
  await expect(pudding).toBeChecked();

  await itemDialog
    .getByRole("radio", { name: sweetnessLevels.HalfSugar })
    .check();
  await addToCart(page, name);
  await page.goto(`${COUNTER_PATH}/cart`);
  const cart = cartWithSubtotal(page, 100);
  for (const choice of [
    servingTemperatureLevels.Hot,
    sweetnessLevels.HalfSugar,
    "Pudding",
  ])
    await expect(cart).toContainText(choice);
});

test("marks the recommended choices without picking them", async ({ page }) => {
  const { servingTemperatureLevels, sweetnessLevels } = menuItem;
  const fields = {
    recommendedServingTemperatureLevel: "LessIce",
    recommendedSweetnessLevel: "NoSugar",
    servingTemperatures: ["Hot", "Iced"],
    sweetness: "Adjustable",
  };
  const offer = { price: "100" };
  const addOn = await createMenuItem(admin, { fields, offer });
  const { name } = await createMenuItem(admin, {
    addOns: [{ catalogItemId: addOn.catalogItemId, price: "50" }],
    fields,
    offer,
  });
  await openCounterMenu(page);

  const itemDialog = await openMenuItem(page, name);
  await itemDialog
    .getByRole("checkbox", { name: new RegExp(`^${addOn.name}`) })
    .check();
  const recommended = [
    servingTemperatureLevels.LessIce,
    sweetnessLevels.NoSugar,
  ].map((choice) =>
    itemDialog.getByRole("radio", {
      name: new RegExp(`^${choice}.*${menuItem.recommended}`),
    }),
  );
  for (const choice of recommended) await expect(choice).toHaveCount(2);
  await expect(itemDialog.getByRole("radio", { checked: true })).toHaveCount(0);

  await itemDialog
    .getByRole("button", { name: dialogMessages.addToCart })
    .click();
  await expect(
    itemDialog.getByText(validation.sweetnessLevel.notSelected),
  ).toHaveCount(2);

  for (const choice of recommended) {
    await choice.first().check();
    await choice.last().check();
  }
  await addToCart(page, name);
});

test("lists sold out items after the ones that can be ordered", async ({
  page,
}) => {
  const soldOut = await createMenuItem(admin, { offer: { price: "100" } });
  const { name } = await createMenuItem(admin, {
    catalogSectionId: soldOut.catalogSectionId,
    offer: { price: "100" },
  });
  await admin.send("patch", `/offers/${soldOut.offerId}/availability`, {
    availability: "SoldOut",
  });
  await openCounterMenu(page);

  const cards = page
    .locator(".MuiCard-root")
    .filter({ hasText: new RegExp(`${soldOut.name}|${name}`) });
  await expect(cards.last()).toContainText(soldOut.name);
  await expect(menuCard(page, name)).toBeVisible();
});

test("edits and removes an item in the cart", async ({ page }) => {
  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/cart`);

  const itemDialog = page.getByRole("dialog", { name: "Latte" });
  await cartWithSubtotal(page, 135).getByText("Oat milk").click();
  await expect(
    itemDialog.getByRole("radio", { name: /^Oat milk/ }),
  ).toBeChecked();
  await itemDialog.getByRole("radio", { name: /^Whole milk/ }).check();
  await itemDialog
    .getByRole("button", { name: dialogMessages.updateCart })
    .click();

  const cart = cartWithSubtotal(page, 120);
  await expect(cart.getByText("Whole milk")).toBeVisible();
  await cart.getByRole("button", { name: common.delete }).click();
  await expect(page.getByText(common.empty).visible().first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: order.cart.next }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: order.cart.back }),
  ).toBeEnabled();
});

test("follows the store's new price and removal in the cart", async ({
  page,
}) => {
  const { name, offerId } = await createMenuItem(admin, {
    offer: { price: "100" },
  });
  await openCounterMenu(page);
  await openMenuItem(page, name);
  await addToCart(page, name);
  await page.goto(`${COUNTER_PATH}/cart`);
  await expect(cartWithSubtotal(page, 100)).toBeVisible();

  // 加入門市房間前的推播收不到，所以重送到畫面更新為止
  let price = 150;
  await expect(async () => {
    price += 1;
    await admin.send("patch", `/offers/${offerId}`, { price: String(price) });
    await expect(cartWithSubtotal(page, price)).toBeVisible({ timeout: 2_000 });
  }).toPass();

  await admin.send("patch", `/offers/${offerId}/availability`, {
    availability: "Discontinued",
  });
  const discontinued = page
    .getByRole("listitem")
    .filter({ hasText: common.discontinued })
    .filter({ hasText: name });
  await expect(discontinued).toBeVisible();
  await expect(
    page.getByRole("button", { name: order.cart.next }),
  ).toBeDisabled();
  await discontinued.getByRole("button", { name: common.delete }).click();
  await expect(page.getByText(common.empty).visible().first()).toBeVisible();
});

test("lowers a cart item to what is left in stock", async ({ page }) => {
  const { name, offerId } = await createMenuItem(admin, {
    offer: { price: "100", dailyLimit: 5 },
  });
  await openCounterMenu(page);
  const itemDialog = await openMenuItem(page, name);
  const increase = itemDialog.getByRole("button", { name: common.increase });
  await increase.click();
  await increase.click();
  await addToCart(page, name);
  await admin.send("patch", `/offers/${offerId}`, { dailyLimit: 2 });
  await page.goto(`${COUNTER_PATH}/cart`);

  const cart = page.getByRole("listitem").filter({ hasText: name });
  await expect(
    cart.getByText(
      order.cart.quantityExceedsStock
        .replace("{label} ", "")
        .replace("{stock}", "2"),
    ),
  ).toBeVisible();
  await cart
    .getByRole("button", {
      name: order.cart.reduceQuantity.replace("{quantity}", "2"),
    })
    .click();
  await expect(cartWithSubtotal(page, 200)).toBeVisible();
});

test("finds an item by keyword", async ({ page }) => {
  const { name } = await createMenuItem(admin, { offer: { price: "100" } });
  await openCounterMenu(page);
  const search = page.getByPlaceholder(menuPage.search.placeholder);
  await expect(menuCard(page, "Latte")).toBeVisible();

  // 水合完成前打的字會被清掉
  await expect(async () => {
    await search.fill(name);
    await expect(menuCard(page, "Latte")).toBeHidden({ timeout: 1_000 });
  }).toPass();
  await expect(menuCard(page, name)).toBeVisible();

  await search.fill("no such item");
  await expect(page.getByText(menuPage.search.noResults)).toBeVisible();

  await page.getByRole("button", { name: menuPage.search.clear }).click();
  await expect(menuCard(page, "Latte")).toBeVisible();
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("earns the points shown before ordering", async ({ page }) => {
    await openCounterMenu(page);
    await addLatteWithOatMilk(page, COUNTER_PATH);
    await page.goto(`${COUNTER_PATH}/checkout`);
    const pattern = new RegExp(
      `^${order.cart.expectedPoints.replace("{points}", "(\\d+)")}$`,
    );
    const label = await page.getByText(pattern).textContent();
    const expectedPoints = Number(label?.match(pattern)?.[1]);
    expect(expectedPoints).toBeGreaterThan(0);

    const { id, orderNo } = await orderAtCounter(page);
    await admin.send(
      "patch",
      `/organizations/${STORE.slug}/orders/transitions/OrderProcessing`,
      { orderIds: [id] },
    );

    const response = await page.request.get(`${API_URL}/api/users/me/points`);
    const { transactions } = (await response.json()) as {
      transactions: {
        confirmationNumber: string | null;
        points: number;
        type: string;
      }[];
    };
    expect(transactions).toContainEqual(
      expect.objectContaining({
        confirmationNumber: orderNo,
        points: expectedPoints,
        type: "earn",
      }),
    );
  });
});

test("scrolls the page with Page Down and Page Up while a carousel is on screen", async ({
  page,
}) => {
  const items = [
    await createMenuItem(admin, { offer: { price: "100" } }),
    await createMenuItem(admin, { offer: { price: "100" } }),
  ];
  await sellAtCounter(
    page,
    items.map(({ name }) => name),
  );
  const carousel = page.locator(".swiper-initialized").first();
  const scrollY = () => page.evaluate(() => window.scrollY);
  const scrollToCarousel = async () => {
    await carousel.evaluate((element) =>
      element.scrollIntoView({ behavior: "instant" }),
    );
    await expect(carousel).toBeInViewport();

    return scrollY();
  };

  const beforePageDown = await scrollToCarousel();
  await page.keyboard.press("PageDown");
  await expect.poll(scrollY).toBeGreaterThan(beforePageDown);

  const beforePageUp = await scrollToCarousel();
  await page.keyboard.press("PageUp");
  await expect.poll(scrollY).toBeLessThan(beforePageUp);
});

test("shows an item once when it would be alone in the featured section", async ({
  page,
}) => {
  const { name } = await createMenuItem(admin, { offer: { price: "100" } });
  await sellAtCounter(page, [name]);

  await expect(async () => {
    await page.getByPlaceholder(menuPage.search.placeholder).fill(name);
    await expect(menuCard(page, "Latte")).toBeHidden({ timeout: 1_000 });
  }).toPass();
  await expect(
    page.locator(".MuiCard-root").filter({ hasText: name }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("heading", { name: menuPage.topSold }),
  ).toBeHidden();
});

test("shows the back to top button only while scrolling up", async ({
  page,
}) => {
  await page.goto(MENU_PATH);
  const backToTop = page.getByRole("button", { name: appBar.scrollToTop });
  await expect(menuCard(page, "Latte")).toBeVisible();

  await expect(async () => {
    await scrollBy(page, -100);
    await scrollBy(page, 500);
    await expect(backToTop).toBeHidden({ timeout: 1_000 });
    await scrollBy(page, -100);
    await expect(backToTop).toBeVisible({ timeout: 1_000 });
  }).toPass();

  await scrollBy(page, 50);
  await expect(backToTop).toBeHidden();

  await scrollBy(page, -50);
  await backToTop.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("leaves the dining rules out of the takeaway menu", async ({ page }) => {
  await openCounterMenu(page);
  await expect(menuCard(page, "Latte")).toBeVisible();
  await expect(
    page.getByRole("button", { name: order.diningRules.expand }),
  ).toBeHidden();
});

test("opens the full dining rules without moving the menu", async ({
  page,
}) => {
  await enterDineIn(page, "dineIn");
  const readAll = page.getByRole("button", { name: order.diningRules.expand });
  const card = page
    .locator(".MuiCard-root")
    .filter({ hasText: order.diningRules.expand });
  await expect(readAll).toBeVisible();
  const collapsed = await card.boundingBox();

  await readAll.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { level: 3 }).first()).toBeVisible();
  expect(await card.boundingBox()).toEqual(collapsed);

  await dialog
    .getByRole("button", { name: dialogMessages.close, exact: true })
    .last()
    .click();
  await expect(dialog).toBeHidden();
  await expect(readAll).toBeFocused();
});

test("gives the text more room than the image in the list view", async ({
  page,
}) => {
  const { name } = await createMenuItem(admin, { offer: { price: "100" } });
  await page.goto(MENU_PATH);
  const card = menuCard(page, name);
  const widthOf = async (selector: string) =>
    (await card.locator(selector).boundingBox())!.width;

  await expect(async () => {
    await page.getByRole("button", { name: menuPage.view.list }).click();
    expect(await widthOf(".MuiCardContent-root")).toBeGreaterThan(
      await widthOf(".MuiCardActionArea-root > :first-child"),
    );
  }).toPass();
});

test("moves the icons below the name only when they would squeeze it", async ({
  page,
}) => {
  const [regular, spicy] = await Promise.all(
    [
      { servingTemperatures: ["Iced", "Hot"] },
      { fixedSpiceLevel: "ExtraSpicy", servingTemperatures: ["Iced", "Hot"] },
    ].map((fields) =>
      createMenuItem(admin, { fields, offer: { price: "100" } }),
    ),
  );
  await page.goto(MENU_PATH);
  const isBelowName = async (name: string) => {
    const card = menuCard(page, name);
    const title = await card.getByText(name, { exact: true }).boundingBox();
    const icon = await card
      .getByRole("img", { name: menuItem.servingTemperatures.Hot })
      .boundingBox();

    return icon!.y >= title!.y + title!.height;
  };

  expect(await isBelowName(regular.name)).toBe(false);
  expect(await isBelowName(spicy.name)).toBe(true);
});
