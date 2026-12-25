import { expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";

import { API_URL, CUSTOMER_STATE } from "./fixtures";

const verifyEmailUrl = (url: URL) =>
  url.href.startsWith(`${API_URL}/api/auth/verify-email?`);

test("asks for the second email after the current address confirms a change", async ({
  page,
}) => {
  await page.route(verifyEmailUrl, (route) =>
    route.fulfill({ json: { status: true } }),
  );
  await page.goto("/zh-TW/auth/verify-email?email=old@e2e.test&token=e2e");

  await expect(
    page.getByText(auth.verifyEmail.changeConfirmed.title),
  ).toBeVisible();
  await expect(page.getByText(auth.verifyEmail.verified.title)).toBeHidden();
});

test("asks to sign in when the link was used before on another device", async ({
  page,
}) => {
  await page.route(verifyEmailUrl, (route) =>
    route.fulfill({ json: { status: true, user: null } }),
  );
  await page.goto("/zh-TW/auth/verify-email?email=new@e2e.test&token=e2e");

  await expect(page.getByText(auth.verifyEmail.verified.title)).toBeVisible();
  await expect(
    page.getByText(auth.verifyEmail.verifiedSignedOut.subtitle),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: auth.signIn.label }).last(),
  ).toHaveAttribute("href", "/zh-TW/auth/sign-in");
});

test.describe("as a member", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("says the email is verified and moves on when signed in", async ({
    page,
  }) => {
    await page.route(verifyEmailUrl, (route) =>
      route.fulfill({ json: { status: true, user: null } }),
    );
    await page.goto("/zh-TW/auth/verify-email?email=new@e2e.test&token=e2e");

    await expect(
      page.getByText(auth.verifyEmail.verified.subtitle),
    ).toBeVisible();
    await page.waitForURL(({ pathname }) => pathname === "/zh-TW");
  });
});

test("sends members back to their settings when an email change link has expired", async ({
  page,
}) => {
  await page.route(verifyEmailUrl, (route) =>
    route.fulfill({
      json: { code: "TOKEN_EXPIRED", message: "expired" },
      status: 401,
    }),
  );
  for (const requestType of [
    "change-email-confirmation",
    "change-email-verification",
  ]) {
    const payload = Buffer.from(JSON.stringify({ requestType })).toString(
      "base64url",
    );
    await page.goto(
      `/zh-TW/auth/verify-email?email=old@e2e.test&token=e2e.${payload}.e2e`,
    );

    await expect(
      page.getByText(auth.verifyEmail.changeFailed.subtitle),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: auth.settings.label }),
    ).toHaveAttribute("href", "/zh-TW/auth/settings");
    await expect(
      page.getByRole("button", { name: auth.verifyEmail.actions }),
    ).toBeHidden();
  }
});

test("offers to resend the verification email when its link has expired", async ({
  page,
}) => {
  await page.route(verifyEmailUrl, (route) =>
    route.fulfill({
      json: { code: "TOKEN_EXPIRED", message: "expired" },
      status: 401,
    }),
  );
  await page.goto("/zh-TW/auth/verify-email?email=new@e2e.test&token=e2e");

  await expect(
    page.getByRole("button", { name: auth.verifyEmail.actions }),
  ).toBeVisible();
});
