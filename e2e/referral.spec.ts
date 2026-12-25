import {
  type APIRequestContext,
  type PlaywrightWorkerArgs,
  expect,
  test,
} from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import common from "../messages/zh-TW/common.json";

import { registerMember } from "./accounts";
import {
  API_URL,
  CUSTOMER_STATE,
  PLATFORM_ADMIN_STATE,
  clickUntilVisible,
} from "./fixtures";

const { coupons, referral } = auth;
const REFERRAL_PATH = "/zh-TW/auth/referral";

let member: APIRequestContext;
let code: string;

const contextOf = (
  playwright: PlaywrightWorkerArgs["playwright"],
  storageState: string,
) =>
  playwright.request.newContext({
    extraHTTPHeaders: { origin: "http://localhost:3000" },
    storageState,
  });

test.beforeAll(async ({ playwright }) => {
  const admin = await contextOf(playwright, PLATFORM_ADMIN_STATE);
  const created = await admin.post(`${API_URL}/api/coupons`, {
    data: {
      code: `E2E${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      discountType: "fixed",
      discountValue: 20,
      isPublic: false,
      newCustomerOnly: true,
    },
  });
  expect(created.ok()).toBe(true);
  const saved = await admin.put(`${API_URL}/api/referral-settings`, {
    data: {
      isEnabled: true,
      monthlyRewardLimit: 10,
      referredCouponId: (await created.json()).id,
      referrerPoints: 5,
      referrerRewardType: "points",
    },
  });
  expect(saved.ok()).toBe(true);
  await admin.dispose();

  member = await contextOf(playwright, CUSTOMER_STATE);
  const mine = await member.get(`${API_URL}/api/users/me/referral`);
  ({ code } = (await mine.json()).referral);
});

test.afterAll(() => member.dispose());

test("carries the referral link through sign-up", async ({ page }) => {
  await page.goto(`${REFERRAL_PATH}?ref=${code}`);
  await clickUntilVisible(
    page.getByRole("link", { name: referral.invitation.signUp, exact: true }),
    page.getByRole("textbox", { name: auth.email.label }),
  );

  await expect(page).toHaveURL(/\/auth\/sign-up\?/);
  await expect(page.locator("body")).toContainText(referral.code, {
    useInnerText: true,
  });
  await expect(
    page.getByRole("textbox", { name: new RegExp(`^${referral.code}`) }),
  ).toHaveValue(code);
  await expect(
    page.getByRole("link", { name: auth.signIn.label, exact: true }),
  ).toHaveAttribute(
    "href",
    new RegExp(encodeURIComponent(`/auth/referral?ref=${code}`)),
  );
});

test("gives an invited member the first-order coupon once", async ({
  page,
}) => {
  // 註冊的限流要排隊等
  test.setTimeout(180_000);
  await registerMember(page);

  await page.goto(`${REFERRAL_PATH}?ref=${code}`);
  await clickUntilVisible(
    page.getByRole("button", { name: referral.bind.confirm, exact: true }),
    page.getByText(referral.bind.success),
  );
  await expect(page).toHaveURL(/\/auth\/coupons$/);
  await expect(
    page.getByText(
      [coupons.newCustomerOnly, coupons.source.referral].join(common.middleDot),
      { exact: true },
    ),
  ).toBeVisible();

  await page.goto(`${REFERRAL_PATH}?ref=${code}`);
  await expect(page.getByText(referral.invitation.ineligible)).toBeVisible();
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("shows the member's own code", async ({ page }) => {
    await page.goto(REFERRAL_PATH);

    await expect(page.getByText(code, { exact: true })).toBeVisible();
    await expect(
      page.getByRole("img", { name: referral.qrCode }),
    ).toBeVisible();
  });
});
