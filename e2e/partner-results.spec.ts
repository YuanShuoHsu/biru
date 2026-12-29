import { expect, test } from "@playwright/test";

import partnerResults from "../messages/zh-TW/partnerResults.json";

import { API_URL, PLATFORM_ADMIN_STATE } from "./fixtures";

const resultsPath = (token: string) => `/zh-TW/partner-results?token=${token}`;

test("shows a partner their results until the link is revoked", async ({
  page,
  playwright,
}) => {
  const id = crypto.randomUUID().slice(0, 8).toUpperCase();
  const admin = await playwright.request.newContext({
    extraHTTPHeaders: { origin: "http://localhost:3000" },
    storageState: PLATFORM_ADMIN_STATE,
  });
  const create = async (path: string, data: object) => {
    const response = await admin.post(`${API_URL}/api/${path}`, { data });
    expect(response.ok()).toBe(true);

    return (await response.json()) as { id: string; token: string };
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
  await create(`partners/${partner.id}/codes`, {
    code: `E2E${id}`,
    discountType: "fixed",
    discountValue: 20,
  });
  const { token } = await create(`partners/${partner.id}/results-link`, {});

  await page.goto(resultsPath(token));
  await expect(page.getByText(`E2E ${id}`).visible()).toBeVisible();
  await expect(page.getByText(`E2E${id}`).visible()).toBeVisible();
  await expect(
    page.getByText(partnerResults.noSettlements).visible(),
  ).toBeVisible();

  const revoked = await admin.delete(
    `${API_URL}/api/partners/${partner.id}/results-link`,
  );
  expect(revoked.ok()).toBe(true);
  await admin.dispose();
  await page.reload();
  await expect(page.getByText(partnerResults.invalid).visible()).toBeVisible();
});
