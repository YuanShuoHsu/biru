import { type Page, expect, test } from "@playwright/test";

import dialog from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";

import { MENU_PATH, clickUntilVisible } from "./fixtures";

const { sharedCart } = order;

const submitDialog = async (page: Page, title: string, confirm: string) => {
  const target = page.getByRole("dialog", { name: title });
  await target.getByRole("button", { name: confirm, exact: true }).click();
  await expect(target).toBeHidden();
};

test("tells a guest when they are removed but not when they leave", async ({
  browser,
  page: host,
}) => {
  await host.goto(MENU_PATH);
  await clickUntilVisible(
    host.getByRole("button", { name: sharedCart.create.title }),
    host.getByRole("dialog", { name: sharedCart.create.title }),
  );
  const [created] = await Promise.all([
    host.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith("/shared-carts"),
    ),
    submitDialog(host, sharedCart.create.title, sharedCart.create.confirm),
  ]);
  const { code } = (await created.json()) as { code: string };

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
