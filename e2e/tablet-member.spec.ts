import {
  type APIRequestContext,
  type Page,
  expect,
  test,
} from "@playwright/test";
import {
  BarcodeDetector,
  ZXING_WASM_VERSION,
  prepareZXingModule,
} from "barcode-detector/ponyfill";
import { readFile } from "node:fs/promises";

import auth from "../messages/zh-TW/auth.json";
import order from "../messages/zh-TW/order.json";

import { registerMember } from "./accounts";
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
  placeOrder,
} from "./fixtures";
import {
  addToCart,
  createPromotedItem,
  newAdmin,
  openMenuItem,
} from "./menuItems";
import { TABLETS_URL, TABLET_PATH, homeTitle, pairTablet } from "./tablets";

const DISCOUNT = 20;
const { checkout } = order;
const { tabletMember } = checkout;
const { tabletApproval } = auth;

let admin: APIRequestContext;
let owner: APIRequestContext;
let member: APIRequestContext;

test.beforeAll(async ({ baseURL, playwright }) => {
  [admin, owner, member] = await Promise.all(
    [PLATFORM_ADMIN_STATE, OWNER_STATE, CUSTOMER_STATE].map((storageState) =>
      playwright.request.newContext({
        extraHTTPHeaders: { origin: String(baseURL) },
        storageState,
      }),
    ),
  );
});

test.afterAll(() =>
  Promise.all([admin, member, owner].map((context) => context.dispose())),
);

// 用畫布當平板的前鏡頭，畫出頁面上 id 為 e2e-phone 的圖
const canvasAsCamera = () => {
  // WebKit 會回收 navigator.mediaDevices 再重建，裝在物件上的覆寫會消失
  MediaDevices.prototype.getUserMedia = async () => {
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
};

// Node 沒有 DOMRectReadOnly，解碼套件回傳位置時會用到
const readQrCode = async (image: Buffer) => {
  Object.assign(globalThis, { DOMRectReadOnly: class {} });
  prepareZXingModule({
    overrides: {
      wasmBinary: new Uint8Array(
        await readFile(`public/zxing/${ZXING_WASM_VERSION}/zxing_reader.wasm`),
      ).buffer,
    },
  });
  const [code] = await new BarcodeDetector({ formats: ["qr_code"] }).detect(
    new Blob([new Uint8Array(image)]),
  );

  return code.rawValue;
};

const giveMemberCoupon = async (customer = member, coupon: object = {}) => {
  const code = `E2E${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const created = await admin.post(`${API_URL}/api/coupons`, {
    data: {
      code,
      discountType: "fixed",
      discountValue: DISCOUNT,
      isClaimable: true,
      ...coupon,
    },
  });
  expect(created.ok()).toBe(true);
  const { id } = (await created.json()) as { id: string };
  const claimed = await customer.post(
    `${API_URL}/api/users/me/coupons/${id}/claim`,
  );
  expect(claimed.ok()).toBe(true);

  return code;
};

const openTabletCheckout = async (
  page: Page,
  name: string,
  addItem = addLatteWithOatMilk,
) => {
  const { id } = await pairTablet(page, owner, name, "order");
  await expect(homeTitle(page)).toBeVisible({ timeout: 15_000 });
  const menuPath = `${TABLET_PATH}/order/counter/${STORE.slug}`;
  await addItem(page, menuPath);
  await page.goto(`${menuPath}/checkout`);
  await fillCashCheckout(page);

  return id;
};

const expectMemberConfirmed = (page: Page, maskedName = "E*r") =>
  expect(
    page.getByText(tabletMember.confirmed.replace("{name}", maskedName)),
  ).toBeVisible({ timeout: 30_000 });

const scanMemberBarcode = async (
  page: Page,
  customer = member,
  maskedName?: string,
) => {
  const barcode = await customer.get(`${API_URL}/api/users/me/member-barcode`);
  const { qrSvg } = (await barcode.json()) as { qrSvg: string };
  await page.evaluate(async (svg) => {
    const phone = new Image(400, 400);
    phone.id = "e2e-phone";
    phone.hidden = true;
    phone.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    document.body.append(phone);
    await phone.decode();
  }, qrSvg);
  const events: string[] = [];
  page.on("response", async (response) => {
    if (/redemption|zxing|member-grants/.test(response.url()))
      events.push(
        `${response.request().method()} ${new URL(response.url()).pathname} ${response.status()} ${response.ok() ? "" : await response.text().catch(() => "")}`,
      );
  });
  page.on("pageerror", (error) => events.push(`pageerror ${error.message}`));
  await clickUntilVisible(
    page.getByRole("button", { name: tabletMember.scan }),
    page.getByRole("dialog", { name: tabletMember.scan }),
  );
  const probe = () =>
    page.evaluate(() => {
      const video = document.querySelector("video");
      const track = (video?.srcObject as MediaStream | null)?.getTracks()[0];

      return {
        currentTime: video?.currentTime,
        dialogs: [...document.querySelectorAll("[role=dialog]")].map(
          ({ textContent }) => textContent,
        ),
        hidden: document.hidden,
        muted: track?.muted,
        now: Date.now(),
        paused: video?.paused,
        phones: document.querySelectorAll("#e2e-phone").length,
        readyState: video?.readyState,
        size: [video?.videoWidth, video?.videoHeight],
        text: document.body.innerText.slice(0, 1500),
        track: track?.readyState,
      };
    });
  const opened = await probe();
  try {
    await expectMemberConfirmed(page, maskedName);
    console.log("SCAN-OK", JSON.stringify({ events, opened }));
  } catch {
    throw new Error(
      `SCAN-FAILED ${JSON.stringify({ events, failed: await probe(), opened })}`,
    );
  }
};

const openPhoneApproval = async (page: Page) => {
  const qrCode = page.getByRole("img", { name: tabletMember.approvalQrCode });
  await clickUntilVisible(
    page.getByRole("button", { name: tabletMember.approveOnPhone }),
    qrCode,
  );
  const { pathname, search } = new URL(
    await readQrCode(await qrCode.screenshot({ animations: "disabled" })),
  );

  return `${pathname}${search}`;
};

const couponField = (page: Page) =>
  page.getByRole("combobox", { name: checkout.coupon.label });

const placeMemberOrder = async (
  page: Page,
  code: string,
  customer = member,
) => {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url() === `${API_URL}/api/organizations/${STORE.slug}/orders`,
    ),
    page.getByRole("button", { name: checkout.placeOrder }).click(),
  ]);
  expect(response.ok()).toBe(true);
  const { id, total } = (await response.json()) as {
    id: string;
    total: string;
  };
  expect(Number(total)).toBe(LATTE_WITH_OAT_MILK_TOTAL - DISCOUNT);

  const orders = await customer.get(`${API_URL}/api/users/me/orders?limit=100`);
  const { data } = (await orders.json()) as {
    data: { discountCode: string | null; id: string }[];
  };
  expect(data).toContainEqual(
    expect.objectContaining({ discountCode: code, id }),
  );
};

test("spends a member's coupon on a store tablet after scanning their barcode", async ({
  page,
}, testInfo) => {
  test.slow();

  const code = await giveMemberCoupon();
  await page.addInitScript(canvasAsCamera);
  const tabletId = await openTabletCheckout(
    page,
    `E2E member ${testInfo.project.name}`,
  );

  await scanMemberBarcode(page);

  const option = page.getByRole("option", { name: code });
  await clickUntilVisible(couponField(page), option);
  await option.click();
  await placeMemberOrder(page, code);

  await owner.delete(`${TABLETS_URL}/${tabletId}`);
});

test("spends a member's coupon on a store tablet after approving on their phone", async ({
  browser,
  page,
}, testInfo) => {
  test.slow();

  const code = await giveMemberCoupon();
  const tabletId = await openTabletCheckout(
    page,
    `E2E approval ${testInfo.project.name}`,
  );

  const approvalPath = await openPhoneApproval(page);
  const phone = await browser.newPage({ storageState: CUSTOMER_STATE });
  await phone.goto(approvalPath);
  await phone.getByRole("radio", { name: code }).check();
  await expect(
    phone.getByText(String(LATTE_WITH_OAT_MILK_TOTAL - DISCOUNT)),
  ).toBeVisible();
  await phone
    .getByRole("button", { exact: true, name: tabletApproval.approve })
    .click();
  await expect(phone.getByText(tabletApproval.approved)).toBeVisible();
  await phone.close();

  await expectMemberConfirmed(page);
  await expect(couponField(page)).toHaveValue(code);
  await placeMemberOrder(page, code);

  await owner.delete(`${TABLETS_URL}/${tabletId}`);
});

test("offers a new member's first-purchase coupon on a store tablet", async ({
  baseURL,
  browser,
  page,
}, testInfo) => {
  test.slow();

  const phone = await browser.newContext({
    extraHTTPHeaders: { origin: String(baseURL) },
  });
  await registerMember(await phone.newPage());
  const code = await giveMemberCoupon(phone.request, { newCustomerOnly: true });

  await page.addInitScript(canvasAsCamera);
  const tabletId = await openTabletCheckout(
    page,
    `E2E new member ${testInfo.project.name}`,
  );
  await expect(couponField(page)).toHaveValue("");

  const approvalPage = await phone.newPage();
  await approvalPage.goto(await openPhoneApproval(page));
  await expect(approvalPage.getByRole("radio", { name: code })).toBeChecked();
  await approvalPage.close();
  await page.keyboard.press("Escape");

  await scanMemberBarcode(page, phone.request, "E*E");
  await expect(couponField(page)).toHaveValue(code);
  await placeMemberOrder(page, code, phone.request);

  await owner.delete(`${TABLETS_URL}/${tabletId}`);
  await phone.close();
});

test("charges the member price on a store tablet after scanning the barcode", async ({
  page,
  playwright,
}, testInfo) => {
  test.slow();

  const promotionAdmin = await newAdmin(playwright);
  const { name } = await createPromotedItem(promotionAdmin, {
    isMemberOnly: true,
  });
  await promotionAdmin.dispose();

  await page.addInitScript(canvasAsCamera);
  const tabletId = await openTabletCheckout(
    page,
    `E2E member price ${testInfo.project.name}`,
    async (page, menuPath) => {
      await page.goto(String(menuPath));
      await openMenuItem(page, name);
      await addToCart(page, name);
    },
  );

  const amount = (text: string) =>
    page.getByText(text, { exact: true }).filter({ visible: true }).first();
  await expect(amount("TWD 100")).toBeVisible();
  await scanMemberBarcode(page);
  await expect(amount("TWD 80")).toBeVisible();

  const { id } = await placeOrder(
    page,
    `${TABLET_PATH}/order/counter/${STORE.slug}`,
  );
  const placed = await owner.get(
    `${API_URL}/api/organizations/${STORE.slug}/orders/${id}`,
  );
  expect(Number(((await placed.json()) as { total: string }).total)).toBe(80);

  await owner.delete(`${TABLETS_URL}/${tabletId}`);
});
