import { type Locator, type Page, expect } from "@playwright/test";

import dialog from "../messages/zh-TW/dialog.json";

// biru-api scripts/seed-e2e.ts 建立的門市與菜單
export const STORE = { name: "E2E Store", slug: "e2e-store" };
export const MENU_PATH = `/zh-TW/order/pickup/${STORE.slug}`;

// 水合完成前的點擊不會有反應，所以重試到畫面出現為止
export const clickUntilVisible = async (target: Locator, expected: Locator) => {
  await expect(async () => {
    if (!(await expected.isVisible())) await target.click({ timeout: 1_000 });
    await expect(expected).toBeVisible({ timeout: 1_000 });
  }).toPass();
};

export const addLatteWithOatMilk = async (page: Page) => {
  await page.goto(MENU_PATH);

  const itemDialog = page.getByRole("dialog", { name: "Latte" });
  await clickUntilVisible(
    page.getByRole("button", { name: /^Latte/ }).last(),
    itemDialog,
  );
  await itemDialog.getByRole("radio", { name: /^Oat milk/ }).check();
  await itemDialog.getByRole("button", { name: dialog.addToCart }).click();
  await expect(itemDialog).toBeHidden();
};
