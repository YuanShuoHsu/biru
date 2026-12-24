import {
  type APIRequestContext,
  type Page,
  expect,
  test,
} from "@playwright/test";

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

const scanMemberBarcode = async (page: Page, member: APIRequestContext) => {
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
  await expect(
    page.getByText(tabletMember.confirmed.replace("{name}", "E*r")),
  ).toBeVisible({ timeout: 30_000 });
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

  await scanMemberBarcode(page, member);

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

test("charges the member price on a store tablet after scanning the barcode", async ({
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
  const admin = await newAdmin(playwright);
  const owner = await requestAs(OWNER_STATE);
  const member = await requestAs(CUSTOMER_STATE);
  const { name } = await createPromotedItem(admin, { isMemberOnly: true });

  await page.addInitScript(canvasAsCamera);
  const { id } = await pairTablet(
    page,
    owner,
    `E2E member price ${testInfo.project.name}`,
    "order",
  );
  await expect(homeTitle(page)).toBeVisible({ timeout: 15_000 });
  const menuPath = `${TABLET_PATH}/order/counter/${STORE.slug}`;
  await page.goto(menuPath);
  await openMenuItem(page, name);
  await addToCart(page, name);
  await page.goto(`${menuPath}/checkout`);
  await fillCashCheckout(page);

  const amount = (text: string) =>
    page.getByText(text, { exact: true }).filter({ visible: true }).first();
  await expect(amount("TWD 100")).toBeVisible();
  await scanMemberBarcode(page, member);
  await expect(amount("TWD 80")).toBeVisible();

  const { id: orderId } = await placeOrder(page, menuPath);
  const placed = await owner.get(
    `${API_URL}/api/organizations/${STORE.slug}/orders/${orderId}`,
  );
  expect(Number(((await placed.json()) as { total: string }).total)).toBe(80);

  await owner.delete(`${TABLETS_URL}/${id}`);
  await admin.dispose();
  await Promise.all([member, owner].map((context) => context.dispose()));
});
