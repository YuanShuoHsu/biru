import { type Page, expect } from "@playwright/test";

import order from "../messages/zh-TW/order.json";

import { clickUntilVisible } from "./fixtures";

export const couponField = (page: Page) =>
  page.getByRole("combobox", {
    name: new RegExp(`^${order.checkout.coupon.label}`),
  });

export const typeCoupon = async (page: Page, code: string) => {
  const field = couponField(page);
  await field.fill(code);
  await Promise.all([
    page.waitForResponse("**/coupons/validate"),
    field.press("Enter"),
  ]);
};

export const pickFromWallet = async (page: Page, code: string) => {
  const option = page.getByRole("option", { name: new RegExp(`^${code}`) });
  await clickUntilVisible(couponField(page), option);
  await Promise.all([
    page.waitForResponse("**/coupons/validate"),
    option.click(),
  ]);
  await expect(couponField(page)).toHaveValue(code);
};
