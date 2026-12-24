import { type APIRequestContext, type Page, expect } from "@playwright/test";

import tablet from "../messages/zh-TW/tablet.json";

import { API_URL, STORE } from "./fixtures";

export const TABLET_PATH = "/zh-TW/tablet";
export const TABLETS_URL = `${API_URL}/api/organizations/${STORE.slug}/tablets`;

export const showsPairingCode = async (
  page: Page,
  show: () => Promise<unknown>,
) => {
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

export const pairTablet = async (
  page: Page,
  owner: APIRequestContext,
  name: string,
  purpose: "order" | "waitlist",
) => {
  const code = await showsPairingCode(page, () => page.goto(TABLET_PATH));
  await expect(
    page.getByRole("img", { name: tablet.pairing.qrCode }),
  ).toBeVisible();

  const approved = await owner.post(TABLETS_URL, {
    data: { code, name, purpose },
  });
  expect(approved.ok()).toBe(true);
  const { id } = (await approved.json()) as { id: string };

  return { code, id };
};

export const homeTitle = (page: Page) =>
  page.getByRole("heading", { name: tablet.home.title });
