import { type Page, expect, test } from "@playwright/test";

import order from "../messages/zh-TW/order.json";
import tablet from "../messages/zh-TW/tablet.json";

import {
  API_URL,
  MENU_PATH,
  OWNER_STATE,
  STORE,
  addLatteWithOatMilk,
} from "./fixtures";

const TABLETS_URL = `${API_URL}/api/organizations/${STORE.slug}/tablets`;

const showsPairingCode = async (page: Page, show: () => Promise<unknown>) => {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url() === `${API_URL}/api/tablet-pairings`,
    ),
    show(),
  ]);
  const { code } = (await response.json()) as { code: string };
  await expect(
    page.getByRole("heading", { name: tablet.pairing.title }),
  ).toBeVisible();
  await expect(page.getByText(code, { exact: true })).toBeVisible();

  return code;
};

test("pairs a tablet, refuses card payments on it and returns to a new code once it is revoked", async ({
  baseURL,
  page,
  playwright,
}, testInfo) => {
  const owner = await playwright.request.newContext({
    extraHTTPHeaders: { origin: String(baseURL) },
    storageState: OWNER_STATE,
  });

  const code = await showsPairingCode(page, () => page.goto("/zh-TW/tablet"));
  await expect(
    page.getByRole("img", { name: tablet.pairing.qrCode }),
  ).toBeVisible();

  const name = `E2E ${testInfo.project.name}`;
  const approved = await owner.post(TABLETS_URL, {
    data: { code, name, purpose: "order" },
  });
  expect(approved.ok()).toBe(true);
  const { id } = (await approved.json()) as { id: string };

  await expect(page.getByText(tablet.paired)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { name: STORE.name })).toBeVisible();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await expect(
    page.getByText(tablet.purpose.order, { exact: true }),
  ).toBeVisible();

  const { payment } = order.checkout;
  await addLatteWithOatMilk(page);
  await page.goto(`${MENU_PATH}/checkout`);
  await expect(page.getByRole("radio", { name: payment.TWQR })).toBeEnabled();
  for (const method of [payment.ApplePay, payment.Credit])
    await expect(page.getByRole("radio", { name: method })).toBeDisabled();
  await page.goto("/zh-TW/tablet");
  await expect(page.getByText(tablet.paired)).toBeVisible();

  const nextCode = await showsPairingCode(page, async () => {
    const revoked = await owner.delete(`${TABLETS_URL}/${id}`);
    expect(revoked.ok()).toBe(true);
  });
  expect(nextCode).not.toBe(code);

  await owner.dispose();
});
