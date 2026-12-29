import { expect, test } from "@playwright/test";

import {
  addLatteWithOatMilk,
  DINE_IN_PATH,
  enterDineIn,
} from "./fixtures";

import order from "../messages/zh-TW/order.json";

for (const variant of ["fill", "wait", "focusEmail", "click", "type"] as const)
  test(`probe ${variant}`, async ({ page }) => {
    test.setTimeout(90_000);
    page.on("console", (m) =>
      console.log(variant, "console", m.type(), m.text().slice(0, 300)),
    );
    page.on("pageerror", (e) => console.log(variant, "pageerror", e.message));
    page.on("request", (r) => {
      if (r.method() === "POST") console.log(variant, "POST", r.url());
    });
    const { search } = await enterDineIn(page, "dineIn");
    await addLatteWithOatMilk(page, `${DINE_IN_PATH}${search}`);
    await page.goto(`${DINE_IN_PATH}/checkout${search}`);
    const { checkout } = order;
    const tel = page.getByRole("textbox", {
      name: checkout.customer.telephone.label,
    });
    await expect(tel).toBeEditable();
    const hydrated = () =>
      tel.evaluate((el) =>
        Object.keys(el).some((k) => k.startsWith("__react")),
      );
    console.log(variant, "hydrated", await hydrated());
    if (variant === "wait") await page.waitForTimeout(4000);
    if (variant === "focusEmail")
      await page
        .getByRole("textbox", { name: checkout.customer.email.label })
        .focus();
    if (variant === "click") await tel.click();
    if (variant === "type") await tel.pressSequentially("0912345678");
    else await tel.fill("0912345678");
    console.log(
      variant,
      "after fill",
      await tel.inputValue(),
      await hydrated(),
    );
    await page.waitForTimeout(3000);
    console.log(variant, "after 3s", await tel.inputValue(), await hydrated());
    await page.getByRole("radio", { name: checkout.payment.Cash }).check();
    await page.getByRole("button", { name: checkout.placeOrder }).click();
    await page.waitForTimeout(4000);
    console.log(variant, "url", new URL(page.url()).pathname);
    console.log(variant, await page.locator("body").ariaSnapshot());
  });
