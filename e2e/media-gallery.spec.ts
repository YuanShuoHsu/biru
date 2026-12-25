import { type Page, expect, test } from "@playwright/test";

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

const { imagePosition } = order.menuItem;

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
  imagePosition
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

const dump = (page: Page) =>
  page.evaluate(() => {
    const rect = (el: Element | null) => {
      if (!el) return null;
      const { x, y, width, height } = el.getBoundingClientRect();
      return [x, y, width, height].map((n) => Math.round(n * 10) / 10);
    };
    const strip = document.querySelector(".swiper-thumbs") as
      | (HTMLElement & { swiper: Record<string, unknown> })
      | null;
    const chain: unknown[] = [];
    for (let el: Element | null = strip; el && chain.length < 9; el = el.parentElement)
      chain.push([el.className.toString().slice(0, 60), rect(el), el.scrollLeft, el.scrollTop, el.scrollWidth]);
    const sw = strip?.swiper as Record<string, unknown>;
    return JSON.stringify({
      vw: [innerWidth, innerHeight, visualViewport?.scale, visualViewport?.offsetTop],
      chain,
      wrapper: (strip?.firstElementChild as HTMLElement)?.style.cssText,
      sw: sw && { size: sw.size, virtualSize: sw.virtualSize, snapGrid: sw.snapGrid, sizes: sw.slidesSizesGrid, translate: sw.translate, activeIndex: sw.activeIndex, visible: sw.visibleSlidesIndexes },
      thumbs: [...(strip?.querySelectorAll("button") ?? [])].map((b) => {
        const r = b.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return [b.ariaLabel, rect(b), rect(b.parentElement), hit?.tagName, hit?.className.toString().slice(0, 60)];
      }),
    });
  });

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
  await expect(second).toBeInViewport({ ratio: 1 });

  await modifier("Plain").check();
  await expect(second).toBeInViewport({ ratio: 1 });

  await modifier("Pearls").check();
  await expect(pearls).toBeInViewport({ ratio: 1 });
  // 新加的選項排在最前面，所以椰果的圖插在珍珠前面
  await modifier("Jelly").check();
  await expect(slide("Jelly")).toBeInViewport({ ratio: 1 });
  await expect(itemDialog.locator("[data-image-key]")).toHaveCount(5);

  const a = await dump(page);
  await page.waitForTimeout(1000);
  throw new Error(`DUMP1 ${a}\nDUMP1B ${await dump(page)}`);
  await next.click();
  await expect(pearls).toBeInViewport({ ratio: 1 });
  await modifier("Jelly").uncheck();
  await expect(slide("Jelly")).toHaveCount(0);
  await expect(pearls).toBeInViewport({ ratio: 1 });

  await modifier("Pearls").uncheck();
  await expect(cover).toBeInViewport({ ratio: 1 });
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

  await expect(slide(name)).toBeInViewport({ ratio: 1 });
  await expect(thumb).toHaveCount(0);

  await checkbox.check();
  await expect(slide(addOn.name)).toBeInViewport({ ratio: 1 });

  const a = await dump(page);
  await page.waitForTimeout(1000);
  throw new Error(`DUMP2 ${a}\nDUMP2B ${await dump(page)}`);
  await thumb.click();
  await expect(slide(name)).toBeInViewport({ ratio: 1 });

  await checkbox.uncheck();
  await expect(thumb).toHaveCount(0);
  await checkbox.check();
  await expect(slide(addOn.name)).toBeInViewport({ ratio: 1 });
  await expect(
    itemDialog
      .locator(".swiper-slide-thumb-active")
      .getByRole("button", { exact: true, name: addOn.name }),
  ).toBeVisible();
});
