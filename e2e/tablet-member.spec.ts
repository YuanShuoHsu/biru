import { expect, test } from "@playwright/test";

import order from "../messages/zh-TW/order.json";

import {
  API_URL,
  CUSTOMER_STATE,
  LATTE_WITH_OAT_MILK_TOTAL,
  OWNER_STATE,
  PLATFORM_ADMIN_STATE,
  STORE,
  addLatteWithOatMilk,
  clickUntilVisible,
  fillCashCheckout,
} from "./fixtures";
import { TABLETS_URL, TABLET_PATH, homeTitle, pairTablet } from "./tablets";

const DISCOUNT = 20;
const { checkout } = order;
const { tabletMember } = checkout;

// 用畫布當平板的前鏡頭，畫出頁面上 id 為 e2e-phone 的圖
const canvasAsCamera = () => {
  const getUserMedia = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 480;
    const drawing = canvas.getContext("2d");
    const draw = () => {
      if (!drawing) return;

      drawing.fillStyle = "white";
      drawing.fillRect(0, 0, canvas.width, canvas.height);
      const phone = document.querySelector<HTMLImageElement>("#e2e-phone");
      if (phone?.complete) drawing.drawImage(phone, 120, 40, 400, 400);
    };
    // Linux 的 WebKit 可能停在第一格，第一格就要有圖
    draw();
    setInterval(draw, 100);

    return canvas.captureStream(10);
  };
  // Linux 的 WebKit 沒有 mediaDevices
  if (navigator.mediaDevices)
    navigator.mediaDevices.getUserMedia = getUserMedia;
  else
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia },
    });
};

test("spends a member's coupon on a store tablet after scanning their barcode", async ({
  baseURL,
  page,
  playwright,
}, testInfo) => {
  test.slow();

  const requestAs = (storageState: string) =>
    playwright.request.newContext({
      extraHTTPHeaders: { origin: String(baseURL) },
      storageState,
    });
  const admin = await requestAs(PLATFORM_ADMIN_STATE);
  const owner = await requestAs(OWNER_STATE);
  const member = await requestAs(CUSTOMER_STATE);

  const code = `E2E${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const created = await admin.post(`${API_URL}/api/coupons`, {
    data: {
      code,
      discountType: "fixed",
      discountValue: DISCOUNT,
      isClaimable: true,
    },
  });
  expect(created.ok()).toBe(true);
  const { id: couponId } = (await created.json()) as { id: string };
  const claimed = await member.post(
    `${API_URL}/api/users/me/coupons/${couponId}/claim`,
  );
  expect(claimed.ok()).toBe(true);

  await page.addInitScript(canvasAsCamera);
  const { id } = await pairTablet(
    page,
    owner,
    `E2E member ${testInfo.project.name}`,
    "order",
  );
  await expect(homeTitle(page)).toBeVisible({ timeout: 15_000 });
  const menuPath = `${TABLET_PATH}/order/counter/${STORE.slug}`;
  await addLatteWithOatMilk(page, menuPath);
  await page.goto(`${menuPath}/checkout`);
  await fillCashCheckout(page);

  const barcode = await member.get(`${API_URL}/api/users/me/member-barcode`);
  const { qrSvg } = (await barcode.json()) as { qrSvg: string };
  await page.evaluate(async (svg) => {
    const phone = new Image(400, 400);
    phone.id = "e2e-phone";
    phone.hidden = true;
    phone.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    document.body.append(phone);
    await phone.decode();
  }, qrSvg);
  await clickUntilVisible(
    page.getByRole("button", { name: tabletMember.scan }),
    page.getByRole("dialog", { name: tabletMember.scan }),
  );
  try {
    await expect(
      page.getByText(tabletMember.confirmed.replace("{name}", "E*r")),
    ).toBeVisible({ timeout: 30_000 });
  } catch (error) {
    const state = await page.evaluate(async () => {
      const video = document.querySelector("video");
      const lit = (source: CanvasImageSource) => {
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 480;
        const drawing = canvas.getContext("2d");
        drawing?.drawImage(source, 0, 0);

        return drawing
          ?.getImageData(0, 0, 640, 480)
          .data.filter((value, index) => index % 4 === 0 && value > 128).length;
      };

      return {
        dialog: document.querySelector("[role=dialog]")?.textContent,
        mediaDevices: String(navigator.mediaDevices),
        getUserMedia: String(navigator.mediaDevices?.getUserMedia).slice(0, 80),
        native: "BarcodeDetector" in globalThis,
        video: video && {
          currentTime: video.currentTime,
          height: video.videoHeight,
          lit: lit(video),
          paused: video.paused,
          readyState: video.readyState,
          stream: String(video.srcObject),
          width: video.videoWidth,
        },
        wasm: performance
          .getEntriesByType("resource")
          .filter(({ name }) => name.includes("zxing"))
          .map(({ duration, name }) => `${name} ${duration}`),
      };
    });
    throw new Error(`SCANNER ${JSON.stringify(state)}`, { cause: error });
  }

  const option = page.getByRole("option", { name: code });
  await clickUntilVisible(
    page.getByRole("combobox", { name: checkout.coupon.label }),
    option,
  );
  await option.click();

  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url() === `${API_URL}/api/organizations/${STORE.slug}/orders`,
    ),
    page.getByRole("button", { name: checkout.placeOrder }).click(),
  ]);
  expect(response.ok()).toBe(true);
  const { id: orderId, total } = (await response.json()) as {
    id: string;
    total: string;
  };
  expect(Number(total)).toBe(LATTE_WITH_OAT_MILK_TOTAL - DISCOUNT);

  const orders = await member.get(`${API_URL}/api/users/me/orders?limit=100`);
  const { data } = (await orders.json()) as {
    data: { discountCode: string | null; id: string }[];
  };
  expect(data).toContainEqual(
    expect.objectContaining({ discountCode: code, id: orderId }),
  );

  await owner.delete(`${TABLETS_URL}/${id}`);
  await Promise.all([admin, member, owner].map((context) => context.dispose()));
});
