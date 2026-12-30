import { type Page, expect, test } from "@playwright/test";

import order from "../messages/zh-TW/order.json";

import { mockEmbeddedPayment } from "./embeddedPayment";
import {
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

const { complete, mode, unpaidOrder } = order;
const { changePayment } = complete.pending;
const payTitle = complete.pending.title.replace(
  "{amount}",
  `$${LATTE_WITH_OAT_MILK_TOTAL}`,
);

const placeUnpaidOrder = async (page: Page) => {
  await mockEmbeddedPayment(page);
  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/checkout`);
  await fillCustomer(page);
  await pickTomorrow(page);
  await pickCarrier(page, order.checkout.invoice.none);
  await page
    .getByRole("radio", { name: order.checkout.payment.Credit })
    .check();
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
  await placeUnpaidOrder(page);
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

  await page.goto(orderUrl);
  await expect(
    page.getByRole("heading", { name: complete.cancelled.title }),
  ).toBeVisible();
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
