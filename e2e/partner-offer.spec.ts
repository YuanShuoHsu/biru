import { type PlaywrightWorkerArgs, expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";

import {
  API_URL,
  CUSTOMER_STATE,
  PLATFORM_ADMIN_STATE,
  clickUntilVisible,
} from "./fixtures";

const { coupons, referral } = auth;

const claimPath = (code: string) => `/zh-TW/auth/coupons/claim?code=${code}`;

// 兩個瀏覽器共用同一個後端和會員，每個測試用自己的碼
const createPartnerCode = async (
  playwright: PlaywrightWorkerArgs["playwright"],
) => {
  const id = crypto.randomUUID().slice(0, 8).toUpperCase();
  const admin = await playwright.request.newContext({
    extraHTTPHeaders: { origin: "http://localhost:3000" },
    storageState: PLATFORM_ADMIN_STATE,
  });
  const create = async (path: string, data: object) => {
    const response = await admin.post(`${API_URL}/api/${path}`, { data });
    expect(response.ok()).toBe(true);

    return (await response.json()) as { id: string };
  };
  const plan = await create("partner-commission-plans", {
    commissionType: "percentage",
    commissionValue: 10,
    name: `E2E ${id}`,
  });
  const partner = await create("partners", {
    commissionPlanId: plan.id,
    name: `E2E ${id}`,
  });
  const code = `E2E${id}`;
  await create(`partners/${partner.id}/codes`, {
    code,
    discountType: "fixed",
    discountValue: 20,
  });
  await admin.dispose();

  return code;
};

test("asks a visitor to sign in and comes back to the offer", async ({
  page,
  playwright,
}) => {
  const code = await createPartnerCode(playwright);
  const clicked = page.waitForRequest(`**/api/partner-codes/${code}/clicks`);
  await page.goto(claimPath(code));

  await expect(page.getByText(code, { exact: true }).visible()).toBeVisible();
  await clicked;
  for (const name of [referral.invitation.signUp, referral.invitation.signIn])
    await expect(page.getByRole("link", { name, exact: true })).toHaveAttribute(
      "href",
      new RegExp(encodeURIComponent(`/auth/coupons/claim?code=${code}`)),
    );
});

test("says so when the link can't be used", async ({ page }) => {
  await page.goto(claimPath("E2E-MISSING"));

  await expect(
    page.getByText(coupons.partnerOffer.invalid).visible(),
  ).toBeVisible();
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("claims the offer into my coupons once", async ({
    page,
    playwright,
  }) => {
    const code = await createPartnerCode(playwright);
    await page.goto(claimPath(code));
    await clickUntilVisible(
      page.getByRole("button", { name: coupons.claim.label, exact: true }),
      page.getByText(coupons.claim.success.replace("{code}", code)),
    );

    await expect(page).toHaveURL(/\/auth\/coupons$/);
    await expect(page.getByText(code, { exact: true }).visible()).toBeVisible();

    await page.goto(claimPath(code));
    await expect(
      page.getByText(coupons.partnerOffer.refusal.alreadyClaimed).visible(),
    ).toBeVisible();
  });
});
