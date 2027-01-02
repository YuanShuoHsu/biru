import { expect, test } from "@playwright/test";

import { MENU_PATH } from "./fixtures";

// 沒有 JavaScript 時內容不會換上來，畫面會停在載入中
test.use({ javaScriptEnabled: false });

for (const step of ["cart", "checkout", "complete"])
  test(`shows the steps while the ${step} page loads`, async ({ page }) => {
    await page.goto(`${MENU_PATH}/${step}`);

    await expect(
      page.locator(".MuiSkeleton-root").visible().first(),
    ).toBeVisible();
    await expect(page.locator(".MuiStepper-root").visible()).toHaveCount(1);
  });
