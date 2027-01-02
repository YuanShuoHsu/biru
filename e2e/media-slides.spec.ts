import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { type Page, expect, test } from "@playwright/test";

import order from "../messages/zh-TW/order.json";

import { API_URL } from "./fixtures";
import { type Admin, CATALOG_PATH, localized, newAdmin } from "./menuItems";

const { S3_PUBLIC_URL } = process.env;

const { media } = order.menuItem;

const HOME_PATH = "/zh-TW";
const ABOUT_PATH = "/zh-TW/company/about";

const id = randomUUID().slice(0, 8);
const ALTS = {
  image: `E2E image ${id}`,
  model: `E2E model ${id}`,
  video: `E2E video ${id}`,
};
const FIXTURES = { model: "cube.glb", video: "portrait.mp4" };

let admin: Admin;
const created: string[] = [];

test.describe.configure({ mode: "default" });

test.skip(
  !S3_PUBLIC_URL?.startsWith("http://localhost"),
  "needs e2e/storage.mts as the storage of biru-api",
);

test.skip(
  ({ browserName }) => browserName !== "chromium",
  "the fixture uses VP9, which Chromium plays without proprietary codecs",
);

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

  return { mediaType: type, mediaUrl: url };
};

test.beforeAll(async ({ playwright }) => {
  admin = await newAdmin(playwright);
  const video = await uploadMedia("video");
  const model = await uploadMedia("model");

  for (const [path, kind] of [
    ["/banners", "banner"],
    ["/store-photos", "storePhoto"],
  ])
    for (const [type, fields] of [
      ["video", video],
      ["model", { ...model, ...(kind === "banner" && { url: "/order" }) }],
      ["image", {}],
    ] as const) {
      const row = await admin.send<{ id: string }>("post", path, {
        ...fields,
        alt: localized(ALTS[type]),
        image: `${S3_PUBLIC_URL}/${kind}/${randomUUID().replaceAll("-", "").slice(0, 16)}.png`,
      });
      created.push(`${path}/${row.id}`);
    }
});

test.afterAll(async () => {
  for (const path of created)
    await admin.request.delete(`${API_URL}/api${path}`);
  await admin?.dispose();
});

test.beforeEach(async ({ page }) => {
  // 橫幅與門市照片在伺服器端快取一分鐘，剛新增的要等快取更新
  test.setTimeout(180_000);

  // 測試環境的儲存空間沒有預覽圖
  await page.route("**/_next/image?*", (route) =>
    route.fulfill({ path: "public/icon-192x192.png" }),
  );
});

const openSlides = async (page: Page, path: string) => {
  const slideOf = (type: keyof typeof ALTS) =>
    page
      .locator(".swiper-slide")
      .filter({ has: page.locator(`img[alt="${ALTS[type]}"]`) });
  await expect(async () => {
    await page.goto(path);
    await expect(slideOf("model")).toHaveCount(1, { timeout: 2_000 });
  }).toPass({ intervals: [5_000], timeout: 120_000 });
  await expect(page.locator(".swiper-initialized")).toHaveCount(1);

  return {
    canvas: page.locator("canvas[data-engine]"),
    model: slideOf("model"),
    preview: page.locator(`img[alt="${ALTS.model}"]`).locator("xpath=.."),
    video: slideOf("video"),
  };
};

const showSlide = (page: Page, type: keyof typeof ALTS) =>
  page.evaluate((alt) => {
    const slide = document
      .querySelector(`img[alt="${alt}"]`)!
      .closest(".swiper-slide")!;
    const { swiper } = slide.closest(".swiper") as HTMLElement & {
      swiper: {
        slideToLoop: (index: number) => void;
      };
    };
    swiper.slideToLoop(Number(slide.getAttribute("data-swiper-slide-index")));
  }, ALTS[type]);

const downloadsOf = (page: Page, extension: string) => {
  const urls: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith(extension)) urls.push(request.url());
  });

  return urls;
};

test("plays a banner video muted until it ends, then moves on and keeps the video", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // CI 用軟體畫 3D，會拖慢換頁，影片來不及暫停
  await page.route("**/*.glb", (route) => route.abort());
  const { video: slide } = await openSlides(page, HOME_PATH);
  const video = slide.locator("video");

  await showSlide(page, "video");
  await expect
    .poll(() =>
      video.evaluate(({ currentTime }: HTMLVideoElement) => currentTime),
    )
    .toBeGreaterThan(0);
  await expect(video).toHaveJSProperty("muted", true);
  await expect(slide).toHaveAttribute("data-swiper-autoplay", "2000");
  const element = await video.elementHandle();

  await expect(slide).not.toHaveClass(/swiper-slide-active/, {
    timeout: 15_000,
  });
  await expect(video).toHaveJSProperty("paused", true);

  await expect(slide).toHaveClass(/swiper-slide-active/, { timeout: 60_000 });
  await expect(video).toHaveJSProperty("paused", false);
  expect(
    await video.evaluate((current, first) => current === first, element),
  ).toBe(true);
});

test("turns the 3D banner on drag and opens its link only on a click", async ({
  page,
}) => {
  const { canvas, model, preview } = await openSlides(page, HOME_PATH);

  await showSlide(page, "model");
  await expect(preview).toHaveCSS("opacity", "0", { timeout: 30_000 });
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toBeVisible();

  const link = model.getByRole("link", { name: ALTS.model });
  const { height, width, x, y } = (await link.boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 4, y + height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(model).toHaveClass(/swiper-slide-active/);
  await expect(page).toHaveURL(HOME_PATH);

  // 減少動態效果時模型停著，正中央是播放鈕
  await link.click({ position: { x: width / 4, y: height / 4 } });
  await expect(page).toHaveURL(/\/order/);
});

test("turns the 3D banner instead of scrolling the page when swiped up or down", async ({
  page,
}) => {
  const { model, preview } = await openSlides(page, HOME_PATH);

  await showSlide(page, "model");
  await expect(preview).toHaveCSS("opacity", "0", { timeout: 30_000 });

  await expect(model.getByRole("link", { name: ALTS.model })).toHaveCSS(
    "touch-action",
    "none",
  );
});

test("keeps the banner on a paused video or 3D model until it plays again", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const slides = await openSlides(page, HOME_PATH);
  const carousel = page.locator(".swiper");
  const stateOf = () =>
    carousel.evaluate((element) => {
      const { swiper } = element as HTMLElement & {
        swiper: { animating: boolean; autoplay: { running: boolean } };
      };

      return {
        animating: swiper.animating,
        running: swiper.autoplay.running,
      };
    });
  const expectRunning = (running: boolean) =>
    expect.poll(stateOf).toMatchObject({ running });
  const buttonOf = (type: "model" | "video", action: "pause" | "play") =>
    slides[type].getByRole("button", {
      exact: true,
      name: media[action][type],
    });
  // 播放中的按鈕只給鍵盤用
  const pause = (type: "model" | "video") =>
    buttonOf(type, "pause").press("Enter");
  // 3D 的按鈕讓拖曳穿過去，由底下的連結判斷有沒有點到它
  const play = (type: "model" | "video") =>
    buttonOf(type, "play").click({ force: true });
  // 換張途中點擊，Playwright 會把輪播捲到兩張中間；slideToLoop 到下一格畫面才開始換，要先等這張變成目前的
  const settle = async (type: "model" | "video") => {
    // 觸控裝置按播放後會開始倒數換張，先停住倒數
    await carousel.evaluate((element) =>
      (
        element as HTMLElement & {
          swiper: { autoplay: { pause: () => void } };
        }
      ).swiper.autoplay.pause(),
    );
    await showSlide(page, type);
    await expect(slides[type]).toHaveClass(/swiper-slide-active/);
    await expect.poll(stateOf).toMatchObject({ animating: false });
  };

  // 滑鼠停在橫幅上時不會自動換張，才來得及按
  await carousel.hover();
  for (const type of ["video", "model"] as const) {
    await settle(type);
    await pause(type);
    await expectRunning(false);
    await play(type);
    await expectRunning(true);
  }
  await expect(page).toHaveURL(HOME_PATH);

  await settle("model");
  await pause("model");
  await expectRunning(false);
  await showSlide(page, "video");
  await expectRunning(true);
});

test("waits for a tap before playing a banner video when motion is reduced", async ({
  page,
}) => {
  const { video: slide } = await openSlides(page, HOME_PATH);
  const video = slide.locator("video");

  await showSlide(page, "video");
  await expect(video).toHaveJSProperty("paused", true);
  await slide.getByRole("button", { name: media.play.video }).click();
  await expect(
    slide.getByRole("button", { name: media.pause.video }),
  ).toBeVisible();
});

test("downloads a 3D banner only after a tap when saving data", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true },
    }),
  );
  const downloads = downloadsOf(page, ".glb");
  const { model, preview } = await openSlides(page, HOME_PATH);

  await showSlide(page, "model");
  const button = model.getByRole("button", { name: media.viewModel });
  await expect(button).toBeVisible();
  expect(downloads).toHaveLength(0);

  await button.click();
  await expect(preview).toHaveCSS("opacity", "0", { timeout: 30_000 });
});

test("shows the preview when the media of a banner can't be loaded", async ({
  page,
}) => {
  for (const extension of ["mp4", "glb"])
    await page.route(`**/*.${extension}`, (route) => route.abort());
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const failed = page.waitForEvent("requestfailed", {
    predicate: (request) => request.url().endsWith(".glb"),
    timeout: 150_000,
  });
  const { preview, video } = await openSlides(page, HOME_PATH);

  await showSlide(page, "video");
  await expect(video.locator("video")).toHaveCount(0);
  await showSlide(page, "model");
  await failed;
  await expect(preview).toHaveCSS("opacity", "1");
});

test("plays only the store photos on screen and draws every model on one canvas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const { canvas, preview, video: slide } = await openSlides(page, ABOUT_PATH);

  await showSlide(page, "video");
  await expect(slide.locator("video")).toHaveCount(1);
  await showSlide(page, "model");
  await expect(preview).toHaveCSS("opacity", "0", { timeout: 30_000 });
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toBeVisible();
});

test("keeps the store photos moving the way they were dragged", async ({
  page,
}) => {
  await page.route("**/*.glb", (route) => route.abort());
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openSlides(page, ABOUT_PATH);

  const autoplay = () =>
    page.evaluate(() => {
      const { swiper } = document.querySelector(
        ".swiper",
      ) as unknown as HTMLElement & {
        swiper: {
          autoplay: { running: boolean };
          params: { autoplay: { reverseDirection: boolean } };
        };
      };

      return {
        reversed: swiper.params.autoplay.reverseDirection,
        running: swiper.autoplay.running,
      };
    });
  expect(await autoplay()).toEqual({ reversed: false, running: true });

  await showSlide(page, "image");
  const { height, width, x, y } = (await page
    .locator(".swiper")
    .boundingBox())!;
  const drag = async (from: number, to: number) => {
    await page.mouse.move(x + width * from, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width * to, y + height / 2, { steps: 5 });
    await page.mouse.up();
  };

  await drag(0.4, 0.7);
  expect(await autoplay()).toEqual({ reversed: true, running: true });
  await drag(0.7, 0.4);
  expect(await autoplay()).toEqual({ reversed: false, running: true });
});

test("keeps sliding the banners when a slide change is taken back at once", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.route("**/*.glb", (route) => route.abort());
  await openSlides(page, HOME_PATH);

  const isPaused = () =>
    page.evaluate(() => {
      const { swiper } = document.querySelector(
        ".swiper",
      ) as unknown as HTMLElement & {
        swiper: { autoplay: { paused: boolean } };
      };

      return swiper.autoplay.paused;
    });
  await expect.poll(isPaused).toBe(false);
  await page.evaluate(() => {
    const { swiper } = document.querySelector(
      ".swiper",
    ) as unknown as HTMLElement & {
      swiper: { activeIndex: number; slideTo: (index: number) => void };
    };
    const { activeIndex } = swiper;
    swiper.slideTo(activeIndex === 0 ? 1 : 0);
    swiper.slideTo(activeIndex);
  });
  await expect.poll(isPaused).toBe(false);
});

test("keeps the store photos moving after the theme changes twice in a row", async ({
  page,
}) => {
  await page.route("**/*.glb", (route) => route.abort());
  await page.addInitScript(() => {
    const { setTimeout } = window;
    window.setTimeout = ((handler: () => void, delay?: number) =>
      setTimeout(handler, delay === 1 ? 1000 : delay)) as typeof setTimeout;
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openSlides(page, ABOUT_PATH);
  const animations = () =>
    page
      .locator(".swiper-wrapper")
      .evaluate((wrapper) => wrapper.getAnimations().length);
  const html = page.locator("html");

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html).toHaveClass(/dark/, { timeout: 15_000 });
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html).toHaveClass(/light/, { timeout: 15_000 });
  await expect.poll(animations, { timeout: 15_000 }).toBeGreaterThan(0);
});
