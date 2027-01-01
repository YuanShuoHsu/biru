import { type Page, expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import order from "../messages/zh-TW/order.json";
import validation from "../messages/zh-TW/validation.json";

import { mockEmbeddedPayment } from "./embeddedPayment";
import {
  CUSTOMER_STATE,
  LATTE_WITH_OAT_MILK_TOTAL,
  MENU_PATH,
  addLatteWithOatMilk,
  clickUntilVisible,
  fillCustomer,
  infoRow,
  pickCarrier,
  pickTomorrow,
  placeOrder,
} from "./fixtures";
import { addToCart, createMenuItem, newAdmin, openMenuItem } from "./menuItems";

const { complete, mode, unpaidOrder } = order;
const { changePayment } = complete.pending;
const payTitle = complete.pending.title.replace(
  "{amount}",
  `$${LATTE_WITH_OAT_MILK_TOTAL}`,
);

const fillCheckout = async (page: Page) => {
  await page.goto(`${MENU_PATH}/checkout`);
  await fillCustomer(page);
  await pickTomorrow(page);
  await pickCarrier(page, order.checkout.invoice.none);
  await page
    .getByRole("radio", { name: order.checkout.payment.Credit })
    .check();
};

const placeUnpaidOrder = async (page: Page) => {
  await mockEmbeddedPayment(page);
  await addLatteWithOatMilk(page);
  await fillCheckout(page);
  await placeOrder(page, MENU_PATH);
};

// https://playwright.dev/docs/api/class-page#page-unroute-all
test.afterEach(({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

test("shows what is due and offers to pay again from the menu", async ({
  page,
}) => {
  await placeUnpaidOrder(page);

  await expect(page.getByRole("heading", { name: payTitle })).toBeVisible();
  await expect(
    page.getByText(mode.storeSlug.tableNumber.stepper.payment.label, {
      exact: true,
    }),
  ).toBeVisible();
  await expect(infoRow(page, complete.transaction.pickupTime)).toBeVisible();

  await page.goto(MENU_PATH);
  const reminder = page
    .getByRole("alert")
    .filter({ hasText: unpaidOrder.title });
  await reminder.getByRole("link", { name: complete.pending.retry }).click();
  await expect(page.getByRole("heading", { name: payTitle })).toBeVisible();
});

test("goes back to checkout with the same cart to change the payment method", async ({
  page,
}) => {
  await mockEmbeddedPayment(page);
  await addLatteWithOatMilk(page);
  await fillCheckout(page);
  const remark = page
    .getByRole("textbox", {
      name: new RegExp(`^${order.checkout.customer.remark.label}`),
    })
    .visible();
  await remark.fill("不要花生");
  await placeOrder(page, MENU_PATH);
  const orderUrl = page.url();

  const dialog = page.getByRole("dialog", { name: changePayment.label });
  await clickUntilVisible(
    page.getByRole("button", { name: changePayment.label }),
    dialog,
  );
  await dialog.getByRole("button", { name: changePayment.label }).click();
  await page.waitForURL(({ pathname }) => pathname === `${MENU_PATH}/checkout`);
  await expect(
    page.getByRole("region", {
      name: new RegExp(`\\$${LATTE_WITH_OAT_MILK_TOTAL}$`),
    }),
  ).toBeVisible();
  await expect(remark).toHaveValue("不要花生");

  await page.goto(orderUrl);
  await expect(
    page.getByRole("heading", { name: complete.cancelled.title }),
  ).toBeVisible();
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("asks for the payment method again instead of reusing the last one", async ({
    page,
  }) => {
    await placeUnpaidOrder(page);
    await addLatteWithOatMilk(page);
    await page.goto(`${MENU_PATH}/checkout`);
    await fillCustomer(page);
    await pickTomorrow(page);
    await pickCarrier(page, order.checkout.invoice.none);

    const payment = page.getByRole("radiogroup", {
      name: order.checkout.paymentMethod,
    });
    await expect(payment.getByRole("radio", { checked: true })).toHaveCount(0);

    await page.getByRole("button", { name: order.checkout.placeOrder }).click();
    await expect(
      page.getByText(validation.payment.notSelected, { exact: true }),
    ).toBeInViewport();
    await expect(
      payment.getByRole("radio", { disabled: false }).first(),
    ).toBeFocused();
    await expect(page).toHaveURL(`${MENU_PATH}/checkout`);
  });
});

test("cancels an order that is not paid yet", async ({ page }) => {
  await placeUnpaidOrder(page);

  const dialog = page.getByRole("dialog", { name: complete.cancel.label });
  await clickUntilVisible(
    page.getByRole("button", { name: complete.cancel.label, exact: true }),
    dialog,
  );
  await expect(dialog).toContainText(complete.cancel.contentText.unpaid);
  await dialog.getByRole("button", { name: complete.cancel.label }).click();

  await expect(
    page.getByRole("heading", { name: complete.cancelled.title }),
  ).toBeVisible();
});

test("asks to settle the unpaid order before reserving limited items again", async ({
  page,
  playwright,
}) => {
  const admin = await newAdmin(playwright);
  const { name } = await createMenuItem(admin, {
    offer: { price: "100", inventoryLevel: { value: 5 } },
  });
  await admin.dispose();

  const telephone = `09${String(Date.now()).slice(-8)}`;
  const fillLimitedCheckout = async () => {
    await fillCheckout(page);
    await page
      .getByRole("textbox", { name: order.checkout.customer.telephone.label })
      .fill(telephone);
  };

  await mockEmbeddedPayment(page);
  await page.goto(MENU_PATH);
  await openMenuItem(page, name);
  await addToCart(page, name);
  await fillLimitedCheckout();
  const { id } = await placeOrder(page, MENU_PATH);

  await addLatteWithOatMilk(page);
  await fillLimitedCheckout();
  await page.getByRole("button", { name: order.checkout.placeOrder }).click();
  const dialog = page.getByRole("dialog", { name: unpaidOrder.title });
  await dialog.getByRole("button", { name: auth.orders.detail }).click();

  await page.waitForURL(
    ({ pathname, searchParams }) =>
      pathname === `${MENU_PATH}/complete` &&
      searchParams.get("orderId") === id,
  );
  await expect(
    page.getByRole("button", { name: complete.cancel.label, exact: true }),
  ).toBeVisible();
});
