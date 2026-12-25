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

const events: string[] = [];

test.beforeEach(({ page }) => {
  events.length = 0;
  page.on("console", (message) =>
    events.push(`${message.type()}: ${message.text().slice(0, 600)}`),
  );
  page.on("pageerror", (error) =>
    events.push(`pageerror: ${String(error.stack).slice(0, 1200)}`),
  );
  page.on("request", (request) => {
    if (request.isNavigationRequest() || request.headers().rsc)
      events.push(
        `${request.isNavigationRequest() ? "document" : "rsc"} ${request.headers()["next-router-prefetch"] ?? "-"} ${request.url().slice(21)}`,
      );
  });
  page.on("requestfailed", (request) =>
    events.push(`failed ${request.url()} ${request.failure()?.errorText}`),
  );
});

test.afterEach(async ({ page }, { expectedStatus, status }) => {
  if (status === expectedStatus) return;

  const outline = await page.evaluate(() => {
    const lines: string[] = [];
    const walk = (node: Node, depth: number) => {
      if (depth > 14 || lines.length > 220) return;
      node.childNodes.forEach((child) => {
        if (child instanceof Comment)
          lines.push(`${" ".repeat(depth)}<!--${child.data.slice(0, 20)}-->`);
        if (
          !(child instanceof HTMLElement) ||
          ["SCRIPT", "STYLE", "LINK"].includes(child.tagName)
        )
          return;
        const { height, width } = child.getBoundingClientRect();
        lines.push(
          `${" ".repeat(depth)}${child.tagName}#${child.id} ${getComputedStyle(child).display} ${child.getAttribute("style") ?? ""} ${child.hidden} ${Math.round(width)}x${Math.round(height)} ${(child.textContent ?? "").slice(0, 24)}`,
        );
        walk(child, depth + 1);
      });
    };
    walk(document.body, 0);
    return [location.href, document.visibilityState, ...lines].join("\n");
  });
  throw new Error([outline, ...events].join("\n"));
});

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
