import { expect, test } from "@playwright/test";

import order from "../messages/zh-TW/order.json";

import { MENU_PATH, addLatteWithOatMilk } from "./fixtures";

test("selects the suggested donation code with Tab and lets the focus leave", async ({
  page,
}) => {
  const { invoice } = order.checkout;
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route("**/api/donate-codes", async (route) => {
    await released;
    await route.fulfill({
      json: [
        { donateCode: "919", donateNm: "社團法人範例協會" },
        { donateCode: "8585", donateNm: "財團法人範例基金會" },
      ],
    });
  });
  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/checkout`);

  const donateCode = page.getByRole("combobox", {
    name: invoice.donateCode.label,
  });
  await expect(async () => {
    await page.getByRole("radio", { name: invoice.donate }).check();
    await expect(donateCode).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await donateCode.click();
  await expect(page.getByText("載入中…")).toBeVisible();
  release();
  await expect(page.getByRole("option")).toHaveCount(2);
  await donateCode.pressSequentially("財團");
  await donateCode.press("Tab");
  await expect(donateCode).toHaveValue("財團法人範例基金會 8585");

  await donateCode.press("Tab");
  await expect(donateCode).not.toBeFocused();
  await expect(donateCode).toHaveValue("財團法人範例基金會 8585");
});

test("leaves the country unchanged when going back with Shift+Tab", async ({
  page,
}) => {
  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/checkout`);

  const country = page.getByRole("combobox", {
    name: order.checkout.customer.countryCode.label,
  });
  await expect(country).toHaveValue(/\(TW\)/);
  await expect(async () => {
    await country.fill("Japan");
    await expect(page.getByRole("option")).toHaveCount(1, { timeout: 1_000 });
  }).toPass();
  await country.press("Shift+Tab");
  await expect(country).not.toBeFocused();
  await expect(country).toHaveValue(/\(TW\)/);

  await country.fill("Japan");
  await country.press("Tab");
  await expect(country).toHaveValue(/^Japan \(JP\)/);
  await country.press("Tab");
  await expect(country).not.toBeFocused();
  await expect(country).toHaveValue(/^Japan \(JP\)/);
});
