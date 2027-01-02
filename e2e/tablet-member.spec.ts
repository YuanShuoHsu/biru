import {
  type APIRequestContext,
  type Page,
  expect,
  test,
} from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import dialog from "../messages/zh-TW/dialog.json";
import order from "../messages/zh-TW/order.json";
import tablet from "../messages/zh-TW/tablet.json";

import { newAccount, registerMember } from "./accounts";
import {
  API_URL,
  COUNTER_PATH,
  CUSTOMER_STATE,
  LATTE_WITH_OAT_MILK_TOTAL,
  OWNER_STATE,
  PLATFORM_ADMIN_STATE,
  STORE,
  addLatteWithOatMilk,
  clickUntilVisible,
  fillCashCheckout,
  placeOrder,
  scanOrderQr,
} from "./fixtures";
import {
  addToCart,
  createPromotedItem,
  newAdmin,
  openMenuItem,
} from "./menuItems";
import { readQrCode } from "./qrCodes";
import { TABLETS_URL, TABLET_PATH, homeTitle, pairTablet } from "./tablets";

const DISCOUNT = 20;
const POINTS_COST = 1_000;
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
  navigator.mediaDevices.getUserMedia = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 480;
    const drawing = canvas.getContext("2d");
    setInterval(() => {
      if (!drawing) return;

      drawing.fillStyle = "white";
      drawing.fillRect(0, 0, canvas.width, canvas.height);
      const phone = document.querySelector<HTMLImageElement>("#e2e-phone");
      if (phone?.complete) drawing.drawImage(phone, 120, 40, 400, 400);
    }, 100);

    return canvas.captureStream(10);
  };
};

// Playwright 的 Linux WebKit 播不出畫布串流，影片的 readyState 一直是 0
// 略過影片和解碼（由 Chrome 測），直接交出 e2e-phone 的條碼內容，其餘流程照常跑
const barcodeWithoutCamera = () => {
  // WebKit 會回收 navigator.mediaDevices 再重建，裝在物件上的覆寫會消失
  MediaDevices.prototype.getUserMedia = async () => new MediaStream();
  HTMLMediaElement.prototype.play = async () => {};
  Object.defineProperty(HTMLMediaElement.prototype, "readyState", {
    get: () => HTMLMediaElement.HAVE_ENOUGH_DATA,
  });
  Object.assign(globalThis, {
    BarcodeDetector: class {
      static getSupportedFormats() {
        return Promise.resolve(["qr_code"]);
      }

      detect() {
        const phones =
          document.querySelectorAll<HTMLImageElement>("#e2e-phone");

        return Promise.resolve(
          [...phones].map(({ alt }) => ({ rawValue: alt })),
        );
      }
    },
  });
};

const installCamera = (page: Page) =>
  page.addInitScript(
    page.context().browser()?.browserType().name() === "webkit"
      ? barcodeWithoutCamera
      : canvasAsCamera,
  );

const createMemberCoupon = async (coupon: object = {}) => {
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
  expect(created.ok(), await created.text()).toBe(true);
  const { id } = (await created.json()) as { id: string };

  return { code, id };
};

const giveMemberCoupon = async (customer = member, coupon: object = {}) => {
  const { code, id } = await createMemberCoupon(coupon);
  const claimed = await customer.post(
    `${API_URL}/api/users/me/coupons/${id}/claim`,
  );
  expect(claimed.ok()).toBe(true);

  return code;
};

const giveMemberPoints = async (phone: Page) => {
  // 門市只能替在本店消費過的會員補點，先付一張訂單
  await scanOrderQr(phone, "counter");
  await phone.waitForURL(COUNTER_PATH);
  await addLatteWithOatMilk(phone, COUNTER_PATH);
  await phone.goto(`${COUNTER_PATH}/checkout`);
  await fillCashCheckout(phone);
  const { id: orderId } = await placeOrder(phone, COUNTER_PATH);
  const storeUrl = `${API_URL}/api/organizations/${STORE.slug}`;
  const paid = await owner.patch(
    `${storeUrl}/orders/transitions/OrderProcessing`,
    { data: { orderIds: [orderId] } },
  );
  expect(paid.ok(), await paid.text()).toBe(true);
  const given = await owner.post(`${storeUrl}/point-transactions/adjustments`, {
    data: {
      email: process.env.E2E_CUSTOMER_EMAIL,
      note: "E2E",
      points: POINTS_COST,
    },
  });
  expect(given.ok(), await given.text()).toBe(true);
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
  const { qrSvg, token } = (await barcode.json()) as {
    qrSvg: string;
    token: string;
  };
  await page.evaluate(
    async ({ svg, token }) => {
      const phone = new Image(400, 400);
      phone.id = "e2e-phone";
      phone.alt = token;
      phone.hidden = true;
      phone.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      document.body.append(phone);
      await phone.decode();
    },
    { svg: qrSvg, token },
  );
  await clickUntilVisible(
    page.getByRole("button", { name: tabletMember.scan }),
    page.getByRole("dialog", { name: tabletMember.scan }),
  );
  await expectMemberConfirmed(page, maskedName);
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

const redeemPoints = async (page: Page, code: string) => {
  const { redeem } = auth.points;
  const confirmation = page.getByRole("dialog", { name: redeem.label });
  await clickUntilVisible(
    page
      .getByRole("listitem")
      .filter({ hasText: code })
      .getByRole("button", { name: redeem.label }),
    confirmation,
  );
  await confirmation
    .getByRole("button", { exact: true, name: dialog.confirm })
    .click();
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
  await installCamera(page);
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

test("redeems points for a coupon while approving on the member's phone", async ({
  browser,
  page,
}, testInfo) => {
  test.slow();

  const phone = await browser.newPage({ storageState: CUSTOMER_STATE });
  await giveMemberPoints(phone);
  const { code } = await createMemberCoupon({
    isClaimable: false,
    pointsCost: POINTS_COST,
  });

  const tabletId = await openTabletCheckout(
    page,
    `E2E redeem ${testInfo.project.name}`,
  );
  await phone.goto(await openPhoneApproval(page));
  await redeemPoints(phone, code);
  await expect(phone.getByRole("radio", { name: code })).toBeChecked();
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

test("redeems points for a coupon on the store tablet after scanning the barcode", async ({
  browser,
  page,
}, testInfo) => {
  test.slow();

  const phone = await browser.newPage({ storageState: CUSTOMER_STATE });
  await giveMemberPoints(phone);
  await phone.close();
  const { code } = await createMemberCoupon({
    isClaimable: false,
    pointsCost: POINTS_COST,
  });
  await installCamera(page);
  const tabletId = await openTabletCheckout(
    page,
    `E2E points ${testInfo.project.name}`,
  );
  await scanMemberBarcode(page);

  await redeemPoints(page, code);
  await expect(
    page.getByText(auth.points.redeem.success.replace("{code}", code)),
  ).toBeVisible();
  await expect(couponField(page)).toHaveValue(code);
  await placeMemberOrder(page, code);

  const points = await member.get(`${API_URL}/api/users/me/points?limit=100`);
  const { transactions } = (await points.json()) as { transactions: object[] };
  expect(transactions).toContainEqual(
    expect.objectContaining({
      couponCode: code,
      points: -POINTS_COST,
      type: "redeem",
    }),
  );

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

  await installCamera(page);
  const tabletId = await openTabletCheckout(
    page,
    `E2E new member ${testInfo.project.name}`,
  );
  await expect(couponField(page)).toHaveValue("");

  const approvalPage = await phone.newPage();
  await approvalPage.goto(await openPhoneApproval(page));
  await expect(approvalPage.getByRole("radio", { name: code })).toBeChecked();
  await approvalPage.close();
  // 剛開過另一個分頁，iPhone 的鍵盤焦點不一定還在視窗裡，按 Esc 可能關不掉
  await page.getByRole("button", { name: dialog.close }).last().click();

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

  await installCamera(page);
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
    page.getByText(text, { exact: true }).visible().first();
  await expect(amount("$100")).toBeVisible();
  await scanMemberBarcode(page);
  await expect(amount("$80")).toBeVisible();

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

test("gives a member the points for the email they type on a store tablet, without telling whose email it is", async ({
  page,
}, testInfo) => {
  test.slow();

  const { id: tabletId } = await pairTablet(
    page,
    owner,
    `E2E email ${testInfo.project.name}`,
    "order",
  );
  await expect(homeTitle(page)).toBeVisible({ timeout: 15_000 });

  const menuPath = `${TABLET_PATH}/order/counter/${STORE.slug}`;
  const orderWithEmail = async (email: string) => {
    await addLatteWithOatMilk(page, menuPath);
    await page.goto(`${menuPath}/checkout`);
    await fillCashCheckout(page);
    const { customer } = checkout;
    await page
      .getByRole("textbox", { name: customer.telephone.label })
      .fill("");
    await page.getByRole("textbox", { name: customer.email.label }).fill(email);
    const { id } = await placeOrder(page, menuPath);

    const receipt = page
      .locator(".MuiCard-root")
      .filter({ hasText: order.complete.pickupNumber })
      .visible();
    await expect(receipt).toBeVisible();
    // 取餐號碼每張不同，其餘文字要一樣
    const shown = (await receipt.innerText()).replace(/\S*\d\S*/g, "#");
    await page.getByRole("button", { name: tablet.complete.done }).click();
    await expect(homeTitle(page)).toBeVisible();

    return { id, shown };
  };

  const asMember = await orderWithEmail(process.env.E2E_CUSTOMER_EMAIL ?? "");
  const asStranger = await orderWithEmail(newAccount().email);
  expect(asMember.shown).toBe(asStranger.shown);

  const orders = await member.get(`${API_URL}/api/users/me/orders?limit=100`);
  const { data } = (await orders.json()) as {
    data: { expectedPoints: number; id: string }[];
  };
  const mine = data.find(({ id }) => id === asMember.id);
  expect(mine?.expectedPoints).toBeGreaterThan(0);
  expect(data.map(({ id }) => id)).not.toContain(asStranger.id);

  await owner.delete(`${TABLETS_URL}/${tabletId}`);
});
