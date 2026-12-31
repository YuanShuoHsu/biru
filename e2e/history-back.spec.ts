import { type Page, expect, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import auth from "../messages/zh-TW/auth.json";
import prepaid from "../messages/zh-TW/prepaid.json";

import { MENU_PATH, STORE } from "./fixtures";

const PLANS_PATH = `/zh-TW/prepaid/${STORE.slug}`;

// Playwright 與 CDP 都不能模擬 display-mode，改成讓該條件的樣式直接生效
const clickBackAsInstalled = async (page: Page) => {
  const back = page.getByRole("button", {
    includeHidden: true,
    name: appBar.back,
  });
  await expect(back).toBeAttached();

  await page.evaluate(() => {
    const apply = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if (
          rule instanceof CSSMediaRule &&
          rule.conditionText === "(display-mode: standalone)"
        )
          rule.media.mediaText = "all";
        else if (rule instanceof CSSGroupingRule) apply(rule.cssRules);
      }
    };
    for (const { cssRules } of document.styleSheets) apply(cssRules);
  });

  await back.click();
};

test("offers no back button in a browser tab", async ({ page }) => {
  await page.goto(PLANS_PATH);

  await expect(
    page.getByRole("navigation", { name: appBar.breadcrumb }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: appBar.back })).toBeHidden();
});

test.describe("installed on the home screen", () => {
  test("goes back from the sign-in page to the plans", async ({ page }) => {
    await page.goto(PLANS_PATH);
    await page
      .getByRole("link", { name: new RegExp(`^${prepaid.plan.buy}`) })
      .first()
      .click();
    await page.waitForURL("**/auth/sign-in?**");
    await expect(
      page.getByRole("heading", { name: auth.signIn.label }),
    ).toBeVisible();

    await clickBackAsInstalled(page);

    await page.waitForURL(({ pathname }) => pathname === PLANS_PATH);
  });

  test("goes to the home page when the sign-in page was opened directly", async ({
    page,
  }) => {
    await page.goto("/zh-TW/auth/sign-in");

    await clickBackAsInstalled(page);

    await page.waitForURL(({ pathname }) => /^\/(zh-TW)?$/.test(pathname));
  });

  test("goes to the menu when the cart was opened directly", async ({
    page,
  }) => {
    await page.goto(`${MENU_PATH}/cart`);

    await clickBackAsInstalled(page);

    await page.waitForURL(({ pathname }) => pathname === MENU_PATH);
  });
});
