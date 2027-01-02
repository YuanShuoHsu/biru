import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { type Page, expect, test } from "@playwright/test";

import common from "../messages/zh-TW/common.json";
import order from "../messages/zh-TW/order.json";

import { MENU_PATH } from "./fixtures";
import {
  type Admin,
  CATALOG_PATH,
  createMenuItem,
  newAdmin,
  openMenuItem,
} from "./menuItems";

const { S3_PUBLIC_URL } = process.env;

const { media } = order.menuItem;

let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await newAdmin(playwright);
});

test.afterAll(() => admin?.dispose());

test.skip(
  !S3_PUBLIC_URL?.startsWith("http://localhost"),
  "needs e2e/storage.mts as the storage of biru-api",
);

test.skip(
  ({ browserName }) => browserName !== "chromium",
  "the fixture uses VP9, which Chromium plays without proprietary codecs",
);

const newImage = (kind: "catalogItem" | "catalogMedia") =>
  `${S3_PUBLIC_URL}/${kind}/${randomUUID().replaceAll("-", "").slice(0, 16)}.png`;

const FIXTURES = { model: "cube.glb", video: "portrait.mp4" };

const uploadMedia = async (type: keyof typeof FIXTURES) => {
  const body = await readFile(`e2e/fixtures/${FIXTURES[type]}`);
  const { headers, uploadUrl, url } = await admin.send<{
    headers: Record<string, string>;
    uploadUrl: string;
    url: string;
  }>("post", `${CATALOG_PATH}/media-uploads`, { size: body.length, type });
  expect((await fetch(uploadUrl, { body, headers, method: "PUT" })).ok).toBe(
    true,
  );

  return { image: newImage("catalogMedia"), type, url };
};

const openItem = async (page: Page, types: (keyof typeof FIXTURES)[]) => {
  const files = [];
  for (const type of types) files.push(await uploadMedia(type));
  const { name } = await createMenuItem(admin, {
    fields: { image: newImage("catalogItem"), media: files },
    offer: { price: "100" },
  });
  // 測試環境的儲存空間沒有預覽圖
  await page.route("**/_next/image?*", (route) =>
    route.fulfill({ path: "public/icon-192x192.png" }),
  );
  await page.goto(MENU_PATH);
  const itemDialog = await openMenuItem(page, name);
  const button = (label: string) =>
    itemDialog.getByRole("button", { exact: true, name: label });

  return {
    button,
    itemDialog,
    next: button(common.carousel.next),
    previous: button(common.carousel.previous),
    slides: itemDialog.locator("[data-image-key]"),
    urls: files.map(({ url }) => url),
    video: itemDialog.locator("video"),
  };
};

test("plays only the video on screen and keeps the sound on for the next one", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const { button, next, previous, slides, video } = await openItem(page, [
    "video",
    "video",
  ]);
  const isMuted = () => video.evaluate(({ muted }: HTMLVideoElement) => muted);
  const currentTime = () =>
    video.evaluate(({ currentTime }: HTMLVideoElement) => currentTime);

  await expect(slides).toHaveCount(3);
  await expect(video).toHaveCount(0);

  await next.click();
  await expect(video).toHaveCount(1);
  await expect.poll(currentTime).toBeGreaterThan(0);
  expect(await isMuted()).toBe(true);

  await button(media.unmute).click();
  await expect.poll(isMuted).toBe(false);

  await next.click();
  await expect(slides.nth(1).locator("video")).toHaveCount(0);
  await expect(slides.nth(2).locator("video")).toHaveCount(1);
  await expect.poll(currentTime).toBeGreaterThan(0);
  expect(await isMuted()).toBe(false);

  await video.click();
  await expect(button(media.play.video)).toBeVisible();

  await previous.click();
  await previous.click();
  await expect(video).toHaveCount(0);
});

test("waits for a tap before playing when motion is reduced", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { button, next, video } = await openItem(page, ["video"]);

  await next.click();
  await expect(video).toHaveJSProperty("paused", true);
  await button(media.play.video).click();
  await expect(button(media.pause.video)).toBeVisible();
  await expect
    .poll(() =>
      video.evaluate(({ currentTime }: HTMLVideoElement) => currentTime),
    )
    .toBeGreaterThan(0);
});

test("shows the preview image when a video or 3D model can't be loaded", async ({
  page,
}) => {
  for (const extension of ["mp4", "glb"])
    await page.route(`**/*.${extension}`, (route) => route.abort());
  const { button, itemDialog, next, slides } = await openItem(page, [
    "video",
    "model",
  ]);

  await next.click();
  await button(media.play.video).click();
  await expect(slides.nth(1).getByRole("img").last()).toBeInViewport();
  await expect(itemDialog.locator("video")).toHaveCount(0);

  const modelFailed = page.waitForEvent("requestfailed", (request) =>
    request.url().endsWith(".glb"),
  );
  await next.click();
  await modelFailed;
  await expect(itemDialog.locator("canvas")).toHaveCount(0);
  await expect(slides.nth(2).locator("img")).toBeInViewport();
});

test("draws the 3D model only while it is on screen", async ({ page }) => {
  test.slow();

  const { itemDialog, next, previous, slides } = await openItem(page, [
    "model",
  ]);
  const canvas = itemDialog.locator("canvas");
  const preview = slides.nth(1).locator("img:not(canvas img)");

  await expect(canvas).toHaveCount(0);
  await next.click();
  await expect(canvas).toBeVisible({ timeout: 30_000 });
  await expect(preview).toHaveCount(0, { timeout: 30_000 });

  await previous.click();
  await expect(canvas).toHaveCount(0);
  await expect(preview).toHaveCount(1);
});

const saveData = (page: Page) =>
  page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true },
    }),
  );

const downloadsOf = (page: Page, extension: string) => {
  const urls: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith(extension)) urls.push(request.url());
  });

  return urls;
};

test("downloads a video only after a tap when saving data", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await saveData(page);
  const downloads = downloadsOf(page, ".mp4");
  const { button, next } = await openItem(page, ["video"]);

  await next.click();
  await expect(button(media.play.video)).toBeVisible();
  expect(downloads).toEqual([]);

  await button(media.play.video).click();
  await expect(button(media.pause.video)).toBeVisible();
  await expect.poll(() => downloads.length).toBeGreaterThan(0);
});

test("downloads a 3D model only after a tap when saving data", async ({
  page,
}) => {
  test.slow();
  await saveData(page);
  const downloads = downloadsOf(page, ".glb");
  const { button, itemDialog, next } = await openItem(page, ["model"]);

  await next.click();
  await expect(button(media.viewModel)).toBeVisible();
  await expect(itemDialog.locator("canvas")).toHaveCount(0);
  expect(downloads).toEqual([]);

  await button(media.viewModel).click();
  await expect(itemDialog.locator("canvas")).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => downloads.length).toBeGreaterThan(0);
});

test("stops turning a 3D model on a tap but not on a drag", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const { button, itemDialog, next } = await openItem(page, ["model"]);

  await next.click();
  const canvas = itemDialog.locator("canvas");
  await expect(canvas).toBeVisible({ timeout: 30_000 });
  await expect(button(media.pause.model)).toBeVisible();

  const { height, width, x, y } = (await canvas.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 4, y + height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(button(media.pause.model)).toBeVisible();

  await page.mouse.click(x + width / 2, y + height / 2);
  await expect(button(media.play.model)).toBeVisible();

  await page.mouse.click(x + width / 2, y + height / 2);
  await expect(button(media.pause.model)).toBeVisible();
});

test("leaves the 3D model out when the browser can't draw it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  const { slides } = await openItem(page, ["model"]);

  await expect(slides).toHaveCount(1);
});
