import { type Page, expect, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import auth from "../messages/zh-TW/auth.json";

import { CUSTOMER_STATE, clickUntilVisible } from "./fixtures";

const openMenu = async (page: Page, name: string) => {
  const menu = page.getByRole("menu");
  await clickUntilVisible(
    page.getByRole("banner").getByRole("button", { name, exact: true }),
    menu,
  );

  return menu;
};

test.describe("account menu", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("stays open when a heading is tapped and closes on an item", async ({
    page,
  }) => {
    const { group } = auth.accountMenu;
    await page.goto("/zh-TW");
    const menu = await openMenu(page, auth.label);

    for (const heading of [
      group.member,
      group.account,
      group.otherAccounts,
      /@/,
    ])
      await menu.getByText(heading, { exact: true }).first().click();
    await menu.getByRole("separator").first().click({ force: true });
    // 選單關閉有動畫，等一下才看得出有沒有被關掉
    await page.waitForTimeout(500);
    await expect(menu).toBeVisible();
    await expect(
      menu.getByRole("menuitem", { name: auth.addAccount.label }),
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();

    await openMenu(page, auth.label);
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await expect(menu).toBeHidden();
    await expect(
      page.getByRole("dialog", { name: auth.signOut.label }),
    ).toBeVisible();
  });
});

test("closes the language menu once a language is chosen", async ({ page }) => {
  await page.goto("/zh-TW");
  const menu = await openMenu(page, appBar.languageSwitcher);

  await menu.click({ position: { x: 20, y: 3 } });
  await page.waitForTimeout(500);
  await expect(menu).toBeVisible();

  await menu.getByRole("menuitem", { name: "English" }).click();
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(/\/en$/);
});
