import { expect, test } from "@playwright/test";

import order from "../messages/zh-TW/order.json";

import { MENU_PATH, addLatteWithOatMilk } from "./fixtures";

const BUSINESS_NUMBER = "12345675";
const COMPANY = {
  address: "桃園市大園區中正東路一段1號",
  name: "範例咖啡有限公司",
  representativeName: "王小明",
};

test("shows progress until the company lookup fills in the invoice", async ({
  page,
}) => {
  const { invoice } = order.checkout;
  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await page.route(`**/api/gcis/${BUSINESS_NUMBER}`, async (route) => {
    await released;
    await route.fulfill({ json: COMPANY });
  });
  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/checkout`);

  const identifier = page.getByRole("textbox", {
    name: invoice.customerIdentifier,
  });
  await expect(async () => {
    await page.getByRole("radio", { name: invoice.company }).check();
    await expect(identifier).toBeVisible({ timeout: 1_000 });
  }).toPass();
  await identifier.fill(BUSINESS_NUMBER);
  await expect(page.getByRole("progressbar")).toBeVisible();

  release();

  await expect(
    page.getByRole("textbox", { name: invoice.customerName }),
  ).toHaveValue(COMPANY.name);
  await expect(
    page.getByRole("textbox", { name: invoice.customerAddr }),
  ).toHaveValue(COMPANY.address);
  await expect(page.getByRole("progressbar")).toBeHidden();
});
