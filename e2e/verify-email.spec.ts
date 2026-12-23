import { expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";

import { API_URL } from "./fixtures";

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

test("says the email is verified when the link finishes the verification", async ({
  page,
}) => {
  await page.route(verifyEmailUrl, (route) =>
    route.fulfill({ json: { status: true, user: null } }),
  );
  await page.goto("/zh-TW/auth/verify-email?email=new@e2e.test&token=e2e");

  await expect(page.getByText(auth.verifyEmail.verified.title)).toBeVisible();
});
