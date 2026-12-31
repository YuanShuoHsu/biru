import { type Page, type TestInfo, expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import dialogMessages from "../messages/zh-TW/dialog.json";

import {
  type Account,
  SETTINGS_PATH,
  accountMessage,
  newAccount,
  openSettingsDialog,
  postAuth,
  readMailLink,
  registerMember,
  signOut,
  submitAuth,
  submitSignIn,
} from "./accounts";
import { API_URL } from "./fixtures";

const { linkedAccounts, password } = auth.settings;
const GOOGLE_URL = /^https:\/\/accounts\.google\.com\//;

// 登入和重設密碼的限流要排隊等
test.describe.configure({ timeout: 180_000 });

// 測試環境連不到 Google，停在它的登入頁，之後自己帶著結果回到 biru-api
test.beforeEach(({ page }) =>
  page.route(GOOGLE_URL, (route) =>
    route.fulfill({ body: "Google", contentType: "text/html" }),
  ),
);

const returnFromGoogle = async (
  page: Page,
  result: Record<string, string>,
  message: string,
) => {
  await page.waitForURL(GOOGLE_URL);
  const { searchParams } = new URL(page.url());
  expect(searchParams.get("redirect_uri")).toBe(
    `${API_URL}/api/auth/callback/google`,
  );

  // 提示幾秒後會自己消失，所以換頁前就開始等
  await Promise.all([
    page.getByText(message).waitFor(),
    page.goto(
      `${API_URL}/api/auth/callback/google?${new URLSearchParams({
        ...result,
        state: searchParams.get("state") ?? "",
      })}`,
    ),
  ]);
};

test("explains a Google sign-in left open too long, then still opens the page asked for", async ({
  page,
}) => {
  const account = await registerMember(page);
  await signOut(page);
  await page.goto("/zh-TW/auth/orders");
  await page.waitForURL(/\/auth\/sign-in\?/);

  const started = await submitAuth(page, "sign-in/social", auth.google.signIn);
  expect(started.ok()).toBe(true);
  await page.waitForURL(GOOGLE_URL);
  // 瀏覽器只留 state cookie 5 分鐘，過期就會不見
  await page.context().clearCookies({ name: /\.state$/ });
  await returnFromGoogle(page, { code: "e2e" }, auth.oauthErrors.default);
  await expect(page).toHaveURL(
    /\/zh-TW\/auth\/sign-in\?redirectTo=(\/|%2F)auth(\/|%2F)orders$/,
  );

  expect((await submitSignIn(page, account)).ok()).toBe(true);
  await page.waitForURL(/\/zh-TW\/auth\/orders$/);
});

test("carries the email updates choice into a Google sign-up", async ({
  page,
}) => {
  // 頁面還沒接手前勾的不算，整段重試
  await expect(async () => {
    await page.goto("/zh-TW/auth/sign-up");
    const checkbox = page.getByRole("checkbox", { name: auth.emailUpdates });
    await expect(checkbox).not.toBeChecked();
    await checkbox.check();

    const started = await submitAuth(
      page,
      "sign-in/social",
      auth.google.signUp,
    );
    expect(started.ok()).toBe(true);
    expect(started.request().postDataJSON()).toMatchObject({
      additionalData: { emailSubscribed: true },
    });
  }).toPass();
});

// biru-api scripts/seed-e2e.ts 建立的 Google 會員，每次重試各用一位
const googleMemberOf = ({ project, retry }: TestInfo): Account => ({
  email: `google-${project.name.toLowerCase().replace(" ", "-")}-${retry}@e2e.test`,
  password: process.env.E2E_CUSTOMER_PASSWORD ?? "",
});

const signInWithoutPassword = async (page: Page, account: Account) => {
  const signedIn = await postAuth(page.request, "sign-in/email", account);
  expect(signedIn.ok()).toBe(true);

  const listed = await page.request.get(`${API_URL}/api/auth/list-accounts`);
  const accounts = (await listed.json()) as {
    id: string;
    providerId: string;
  }[];
  const credential = accounts.find(
    ({ providerId }) => providerId === "credential",
  );
  const removed = await postAuth(page.request, "unlink-account", {
    accountId: credential?.id,
  });
  expect(removed.ok()).toBe(true);
};

const unlinkGoogle = async (page: Page) => {
  await openSettingsDialog(page, linkedAccounts.unlink);

  return submitAuth(page, "unlink-account", dialogMessages.confirm);
};

test("creates a password for a member who signed up with Google, who can then unlink it", async ({
  page,
}, testInfo) => {
  const account = googleMemberOf(testInfo);
  const renewed = { ...newAccount(), email: account.email };
  await signInWithoutPassword(page, account);

  // 沒有密碼時 Google 是唯一的登入方式
  const refused = await unlinkGoogle(page);
  expect(refused.status()).toBe(400);
  const { message } = (await refused.json()) as { message: string };
  await expect(page.getByText(message)).toBeVisible();

  await page.goto(SETTINGS_PATH);
  await expect(page.getByText(password.noPassword.subtitle)).toBeVisible();
  const requested = await submitAuth(
    page,
    "request-password-reset",
    password.sendResetLink,
  );
  expect(requested.ok()).toBe(true);
  await expect(
    page.getByText(
      accountMessage(password.sendResetLinkSuccess, account.email),
    ),
  ).toBeVisible();

  await page.goto(await readMailLink(account.email, "reset-password"));
  const created = await submitAuth(
    page,
    "reset-password",
    auth.resetPassword.label,
    {
      [auth.newPassword.label]: renewed.password,
      [auth.confirmNewPassword.label]: renewed.password,
    },
  );
  expect(created.ok()).toBe(true);
  // 重設後會自動跳到登入頁，等它跳完再換頁，不然兩次換頁會互相打斷
  await page.waitForURL(/\/zh-TW\/auth\/sign-in\?/);
  expect((await submitSignIn(page, renewed)).ok()).toBe(true);
  await page.waitForURL(/\/zh-TW\/auth\/settings$/);
  // 網址會比畫面先換好，等畫面出來再換頁，不然 iPhone 會互相打斷
  await expect(
    page.getByRole("button", { name: linkedAccounts.unlink, exact: true }),
  ).toBeVisible();

  expect((await unlinkGoogle(page)).ok()).toBe(true);
  await expect(
    page.getByText(
      linkedAccounts.unlinkSuccess.replace("{provider}", "Google"),
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: password.changeLabel, exact: true }),
  ).toBeVisible();

  await openSettingsDialog(page, linkedAccounts.link);
  const linking = await submitAuth(page, "link-social", dialogMessages.confirm);
  expect(linking.ok()).toBe(true);
  await returnFromGoogle(
    page,
    { error: "access_denied" },
    auth.oauthErrors.access_denied,
  );
  await expect(page).toHaveURL(/\/zh-TW\/auth\/settings$/);
  await expect(
    page.getByRole("button", { name: linkedAccounts.link, exact: true }),
  ).toBeVisible();
});
