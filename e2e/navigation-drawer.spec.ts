import { expect, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import company from "../messages/zh-TW/company.json";
import home from "../messages/zh-TW/home.json";
import order from "../messages/zh-TW/order.json";

import { MENU_PATH, clickUntilVisible } from "./fixtures";

test("keeps the brand in place while the navigation menu opens and scrolls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 412, height: 360 });
  await page.goto("/zh-TW");

  const brand = page
    .getByRole("banner")
    .getByRole("link", { name: "Biru Coffee" });
  const brandBox = await brand.boundingBox();

  await page.getByRole("button", { name: appBar.openNavigation }).click();
  const drawer = page.locator(".MuiDrawer-paper").filter({
    has: page.getByRole("button", { name: appBar.closeNavigation }),
  });
  const drawerBrand = drawer.getByRole("link", { name: "Biru Coffee" });
  await expect.poll(() => drawerBrand.boundingBox()).toEqual(brandBox);

  const homeLink = drawer.getByRole("link", { name: home.label, exact: true });
  // Mobile Safari 沒有滾輪，捲到最後一個連結
  // https://playwright.dev/docs/api/class-mouse#mouse-wheel
  await drawer
    .getByRole("link")
    .filter({ visible: true })
    .last()
    .scrollIntoViewIfNeeded();
  await expect(homeLink).not.toBeInViewport();
  expect(await drawerBrand.boundingBox()).toEqual(brandBox);

  await drawer.getByRole("button", { name: appBar.closeNavigation }).click();
  await expect(drawer).toBeHidden();
});

test("closes the navigation menu only from its buttons, links and backdrop", async ({
  page,
}) => {
  await page.goto("/zh-TW");

  const openButton = page.getByRole("button", { name: appBar.openNavigation });
  const drawer = page.locator(".MuiDrawer-paper").filter({
    has: page.getByRole("button", { name: appBar.closeNavigation }),
  });
  await openButton.click();
  await expect(drawer).toBeInViewport({ ratio: 1 });

  const { height, width } = (await drawer.boundingBox())!;
  await drawer.click({ position: { x: width / 2, y: height - 20 } });
  await drawer.getByText(appBar.navGroup.ordering).click();
  await drawer.getByRole("separator").first().click();
  const companyButton = drawer.getByRole("button", { name: company.label });
  await companyButton.click();
  await expect(
    drawer.getByRole("link", { name: company.about.label }),
  ).toBeVisible();
  await companyButton.click();
  await expect(
    drawer.getByRole("link", { name: company.about.label }),
  ).toBeHidden();
  await expect(drawer).toBeInViewport({ ratio: 1 });

  await page.mouse.click(width + 40, height / 2);
  await expect(drawer).toBeHidden();

  await openButton.click();
  await companyButton.click();
  await drawer.getByRole("link", { name: company.about.label }).click();
  await expect(page).toHaveURL(/\/company\/about$/);
  await expect(drawer).toBeHidden();
});

test("closes the cart drawer from its close button", async ({ page }) => {
  await page.goto(MENU_PATH);

  const drawer = page.getByRole("dialog").filter({
    has: page.getByRole("heading", { name: order.cart.title }),
  });
  await clickUntilVisible(
    page.getByRole("button", { name: appBar.cart, exact: true }),
    drawer,
  );
  await drawer.getByRole("button", { name: appBar.closeCart }).click();
  await expect(drawer).toBeHidden();
});
