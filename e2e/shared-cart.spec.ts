import { type Page, expect, test } from "@playwright/test";

import common from "../messages/zh-TW/common.json";
import dialog from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";

import {
  COUNTER_PATH,
  DINE_IN_PATH,
  MENU_PATH,
  addLatteWithOatMilk,
  clickUntilVisible,
  dineInLabel,
  enterDineIn,
  scanOrderQr,
  submitCashCheckout,
} from "./fixtures";

const { sharedCart } = order;

const submitDialog = async (page: Page, title: string, confirm: string) => {
  const target = page.getByRole("dialog", { name: title });
  await target.getByRole("button", { name: confirm, exact: true }).click();
  await expect(target).toBeHidden();
};

const startSharedCart = async (page: Page) => {
  await clickUntilVisible(
    page.getByRole("button", { name: sharedCart.create.title }),
    page.getByRole("dialog", { name: sharedCart.create.title }),
  );
  const [created] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith("/shared-carts"),
    ),
    submitDialog(page, sharedCart.create.title, sharedCart.create.confirm),
  ]);
  const { code } = (await created.json()) as { code: string };

  return code;
};

test("tells a guest when they are removed but not when they leave", async ({
  browser,
  page: host,
}) => {
  await host.goto(MENU_PATH);
  const code = await startSharedCart(host);

  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await guest.goto(`${MENU_PATH}?sharedCartCode=${code}`);
  await submitDialog(guest, sharedCart.join.title, sharedCart.join.confirm);

  await expect(
    host.getByText(sharedCart.requests.pending.replace("{count}", "1")),
  ).toBeVisible();
  await host
    .getByRole("alert")
    .getByRole("link", { name: order.cart.view })
    .click();
  await host.waitForURL(`${MENU_PATH}/cart`);
  await host
    .getByRole("button", { name: sharedCart.requests.approve, exact: true })
    .click();

  const leave = guest.getByRole("button", { name: sharedCart.leave.title });
  await expect(leave).toBeVisible();
  await host
    .getByRole("button", { name: sharedCart.participants.remove })
    .click();
  await submitDialog(host, sharedCart.participants.remove, dialog.confirm);

  const removed = guest.getByText(sharedCart.notice.removed);
  await expect(removed).toBeVisible();

  await host.getByRole("button", { name: sharedCart.leave.title }).click();
  await submitDialog(host, sharedCart.leave.title, dialog.confirm);
  await expect(
    host.getByRole("button", { name: sharedCart.create.title }),
  ).toBeVisible();
  await expect(host.getByText(sharedCart.notice.removed)).toBeHidden();

  await guestContext.close();
});

test("orders from the shared cart at the table the party moved to", async ({
  page,
}) => {
  const { search } = await enterDineIn(page, "dineIn");
  const code = await startSharedCart(page);
  await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);

  const moved = await enterDineIn(page, "dineInOther");
  await page.goto(`${DINE_IN_PATH}/cart${moved.search}`);
  await expect(
    page.getByRole("heading", {
      name: sharedCart.code.current.replace("{code}", code),
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: order.cart.next }).click();
  await page.waitForURL(
    ({ pathname }) => pathname === `${DINE_IN_PATH}/checkout`,
  );
  await submitCashCheckout(page, DINE_IN_PATH);

  await expect(
    page.getByText(dineInLabel(moved.tableNumber), { exact: true }),
  ).toBeVisible();
});

test("puts items in the personal cart while in another order mode", async ({
  page,
}) => {
  await enterDineIn(page, "dineIn");
  const code = await startSharedCart(page);

  await scanOrderQr(page, "counter");
  await page.waitForURL(COUNTER_PATH);
  const otherMode = page.getByText(
    sharedCart.otherMode
      .replace("{mode}", order.mode.dineIn.label)
      .replace("{code}", code),
  );
  await expect(otherMode).toBeVisible();

  await addLatteWithOatMilk(page, COUNTER_PATH);
  await page.goto(`${COUNTER_PATH}/cart`);
  await expect(otherMode).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: new RegExp(`^${common.subtotal}`) })
      .getByText("Oat milk"),
  ).toBeVisible();
});
