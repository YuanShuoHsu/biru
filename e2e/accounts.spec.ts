import { expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import dialogMessages from "../messages/zh-TW/dialog.json";

import {
  SETTINGS_PATH,
  accountMessage,
  expectRejected,
  expectSignedIn,
  newAccount,
  openSettingsDialog,
  postAuth,
  readMailCode,
  readMailLink,
  registerMember,
  secretOf,
  signIn,
  signOut,
  submitAuth,
  submitSignIn,
  totpOf,
} from "./accounts";
import { API_URL, OWNER_STATE, STORE } from "./fixtures";

const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL ?? "http://localhost:3002";

// 登入、註冊和重設密碼的限流要排隊等
test.describe.configure({ timeout: 180_000 });

test("signs up, verifies the email and signs in", async ({ page }) => {
  const account = newAccount();

  await page.goto("/zh-TW/auth/sign-up");
  const signedUp = await submitAuth(page, "sign-up/email", auth.signUp.label, {
    [auth.firstName.label]: "E2E",
    [auth.email.label]: account.email,
    [auth.password.label]: account.password,
    [auth.confirmPassword.label]: account.password,
  });
  expect(signedUp.ok()).toBe(true);
  await expect(
    page.getByText(auth.verifyEmail.default.title).visible(),
  ).toBeVisible();

  const unverified = await postAuth(page.request, "sign-in/email", account);
  expect(unverified.status()).toBe(403);

  await page.goto(await readMailLink(account.email, "verify-email"));
  await expect(page.getByText(auth.verifyEmail.verified.title)).toBeVisible();

  await signOut(page);
  expect((await signIn(page, account)).ok()).toBe(true);
  await expectSignedIn(page, account);
});

test("sends the verification email of another account without waiting", async ({
  page,
}) => {
  const accounts = [newAccount(), newAccount()];

  for (const account of accounts) {
    const signedUp = await postAuth(page.request, "sign-up/email", {
      ...account,
      emailSubscribed: false,
      firstName: "E2E",
      lang: "zh-TW",
      lastName: "",
      name: "E2E",
    });
    expect(signedUp.ok()).toBe(true);

    const [requested] = await Promise.all([
      page.waitForRequest(`${API_URL}/api/auth/send-verification-email`),
      signIn(page, account),
    ]);
    expect(requested.postDataJSON()).toMatchObject({ email: account.email });
    await page.waitForURL(/\/auth\/verify-email/);
  }
});

test("lets a mistyped email be corrected right after requesting a reset", async ({
  page,
}) => {
  await page.goto("/zh-TW/auth/forgot-password");
  const requested = await submitAuth(
    page,
    "request-password-reset",
    auth.sendPasswordResetLink,
    { [auth.email.label]: newAccount().email },
  );
  expect(requested.ok()).toBe(true);

  const submit = page.getByRole("button", {
    name: auth.sendPasswordResetLink,
    exact: true,
  });
  await expect(submit).toBeHidden();
  await page
    .getByRole("textbox", { name: auth.email.label })
    .fill(newAccount().email);
  await expect(submit).toBeEnabled();
});

test("resets a forgotten password from the emailed link", async ({ page }) => {
  const account = await registerMember(page);
  const renewed = { ...newAccount(), email: account.email };
  await signOut(page);

  await page.goto("/zh-TW/auth/forgot-password");
  const requested = await submitAuth(
    page,
    "request-password-reset",
    auth.sendPasswordResetLink,
    { [auth.email.label]: account.email },
  );
  expect(requested.ok()).toBe(true);
  await expect(
    page.getByText(accountMessage(auth.forgotPassword.success, account.email)),
  ).toBeVisible();

  const link = await readMailLink(account.email, "reset-password");
  await page.goto(link);
  const reset = await submitAuth(
    page,
    "reset-password",
    auth.resetPassword.label,
    {
      [auth.newPassword.label]: renewed.password,
      [auth.confirmNewPassword.label]: renewed.password,
    },
  );
  expect(reset.ok()).toBe(true);
  await expect(page.getByText(auth.resetPassword.success)).toBeVisible();
  // 重設後會自動跳到登入頁，直接在那一頁登入，再換一次頁會互相打斷
  await page.waitForURL(/\/zh-TW\/auth\/sign-in$/);

  await expectRejected(page, await submitSignIn(page, account));
  expect((await signIn(page, renewed)).ok()).toBe(true);
  await expectSignedIn(page, account);

  const reused = await postAuth(page.request, "reset-password", {
    newPassword: account.password,
    token: new URL(link).searchParams.get("token"),
  });
  expect(reused.status()).toBe(400);
});

test("changes the password and signs out the other devices", async ({
  browser,
  page,
}) => {
  const { password: settings } = auth.settings;
  const account = await registerMember(page);
  const renewed = { ...newAccount(), email: account.email };

  const otherContext = await browser.newContext();
  const otherPage = await otherContext.newPage();
  const signedIn = await postAuth(
    otherContext.request,
    "sign-in/email",
    account,
  );
  expect(signedIn.ok()).toBe(true);
  await otherPage.goto(SETTINGS_PATH);
  await expect(otherPage).toHaveURL(SETTINGS_PATH);

  const dialog = await openSettingsDialog(page, settings.changeLabel);
  await dialog
    .getByRole("textbox", { name: settings.currentLabel, exact: true })
    .fill(account.password);
  await dialog
    .getByRole("textbox", { name: auth.newPassword.label, exact: true })
    .fill(renewed.password);
  await dialog
    .getByRole("textbox", { name: auth.confirmNewPassword.label, exact: true })
    .fill(renewed.password);
  await dialog
    .getByRole("checkbox", { name: settings.revokeOtherSessions })
    .check();
  const changed = await submitAuth(page, "change-password", settings.update);
  expect(changed.ok()).toBe(true);
  await expect(page.getByText(settings.success)).toBeVisible();

  await otherPage.reload();
  await expect(otherPage).toHaveURL(/\/zh-TW\/auth\/sign-in\?/);
  await otherContext.close();
  await page.reload();
  await expect(page).toHaveURL(SETTINGS_PATH);

  await signOut(page);
  await expectRejected(page, await signIn(page, account));
  expect((await signIn(page, renewed)).ok()).toBe(true);
  await expectSignedIn(page, account);
});

test("turns on two-step verification and uses each backup code once", async ({
  browserName,
  context,
  page,
}) => {
  if (browserName === "chromium")
    await context.grantPermissions(["clipboard-write"]);

  const { backupCodes, enable } = auth.settings.twoFactor;
  const { backupCode } = auth.twoFactor;
  const account = await registerMember(page);

  const dialog = await openSettingsDialog(page, enable.label, enable.title);
  await dialog
    .getByRole("textbox", {
      name: auth.settings.password.currentLabel,
      exact: true,
    })
    .fill(account.password);
  expect(
    (await submitAuth(page, "two-factor/enable", enable.continue)).ok(),
  ).toBe(true);
  const totpURI = await dialog
    .getByRole("link", { name: enable.openInApp })
    .getAttribute("href");
  const secret = secretOf(String(totpURI));
  await dialog.getByRole("button", { name: enable.copySecret }).click();
  await expect(page.getByText(enable.copiedSecret)).toBeVisible();
  await dialog
    .getByRole("textbox", { name: auth.twoFactor.code.label })
    .fill(totpOf(secret));
  const verified = await submitAuth(
    page,
    "two-factor/verify-totp",
    auth.twoFactor.verify,
  );
  expect(verified.ok()).toBe(true);

  const codesDialog = page.getByRole("dialog", { name: backupCodes.title });
  await expect(codesDialog).toBeVisible();
  const codes = await codesDialog.getByRole("listitem").allTextContents();
  expect(codes).toHaveLength(10);
  await codesDialog.getByRole("button", { name: backupCodes.done }).click();
  await expect(codesDialog).toBeHidden();
  await expect(
    page.getByText(auth.settings.twoFactor.authenticator.enabled, {
      exact: true,
    }),
  ).toBeVisible();

  const signInWithBackupCode = async (code: string) => {
    await signOut(page);
    expect((await signIn(page, account)).ok()).toBe(true);
    await page.waitForURL(/\/auth\/two-factor\?/);
    await page.getByRole("button", { name: backupCode.switch }).click();
    await page.getByRole("textbox", { name: backupCode.label }).fill(code);

    return submitAuth(
      page,
      "two-factor/verify-backup-code",
      auth.twoFactor.verify,
    );
  };

  expect((await signInWithBackupCode(codes[0])).ok()).toBe(true);
  await expectSignedIn(page, account);
  await expectRejected(page, await signInWithBackupCode(codes[0]));
  expect((await signInWithBackupCode(codes[1])).ok()).toBe(true);
  await expectSignedIn(page, account);
});

test("signs in with the emailed two-step code", async ({ page }) => {
  const { otp } = auth.twoFactor;
  const account = await registerMember(page);
  const enabled = await postAuth(page.request, "two-factor/enable", {
    password: account.password,
  });
  const { totpURI } = (await enabled.json()) as { totpURI: string };
  const verified = await postAuth(page.request, "two-factor/verify-totp", {
    code: totpOf(secretOf(totpURI)),
  });
  expect(verified.ok()).toBe(true);

  await signOut(page);
  expect((await signIn(page, account)).ok()).toBe(true);
  await page.waitForURL(/\/auth\/two-factor\?/);
  const trustDevice = page.getByRole("checkbox", {
    name: auth.twoFactor.trustDevice,
  });
  await expect(trustDevice).toBeVisible();
  await page.getByRole("button", { name: otp.switch }).click();
  await expect(trustDevice).toBeHidden();
  const sent = await submitAuth(page, "two-factor/send-otp", otp.actions);
  expect(sent.ok()).toBe(true);
  await expect(page.getByText(otp.sent)).toBeVisible();
  await page
    .getByRole("textbox", { name: auth.twoFactor.code.label })
    .fill(await readMailCode(account.email));
  const signedIn = await submitAuth(
    page,
    "two-factor/verify-otp",
    auth.twoFactor.verify,
  );
  expect(signedIn.ok()).toBe(true);
  await expectSignedIn(page, account);

  // 新的登入要用新的驗證碼，不能被上一次的倒數擋住
  await signOut(page);
  expect((await signIn(page, account)).ok()).toBe(true);
  await page.waitForURL(/\/auth\/two-factor\?/);
  await page.getByRole("button", { name: otp.switch }).click();
  await expect(
    page.getByRole("button", { name: otp.actions, exact: true }),
  ).toBeEnabled();
});

test("deletes the account from the emailed link", async ({ page }) => {
  const { danger } = auth.settings;
  const account = await registerMember(page);

  const dialog = await openSettingsDialog(page, danger.action);
  await expect(dialog).toContainText(account.email);
  const requested = await submitAuth(
    page,
    "delete-user",
    dialogMessages.confirm,
  );
  expect(requested.ok()).toBe(true);
  await expect(
    page.getByText(accountMessage(danger.success, account.email)),
  ).toBeVisible();

  const link = await readMailLink(account.email, "delete-account");
  // 刪除後才送到的背景查詢會是 401，不能把客人帶離結果畫面
  const unseenVouchers = "**/api/users/me/vouchers/unseen";
  const deleted = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url() === `${API_URL}/api/auth/delete-user`,
  );
  const unauthorized = page.waitForResponse(unseenVouchers);
  await page.route(unseenVouchers, async (route) => {
    await deleted;
    await route.continue();
  });
  const visited: string[] = [];
  page.on("framenavigated", (frame) => visited.push(frame.url()));
  // 結果只顯示 3 秒就回登入頁，不等圖片載完
  await page.goto(link, { waitUntil: "commit" });
  expect((await unauthorized).status()).toBe(401);
  await expect(page.getByText(auth.deleteAccount.deleted.title)).toBeVisible();
  await page.waitForURL("**/zh-TW/auth/sign-in");
  // 帶著 redirectTo 的登入頁是 proxy 導向的，表示沒等倒數就離開結果畫面
  expect(visited.filter((url) => url.includes("/auth/sign-in?"))).toEqual([]);

  // 已經在登入頁，再開一次會和還沒跳完的換頁互相打斷
  await signOut(page);
  await expectRejected(page, await submitSignIn(page, account));
});

test("joins the store from the emailed invitation", async ({
  baseURL,
  page,
  playwright,
}) => {
  const account = await registerMember(page);
  await signOut(page);

  const owner = await playwright.request.newContext({
    extraHTTPHeaders: { origin: String(baseURL) },
    storageState: OWNER_STATE,
  });
  const organization = await owner.get(
    `${API_URL}/api/organizations/${STORE.slug}`,
  );
  const { id } = (await organization.json()) as { id: string };
  const invited = await postAuth(owner, "organization/invite-member", {
    email: account.email,
    organizationId: id,
    role: "member",
  });
  expect(invited.ok()).toBe(true);
  await owner.dispose();

  // 接受後會跳到後台，這裡沒有啟動後台
  await page.route(`${ADMIN_URL}/**`, (route) =>
    route.fulfill({ body: "admin", contentType: "text/html" }),
  );
  await page.goto(await readMailLink(account.email, "accept-invitation"));
  await page.waitForURL(/\/auth\/sign-in\?/);
  expect((await submitSignIn(page, account)).ok()).toBe(true);
  await expect(
    page.getByText(auth.acceptInvitation.accepted.title).first(),
  ).toBeVisible();
  await page.waitForURL(`${ADMIN_URL}/**`);

  const organizations = await page.request.get(
    `${API_URL}/api/auth/organization/list`,
  );
  expect(await organizations.json()).toEqual([
    expect.objectContaining({ slug: STORE.slug }),
  ]);
});
