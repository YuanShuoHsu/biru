import { type Page, expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import dialog from "../messages/zh-TW/dialog.json";
import tablet from "../messages/zh-TW/tablet.json";

import { registerMember } from "./accounts";
import {
  API_URL,
  CUSTOMER_STATE,
  OWNER_STATE,
  STORE,
  clickUntilVisible,
} from "./fixtures";

const { memberBarcode } = auth;
const MEMBER_BARCODE_PATH = "/zh-TW/auth/member-barcode";
const MEMBER_BARCODE_URL = `${API_URL}/api/users/me/member-barcode`;

test("asks for a sign-in before showing the member barcode", async ({
  page,
}) => {
  await page.goto(MEMBER_BARCODE_PATH);

  await page.waitForURL(
    ({ pathname, searchParams }) =>
      pathname === "/zh-TW/auth/sign-in" &&
      searchParams.get("redirectTo") === "/auth/member-barcode",
  );
});

const nextBarcode = async (
  page: Page,
  action: () => Promise<unknown>,
  path = "",
) => {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() !== "OPTIONS" &&
        response.url() === `${MEMBER_BARCODE_URL}${path}`,
    ),
    action(),
  ]);
  expect(response.ok()).toBe(true);

  return (await response.json()) as { qrSvg: string; token: string };
};

const expectQrCode = (page: Page, { qrSvg }: { qrSvg: string }) =>
  expect(page.getByRole("img", { name: memberBarcode.qrCode })).toHaveAttribute(
    "src",
    `data:image/svg+xml,${encodeURIComponent(qrSvg)}`,
  );

// 重設會讓這位會員的其他條碼失效，所以用自己的會員
test("refreshes and resets the barcode", async ({ page }) => {
  // 註冊的限流要排隊等
  test.setTimeout(180_000);
  await registerMember(page);
  const first = await nextBarcode(page, () => page.goto(MEMBER_BARCODE_PATH));
  await expectQrCode(page, first);

  const refreshed = await nextBarcode(page, () =>
    page.getByRole("button", { name: memberBarcode.refresh }).click(),
  );
  expect(refreshed.token).not.toBe(first.token);
  await expectQrCode(page, refreshed);

  const confirm = page.getByRole("dialog", {
    name: memberBarcode.reset.label,
  });
  await clickUntilVisible(
    page.getByRole("button", { name: memberBarcode.reset.label }),
    confirm,
  );
  const renewed = await nextBarcode(
    page,
    () => confirm.getByRole("button", { name: dialog.confirm }).click(),
    "/reset",
  );
  await expectQrCode(page, renewed);
  await expect(page.getByText(memberBarcode.reset.success)).toBeVisible();
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("tells the member as soon as a store tablet uses the barcode", async ({
    baseURL,
    browser,
    page,
    playwright,
  }) => {
    const tabletPage = await browser.newPage();
    const [pairing] = await Promise.all([
      tabletPage.waitForResponse(`${API_URL}/api/tablet-pairings`),
      tabletPage.goto("/zh-TW/tablet"),
    ]);
    const { code } = (await pairing.json()) as { code: string };
    const owner = await playwright.request.newContext({
      extraHTTPHeaders: { origin: String(baseURL) },
      storageState: OWNER_STATE,
    });
    const tabletsUrl = `${API_URL}/api/organizations/${STORE.slug}/tablets`;
    const approved = await owner.post(tabletsUrl, {
      data: { code, name: "E2E member barcode", purpose: "order" },
    });
    expect(approved.ok()).toBe(true);
    const { id } = (await approved.json()) as { id: string };
    await expect(
      tabletPage.getByRole("heading", { name: tablet.home.title }),
    ).toBeVisible({ timeout: 15_000 });

    const { token } = await nextBarcode(page, () =>
      page.goto(MEMBER_BARCODE_PATH),
    );

    const redeemed = await tabletPage.request.post(
      `${API_URL}/api/tablets/current/member-barcode-redemptions`,
      {
        data: {
          items: [
            { addOns: [], menuItemId: "latte", modifiers: {}, quantity: 1 },
          ],
          mode: "counter",
          token,
        },
      },
    );
    expect(redeemed.ok()).toBe(true);

    await expect(
      page.getByText(memberBarcode.used.replace("{organization}", STORE.name)),
    ).toBeVisible();

    await owner.delete(`${tabletsUrl}/${id}`);
    await owner.dispose();
    await tabletPage.close();
  });
});
