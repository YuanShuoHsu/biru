import { expect, test } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import home from "../messages/zh-TW/home.json";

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
  await homeLink.hover();
  await page.mouse.wheel(0, 1000);
  await expect(homeLink).not.toBeInViewport();
  expect(await drawerBrand.boundingBox()).toEqual(brandBox);

  await drawer.getByRole("button", { name: appBar.closeNavigation }).click();
  await expect(drawer).toBeHidden();
});
