import { expect, test } from "@playwright/test";

import {
  networkErrorMessages,
  serverErrorMessages,
  tooManyRequestsMessages,
} from "../constants/errors";
import auth from "../messages/zh-TW/auth.json";

import { accountMessage } from "./accounts";
import { API_URL, clickUntilVisible, CUSTOMER_STATE } from "./fixtures";

const networkError = networkErrorMessages["zh-TW"];

test("lets the member retry when the connection drops", async ({ page }) => {
  const signInUrl = `${API_URL}/api/auth/sign-in/social`;
  await page.route(signInUrl, (route) => route.abort());
  await page.goto("/zh-TW/auth/sign-in");

  const googleButton = page.getByRole("button", { name: auth.google.signIn });
  await clickUntilVisible(googleButton, page.getByText(networkError).first());
  await expect(googleButton).toBeEnabled();

  await Promise.all([page.waitForRequest(signInUrl), googleButton.click()]);
});

test("translates the rate limit message", async ({ page }) => {
  await page.route(`${API_URL}/api/auth/sign-in/social`, (route) =>
    route.fulfill({
      json: { message: "Too many requests. Please try again later." },
      status: 429,
    }),
  );
  await page.goto("/zh-TW/auth/sign-in");

  await clickUntilVisible(
    page.getByRole("button", { name: auth.google.signIn }),
    page.getByText(tooManyRequestsMessages["zh-TW"]).first(),
  );
});

test("says to try again later when the server fails without a message", async ({
  page,
}) => {
  await page.route(`${API_URL}/api/auth/sign-in/social`, (route) =>
    route.fulfill({ status: 500 }),
  );
  await page.goto("/zh-TW/auth/sign-in");

  await clickUntilVisible(
    page.getByRole("button", { name: auth.google.signIn }),
    page.getByText(serverErrorMessages["zh-TW"]).first(),
  );
});

test.describe("signed in", () => {
  test.use({ storageState: CUSTOMER_STATE });

  test("stays signed in when the connection drops right after signing in", async ({
    page,
  }) => {
    const email = "member@e2e.test";
    await page.route(`${API_URL}/api/auth/sign-in/email`, (route) =>
      route.fulfill({ json: { redirect: false, token: "e2e", user: {} } }),
    );
    await page.route(`${API_URL}/api/auth/get-session`, (route) =>
      route.abort(),
    );
    await page.goto("/zh-TW/auth/sign-in");

    await page.getByRole("textbox", { name: auth.email.label }).fill(email);
    await page
      .getByRole("textbox", { name: auth.password.label, exact: true })
      .fill("password1");
    await clickUntilVisible(
      page.getByRole("button", { name: auth.signIn.label, exact: true }),
      page.getByText(accountMessage(auth.signIn.success, email)).first(),
    );
    await page.waitForURL("/zh-TW");

    await clickUntilVisible(
      page.getByRole("button", { name: auth.label, exact: true }),
      page.getByRole("menuitem", { name: auth.signOut.label }),
    );
  });
});
