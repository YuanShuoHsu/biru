import { expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";

import { CUSTOMER_STATE, clickUntilVisible } from "./fixtures";
import { type Admin, newAdmin } from "./menuItems";
import { claimPath, createPartner } from "./partners";

const { coupons, referral } = auth;

let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await newAdmin(playwright);
});

test.afterAll(() => admin.dispose());

test("asks a visitor to sign in and comes back to the offer", async ({
  page,
}) => {
  const { code } = await createPartner(admin);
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

  test("claims the offer into my coupons once", async ({ page }) => {
    const { code } = await createPartner(admin);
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
