import { type Locator, type Page, expect, test } from "@playwright/test";

import common from "../messages/zh-TW/common.json";
import order from "../messages/zh-TW/order.json";

import { MENU_PATH } from "./fixtures";
import {
  type Admin,
  createMenuItem,
  newAdmin,
  openMenuItem,
} from "./menuItems";

const { S3_PUBLIC_URL } = process.env;

const { position: mediaPosition } = order.menuItem.media;

// Playwright 點選項時會把對話框往下捲，圖片可能捲出畫面，所以只比對輪播裡的水平位置
const expectShown = (slide: Locator) =>
  expect
    .poll(async () => {
      const carousel = slide.locator(
        "xpath=ancestor::*[contains(concat(' ', @class, ' '), ' swiper ')][1]",
      );
      const [slideBox, carouselBox] = await Promise.all([
        slide.boundingBox(),
        carousel.boundingBox(),
      ]);

      return slideBox && carouselBox
        ? Math.abs(slideBox.x - carouselBox.x)
        : Infinity;
    })
    .toBeLessThan(2);

let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await newAdmin(playwright);
});

test.afterAll(() => admin.dispose());

test.skip(!S3_PUBLIC_URL, "needs the storage biru-api accepts images from");

const imageUrl = (
  kind: "catalogItem" | "catalogMedia" | "catalogModifier",
  version: number,
) => `${S3_PUBLIC_URL}/${kind}/${String(version).padStart(16, "0")}.png`;

const altOf = (name: string, position: number, total: number) =>
  mediaPosition
    .replace("{name}", name)
    .replace("{position}", String(position))
    .replace("{total}", String(total));

const openGallery = async (page: Page, name: string) => {
  // 測試環境的儲存空間沒有這些檔案；選項的小圖直接連儲存空間，讀不到會改顯示名稱的第一個字
  for (const url of ["**/_next/image?*", `${S3_PUBLIC_URL}/**`])
    await page.route(url, (route) =>
      route.fulfill({ path: "public/icon-192x192.png" }),
    );
  await page.goto(MENU_PATH);
  const itemDialog = await openMenuItem(page, name);

  return {
    itemDialog,
    slide: (alt: string) =>
      itemDialog
        .locator("[data-image-key]")
        .getByRole("img", { exact: true, name: alt }),
  };
};

test("slides through an item's images and to the images of a selected modifier", async ({
  page,
}) => {
  const { name } = await createMenuItem(admin, {
    fields: {
      image: imageUrl("catalogItem", 1),
      media: [{ image: imageUrl("catalogMedia", 2) }],
    },
    modifiers: [
      {
        displayName: "Pearls",
        image: imageUrl("catalogModifier", 3),
        media: [{ image: imageUrl("catalogMedia", 4) }],
      },
      { displayName: "Jelly", image: imageUrl("catalogModifier", 5) },
      { displayName: "Plain" },
    ],
    offer: { price: "100" },
  });
  const { itemDialog, slide } = await openGallery(page, name);
  const cover = slide(altOf(name, 1, 2));
  const second = slide(altOf(name, 2, 2));
  const pearls = slide(altOf("Pearls", 1, 2));
  const next = itemDialog.getByRole("button", { name: common.carousel.next });
  const modifier = (displayName: string) =>
    itemDialog.getByRole("checkbox", { name: new RegExp(`^${displayName}`) });

  await expect(cover).toBeInViewport();
  await expect(second).not.toBeInViewport();
  await next.click();
  await expectShown(second);

  await modifier("Plain").check();
  await expectShown(second);

  await modifier("Pearls").check();
  await expectShown(pearls);
  // 新加的選項排在最前面，所以椰果的圖插在珍珠前面
  await modifier("Jelly").check();
  await expectShown(slide("Jelly"));
  await expect(itemDialog.locator("[data-image-key]")).toHaveCount(5);

  await next.click();
  await expectShown(pearls);
  await modifier("Jelly").uncheck();
  await expect(slide("Jelly")).toHaveCount(0);
  await expectShown(pearls);

  await modifier("Pearls").uncheck();
  await expectShown(cover);
});

test("shows a selected add-on's image next to an item with one image", async ({
  page,
}) => {
  const addOn = await createMenuItem(admin, {
    fields: { image: imageUrl("catalogItem", 6) },
    offer: { price: "50" },
  });
  const { name } = await createMenuItem(admin, {
    addOns: [{ catalogItemId: addOn.catalogItemId, price: "50" }],
    fields: { image: imageUrl("catalogItem", 7) },
    offer: { price: "100" },
  });
  const { itemDialog, slide } = await openGallery(page, name);
  const thumb = itemDialog.getByRole("button", { exact: true, name });
  const checkbox = itemDialog.getByRole("checkbox", {
    name: new RegExp(`^${addOn.name}`),
  });

  await expectShown(slide(name));
  await expect(thumb).toHaveCount(0);

  await checkbox.check();
  await expectShown(slide(addOn.name));

  await thumb.click();
  await expectShown(slide(name));

  await checkbox.uncheck();
  await expect(thumb).toHaveCount(0);
  await checkbox.check();
  await expectShown(slide(addOn.name));
  await expect(
    itemDialog
      .locator(".swiper-slide-thumb-active")
      .getByRole("button", { exact: true, name: addOn.name }),
  ).toBeVisible();
});
