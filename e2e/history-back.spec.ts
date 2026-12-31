import { type Page, expect, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import auth from "../messages/zh-TW/auth.json";
import company from "../messages/zh-TW/company.json";
import order from "../messages/zh-TW/order.json";

import { MENU_PATH, STORE, addLatteWithOatMilk } from "./fixtures";

const PLANS_PATH = `/zh-TW/prepaid/${STORE.slug}`;
const PLAN_LINK = `a[href*="${PLANS_PATH}/"]`;

const backButton = (page: Page) =>
  page.getByRole("button", { name: appBar.back }).visible();
const forwardButton = (page: Page) =>
  page.getByRole("button", { name: appBar.forward }).visible();

// Playwright 與 CDP 都不能模擬 display-mode，改成讓該條件的樣式直接生效
const showAsInstalled = async (page: Page) => {
  await expect(
    page
      .getByRole("button", { includeHidden: true, name: appBar.back })
      .first(),
  ).toBeAttached();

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
};

test("offers no back or forward buttons in a browser tab", async ({ page }) => {
  await page.goto(PLANS_PATH);

  await expect(
    page.getByRole("navigation", { name: appBar.breadcrumb }),
  ).toBeVisible();
  await expect(backButton(page)).toHaveCount(0);
  await expect(forwardButton(page)).toHaveCount(0);
});

test("goes back from the sign-in page to the plans and forward again", async ({
  page,
}) => {
  await page.goto(PLANS_PATH);
  await showAsInstalled(page);
  await expect(forwardButton(page)).toBeDisabled();
  await page.locator(PLAN_LINK).visible().first().click();
  await page.waitForURL("**/auth/sign-in?**");
  await expect(
    page.getByRole("heading", { name: auth.signIn.label }),
  ).toBeVisible();

  await backButton(page).click();
  await page.waitForURL(({ pathname }) => pathname === PLANS_PATH);

  await forwardButton(page).click();
  await page.waitForURL("**/auth/sign-in?**");
  await expect(forwardButton(page)).toBeDisabled();
});

test("goes to the home page when the sign-in page was opened directly", async ({
  page,
}) => {
  await page.goto("/zh-TW/auth/sign-in");
  await showAsInstalled(page);

  await backButton(page).click();

  await page.waitForURL(({ pathname }) => /^\/(zh-TW)?$/.test(pathname));
  await expect(backButton(page)).toBeDisabled();
});

test("goes to the menu when the cart was opened directly", async ({ page }) => {
  await page.goto(`${MENU_PATH}/cart`);
  await showAsInstalled(page);

  await backButton(page).click();

  await page.waitForURL(({ pathname }) => pathname === MENU_PATH);
});

test("moves the buttons into the cart bar once the cart has an item", async ({
  page,
}) => {
  await page.goto(MENU_PATH);
  await showAsInstalled(page);
  await expect(backButton(page)).toHaveCount(1);

  await addLatteWithOatMilk(page);
  await showAsInstalled(page);

  await expect(
    page.getByRole("link", { name: order.cart.next }).visible(),
  ).toBeVisible();
  await expect(backButton(page)).toHaveCount(1);
});

test("returns from the terms to the filled sign-up form without adding pages", async ({
  page,
}) => {
  const email = "typed@e2e.test";
  await page.goto("/zh-TW/auth/sign-up");
  const field = page.locator('input[name="email"]').visible();
  await field.fill(email);
  await page
    .getByRole("link", { name: company.legal.terms.label })
    .visible()
    .last()
    .click();
  await page.waitForURL("**/company/terms?**");
  await page.locator('a[href^="#"]').visible().first().click();
  await page.waitForURL(/#/);

  await page.getByRole("link", { name: company.legal.back }).click();

  await page.waitForURL(({ pathname }) => pathname === "/zh-TW/auth/sign-up");
  await expect(field).toHaveValue(email);
  expect(await page.evaluate(() => window.navigation?.canGoBack)).toBe(false);
});
