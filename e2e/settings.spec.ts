import { type Page, expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

import auth from "../messages/zh-TW/auth.json";
import dialogMessages from "../messages/zh-TW/dialog.json";

import {
  ORIGIN,
  SETTINGS_PATH,
  accountMessage,
  expectRejected,
  expectSignedIn,
  newAccount,
  openSettingsDialog,
  postAuth,
  readMail,
  readMailLink,
  registerMember,
  secretOf,
  signIn,
  signOut,
  submitAuth,
  submitSignIn,
  totpOf,
} from "./accounts";
import { API_URL, OWNER_STATE, STORE, clickUntilVisible } from "./fixtures";

const ADMIN_URL = process.env.NEXT_PUBLIC_ADMIN_URL ?? "http://localhost:3002";
const { settings } = auth;

// 登入和註冊的限流要排隊等
test.describe.configure({ timeout: 180_000 });

const sessionUser = async (page: Page) => {
  const response = await page.request.get(`${API_URL}/api/auth/get-session`);
  const session = (await response.json()) as {
    user: Record<string, unknown>;
  } | null;

  return session?.user;
};

const cardOf = (page: Page, title: string) =>
  page
    .locator(".MuiCard-root")
    .filter({ has: page.getByText(title, { exact: true }) })
    .visible();

const confirmDialog = async (page: Page, title: string) => {
  const dialog = page.getByRole("dialog", { name: title });
  await dialog
    .getByRole("button", { name: dialogMessages.confirm, exact: true })
    .click();
  await expect(dialog).toBeHidden();
};

const verifyLinkOf = (mailbox: string, address: string) =>
  readMail(
    mailbox,
    new RegExp(
      `href="(${ORIGIN}/[^"]*/auth/verify-email\\?email=${encodeURIComponent(address)}&[^"]*)"`,
    ),
  );

test("edits the profile", async ({ page }) => {
  await registerMember(page);
  const dialog = await openSettingsDialog(page, settings.profile.edit);
  await dialog.getByRole("textbox", { name: auth.lastName.label }).fill("王");
  await dialog
    .getByRole("textbox", { name: auth.firstName.label })
    .fill("小明");
  await dialog
    .getByRole("group", { name: auth.birthDate.label })
    .getByRole("spinbutton")
    .first()
    .click();
  await page.keyboard.type("19950607");
  await dialog
    .getByRole("textbox", { name: auth.telephone.label })
    .fill("0912345678");
  await dialog.getByRole("textbox", { name: auth.bio.label }).fill("喜歡拿鐵");
  await dialog.getByRole("checkbox", { name: auth.emailUpdates }).check();
  const updated = await submitAuth(page, "update-user", settings.saveChanges);
  expect(updated.ok()).toBe(true);
  await expect(dialog).toBeHidden();
  await expect(
    cardOf(page, settings.profile.label).getByText("王小明", { exact: true }),
  ).toBeVisible();

  const user = await sessionUser(page);
  expect(user).toMatchObject({
    bio: "喜歡拿鐵",
    emailSubscribed: true,
    name: "王小明",
    phoneNumber: "+886912345678",
  });
  expect(String(user?.birthDate)).toContain("1995-06-07");
});

test("changes the email after both mailboxes confirm", async ({ page }) => {
  const account = await registerMember(page);
  const { email } = newAccount();

  const dialog = await openSettingsDialog(page, settings.email.changeLabel);
  await dialog.getByRole("textbox", { name: auth.email.label }).fill(email);
  const requested = await submitAuth(
    page,
    "change-email",
    settings.email.update,
  );
  expect(requested.ok()).toBe(true);
  await expect(
    page.getByText(accountMessage(settings.email.success, account.email)),
  ).toBeVisible();

  await page.goto(await verifyLinkOf(email, account.email));
  await expect(
    page.getByText(auth.verifyEmail.changeConfirmed.title),
  ).toBeVisible();
  expect((await sessionUser(page))?.email).toBe(account.email);

  await page.goto(await verifyLinkOf(email, email));
  await expect(page.getByText(auth.verifyEmail.verified.title)).toBeVisible();
  await expect.poll(async () => (await sessionUser(page))?.email).toBe(email);

  await signOut(page);
  await expectRejected(page, await signIn(page, account));
  expect((await signIn(page, { ...account, email })).ok()).toBe(true);
  await expectSignedIn(page, { ...account, email });
});

test("renews the backup codes, then turns two-step verification off", async ({
  page,
}) => {
  const { twoFactor } = settings;
  const account = await registerMember(page);
  const enabled = await postAuth(page.request, "two-factor/enable", {
    password: account.password,
  });
  const { backupCodes, totpURI } = (await enabled.json()) as {
    backupCodes: string[];
    totpURI: string;
  };
  const verified = await postAuth(page.request, "two-factor/verify-totp", {
    code: totpOf(secretOf(totpURI)),
  });
  expect(verified.ok()).toBe(true);

  // 剛啟用時的登入沒有經過兩步驟驗證，不能變更設定
  const refused = await postAuth(
    page.request,
    "two-factor/generate-backup-codes",
    { password: account.password },
  );
  expect(refused.status()).toBe(403);
  await signOut(page);
  await postAuth(page.request, "sign-in/email", account);
  const signedIn = await postAuth(page.request, "two-factor/verify-totp", {
    code: totpOf(secretOf(totpURI)),
  });
  expect(signedIn.ok()).toBe(true);

  const submitPassword = async (
    button: string,
    title: string,
    path: string,
  ) => {
    const dialog = await openSettingsDialog(page, button, title);
    await dialog
      .getByRole("textbox", { name: settings.password.currentLabel })
      .fill(account.password);
    const [response] = await Promise.all([
      page.waitForResponse(`${API_URL}/api/auth/two-factor/${path}`),
      dialog.getByRole("button", { name: button, exact: true }).click(),
    ]);
    expect(response.ok()).toBe(true);
  };

  await submitPassword(
    twoFactor.backupCodes.regenerate,
    twoFactor.backupCodes.regenerate,
    "generate-backup-codes",
  );
  const codesDialog = page.getByRole("dialog", {
    name: twoFactor.backupCodes.title,
  });
  await expect(codesDialog.getByRole("listitem")).toHaveCount(10);
  const renewed = await codesDialog.getByRole("listitem").allTextContents();
  expect(renewed).not.toEqual(expect.arrayContaining([backupCodes[0]]));

  // 舊的備用碼失效，新的可以登入
  await signOut(page);
  await postAuth(page.request, "sign-in/email", account);
  const useCode = (code: string) =>
    postAuth(page.request, "two-factor/verify-backup-code", { code });
  expect((await useCode(backupCodes[0])).status()).toBe(401);
  expect((await useCode(renewed[0])).ok()).toBe(true);

  await submitPassword(
    twoFactor.disable.label,
    twoFactor.disable.title,
    "disable",
  );
  await expect(page.getByText(twoFactor.disable.success)).toBeVisible();
  await expect(
    page.getByText(twoFactor.authenticator.disabled, { exact: true }),
  ).toBeVisible();

  await signOut(page);
  expect((await signIn(page, account)).ok()).toBe(true);
  await expectSignedIn(page, account);
});

test("signs out another device", async ({ browser, page }) => {
  const { sessions } = settings;
  const account = await registerMember(page);
  const otherContext = await browser.newContext();
  const signedIn = await postAuth(
    otherContext.request,
    "sign-in/email",
    account,
  );
  expect(signedIn.ok()).toBe(true);
  const other = await otherContext.newPage();
  await other.goto(SETTINGS_PATH);
  await expect(other).toHaveURL(SETTINGS_PATH);

  await page.goto(SETTINGS_PATH);
  const revoke = cardOf(page, sessions.label).getByRole("button", {
    name: sessions.revoke.label,
  });
  await expect(revoke).toHaveCount(1);
  await clickUntilVisible(
    revoke,
    page.getByRole("dialog", { name: sessions.revoke.label }),
  );
  await confirmDialog(page, sessions.revoke.label);
  await expect(revoke).toHaveCount(0);

  await other.reload();
  await expect(other).toHaveURL(/\/zh-TW\/auth\/sign-in\?/);
  await otherContext.close();
  expect((await sessionUser(page))?.email).toBe(account.email);
});

test("switches between two accounts on one device and signs one out", async ({
  page,
}) => {
  const { accounts } = settings;
  const first = await registerMember(page);
  await signOut(page);
  const second = await registerMember(page);
  expect((await postAuth(page.request, "sign-in/email", second)).ok()).toBe(
    true,
  );
  expect((await postAuth(page.request, "sign-in/email", first)).ok()).toBe(
    true,
  );

  await page.goto(SETTINGS_PATH);
  const card = cardOf(page, accounts.manage);
  const act = async (label: string) => {
    const item = page.getByRole("menuitem", { name: label, exact: true });
    await clickUntilVisible(
      card.getByRole("button", { name: accounts.actions.label }),
      item,
    );
    await item.click();
    await confirmDialog(page, label);
  };
  await expect(card.getByText(second.email)).toBeVisible();
  await act(accounts.setActive.label);
  await expect(
    page.getByText(accountMessage(accounts.setActive.success, second.email)),
  ).toBeVisible();
  expect((await sessionUser(page))?.email).toBe(second.email);

  await expect(card.getByText(first.email)).toBeVisible();
  await act(accounts.revoke.label);
  await expect(
    page.getByText(accountMessage(accounts.revoke.success, first.email)),
  ).toBeVisible();
  await expect(card.getByText(first.email)).toHaveCount(0);
  expect((await sessionUser(page))?.email).toBe(second.email);
});

test("signs in with a passkey, renames it and deletes it", async ({
  browserName,
  context,
  page,
}) => {
  test.skip(browserName !== "chromium", "只有 Chromium 有虛擬驗證器");

  // https://chromedevtools.github.io/devtools-protocol/tot/WebAuthn/
  const devTools = await context.newCDPSession(page);
  await devTools.send("WebAuthn.enable");
  await devTools.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      protocol: "ctap2",
      transport: "internal",
    },
  });

  const account = await registerMember(page);
  const { passkeys } = settings;
  const name = "E2E 手機";
  const signInWithPasskey = async () => {
    await signOut(page);
    await page.goto("/zh-TW/auth/sign-in");

    return submitAuth(
      page,
      "passkey/verify-authentication",
      auth.signIn.passkey,
    );
  };

  await page.goto(SETTINGS_PATH);
  const added = await submitAuth(
    page,
    "passkey/verify-registration",
    passkeys.add,
  );
  expect(added.ok()).toBe(true);
  await expect(page.getByText(passkeys.addSuccess)).toBeVisible();

  const renaming = await openSettingsDialog(
    page,
    passkeys.rename.label,
    passkeys.rename.title,
  );
  await renaming
    .getByRole("textbox", { name: passkeys.rename.nameLabel })
    .fill(name);
  await renaming
    .getByRole("button", { name: dialogMessages.confirm, exact: true })
    .click();
  await expect(page.getByText(passkeys.rename.success)).toBeVisible();

  expect((await signInWithPasskey()).ok()).toBe(true);
  await expectSignedIn(page, account);

  const deleting = await openSettingsDialog(
    page,
    passkeys.delete.label,
    passkeys.delete.title,
  );
  await expect(deleting).toContainText(name);
  await confirmDialog(page, passkeys.delete.title);
  await expect(page.getByText(passkeys.delete.success)).toBeVisible();
  await expect(page.getByText(name)).toHaveCount(0);

  await expectRejected(page, await signInWithPasskey());
});

test("shows a masked name on the leaderboard only after agreeing", async ({
  page,
}) => {
  const { leaderboard } = settings;
  await registerMember(page);
  const profile = async () =>
    (
      await page.request.get(`${API_URL}/api/users/me/leaderboard-profile`)
    ).json();
  expect(await profile()).toMatchObject({ display: "anonymous" });

  const choose = async (label: string) => {
    const dialog = await openSettingsDialog(page, leaderboard.edit);
    await dialog.getByRole("radio", { name: label }).check();
    await dialog.getByRole("button", { name: settings.saveChanges }).click();

    return dialog;
  };
  await choose(leaderboard.display.name.label);
  const consent = page.getByRole("dialog", { name: leaderboard.consent.title });
  await expect(consent).toBeVisible();
  expect(await profile()).toMatchObject({ display: "anonymous" });
  await consent
    .getByRole("button", { name: leaderboard.consent.action })
    .click();
  await expect(consent).toBeHidden();
  expect(await profile()).toMatchObject({ display: "name" });

  await expect(await choose(leaderboard.display.anonymous.label)).toBeHidden();
  expect(await profile()).toMatchObject({ display: "anonymous" });
});

test("downloads the account data after confirming the password", async ({
  page,
}) => {
  const { privacy } = settings;
  const account = await registerMember(page);
  const dialog = await openSettingsDialog(
    page,
    privacy.download.action,
    privacy.download.title,
  );
  const password = dialog.getByRole("textbox", {
    name: settings.password.currentLabel,
  });
  await password.fill(newAccount().password);
  const rejected = await submitAuth(
    page,
    "export-user-data",
    privacy.download.action,
  );
  expect(rejected.ok()).toBe(false);
  await expect(dialog).toBeVisible();

  await password.fill(account.password);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    submitAuth(page, "export-user-data", privacy.download.action),
  ]);
  await expect(page.getByText(privacy.success)).toBeVisible();
  const data = await readFile(await download.path(), "utf8");
  expect(JSON.parse(data)).toEqual(expect.any(Object));
  expect(data).toContain(account.email);
});

test("returns to the page that asked for a sign-in, then signs out", async ({
  page,
}) => {
  const account = await registerMember(page);
  await signOut(page);

  await page.goto("/zh-TW/auth/orders");
  await page.waitForURL(/\/auth\/sign-in\?/);
  expect((await submitSignIn(page, account)).ok()).toBe(true);
  await page.waitForURL(/\/zh-TW\/auth\/orders$/);

  const item = page.getByRole("menuitem", {
    name: auth.signOut.label,
    exact: true,
  });
  await clickUntilVisible(
    page.getByRole("button", { name: auth.label, exact: true }),
    item,
  );
  await item.click();
  await confirmDialog(page, auth.signOut.label);
  await expect(
    page.getByText(accountMessage(auth.signOut.success, account.email)),
  ).toBeVisible();
  // 登出後會自動跳到登入頁，等它跳完再換頁，不然兩次換頁會互相打斷
  await page.waitForURL(/\/zh-TW\/auth\/sign-in$/);
  await expect(
    page.getByRole("textbox", { name: auth.password.label, exact: true }),
  ).toHaveValue("");
  expect(await sessionUser(page)).toBeUndefined();
  await page.goto("/zh-TW/auth/orders");
  await expect(page).toHaveURL(/\/auth\/sign-in\?/);
});

test("keeps the sign-in after the browser closes only when asked to", async ({
  page,
}) => {
  const account = await registerMember(page);
  const expiryOf = async () =>
    (await page.context().cookies(API_URL)).find(({ name }) =>
      name.endsWith("session_token"),
    )?.expires;

  for (const remember of [true, false]) {
    await signOut(page);
    await page.goto("/zh-TW/auth/sign-in");
    const checkbox = page.getByRole("checkbox", { name: auth.rememberMe });
    // 水合完成前的勾選會被清掉
    await expect(async () => {
      await checkbox.setChecked(!remember);
      await checkbox.setChecked(remember);
      await expect(checkbox).toBeChecked({ checked: remember, timeout: 500 });
    }).toPass();
    expect((await submitSignIn(page, account)).ok()).toBe(true);
    await expectSignedIn(page, account);
    if (remember) expect(await expiryOf()).toBeGreaterThan(Date.now() / 1000);
    else expect(await expiryOf()).toBe(-1);
  }
});

test("tells the owner of a registered email instead of opening a second account", async ({
  page,
}) => {
  const account = await registerMember(page);
  await signOut(page);
  const { password } = newAccount();

  await page.goto("/zh-TW/auth/sign-up");
  const signedUp = await submitAuth(page, "sign-up/email", auth.signUp.label, {
    [auth.firstName.label]: "E2E",
    [auth.email.label]: account.email,
    [auth.password.label]: password,
    [auth.confirmPassword.label]: password,
  });
  expect(signedUp.ok()).toBe(true);
  // 畫面和新註冊一樣，不透露信箱已經註冊過
  await expect(
    page.getByText(auth.verifyEmail.default.title).visible(),
  ).toBeVisible();
  await readMail(
    account.email,
    new RegExp(`href="(${ORIGIN}/[^"]*/auth/sign-in)"`),
  );

  await expectRejected(page, await signIn(page, { ...account, password }));
  expect((await signIn(page, account)).ok()).toBe(true);
  await expectSignedIn(page, account);
});

test("sends the verification email again", async ({ page }) => {
  const account = newAccount();
  const signedUp = await postAuth(page.request, "sign-up/email", {
    ...account,
    emailSubscribed: false,
    firstName: "E2E",
    lang: "zh-TW",
    lastName: "",
    name: "E2E",
  });
  expect(signedUp.ok()).toBe(true);
  await readMailLink(account.email, "verify-email");

  await page.goto(
    `/zh-TW/auth/verify-email?${new URLSearchParams({ email: account.email })}`,
  );
  const sent = await submitAuth(
    page,
    "send-verification-email",
    auth.verifyEmail.actions,
  );
  expect(sent.ok()).toBe(true);
  await expect(
    page.getByRole("button", { name: auth.verifyEmail.actions }),
  ).toBeDisabled();

  await page.goto(await readMailLink(account.email, "verify-email"));
  await expect(page.getByText(auth.verifyEmail.verified.title)).toBeVisible();

  await signOut(page);
  expect((await signIn(page, account)).ok()).toBe(true);
  await expectSignedIn(page, account);
});

test.describe("store members", () => {
  test.use({ storageState: OWNER_STATE });

  test("see their stores and the way to the admin site", async ({ page }) => {
    await page.goto(SETTINGS_PATH);
    const card = cardOf(page, settings.organizations.label);
    await expect(card.getByText(STORE.name, { exact: true })).toBeVisible();
    await expect(
      card.getByRole("link", { name: settings.organizations.manage }),
    ).toHaveAttribute("href", ADMIN_URL);
  });
});
