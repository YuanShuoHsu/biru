import { createHmac, randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import {
  type APIRequestContext,
  type APIResponse,
  type Page,
  type Response,
  expect,
} from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";

import { API_URL, clickUntilVisible } from "./fixtures";

export const ORIGIN = "http://localhost:3000";
export const SETTINGS_PATH = "/zh-TW/auth/settings";
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export interface Account {
  email: string;
  password: string;
}

// 每個測試用自己的帳號，才能同時跑
export const newAccount = (): Account => ({
  email: `e2e-${randomUUID()}@e2e.test`,
  password: `Aa1-${randomUUID()}`,
});

export const accountMessage = (message: string, email: string) =>
  message.replace("<bold>{email}</bold>", email);

// https://datatracker.ietf.org/doc/html/rfc6238
export const totpOf = (secret: Buffer | string) => {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hmac = createHmac("sha1", secret).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0xf;

  return String((hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(
    6,
    "0",
  );
};

// https://datatracker.ietf.org/doc/html/rfc4648#section-6
export const secretOf = (totpURI: string) => {
  const secret = new URL(totpURI).searchParams.get("secret") ?? "";
  const bits = [...secret]
    .map((char) => BASE32.indexOf(char).toString(2).padStart(5, "0"))
    .join("");

  return Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)),
  );
};

// 沒有 client IP 時 better-auth 的限流是全平台共用一桶，被擋就等它說的秒數再送
export const sendUntilNotThrottled = async <T extends APIResponse | Response>(
  send: () => Promise<T>,
) => {
  for (;;) {
    const response = await send();
    if (response.status() !== 429) return response;

    const retryAfter = Number(response.headers()["x-retry-after"]) || 10;
    await sleep(retryAfter * 1000);
  }
};

export const postAuth = (
  request: APIRequestContext,
  path: string,
  data: object,
) =>
  sendUntilNotThrottled(() =>
    request.post(`${API_URL}/api/auth/${path}`, {
      data,
      headers: { origin: ORIGIN },
    }),
  );

// 水合完成前填的內容會被清掉、送不出請求，沒有回應就重填再送
export const submitAuth = (
  page: Page,
  path: string,
  button: string,
  fields: Record<string, string> = {},
) =>
  sendUntilNotThrottled(async () => {
    for (;;) {
      for (const [name, value] of Object.entries(fields))
        await page.getByRole("textbox", { name, exact: true }).fill(value);
      const [response] = await Promise.all([
        page
          .waitForResponse(
            (response) =>
              response.request().method() === "POST" &&
              response.url() === `${API_URL}/api/auth/${path}`,
            { timeout: 10_000 },
          )
          .catch(() => null),
        page.getByRole("button", { name: button, exact: true }).click(),
      ]);
      if (response) return response;
    }
  });

export const openSettingsDialog = async (
  page: Page,
  button: string,
  title = button,
) => {
  await page.goto(SETTINGS_PATH);
  const dialog = page.getByRole("dialog", { name: title });
  await clickUntilVisible(
    page.getByRole("button", { name: button, exact: true }),
    dialog,
  );

  return dialog;
};

export const signOut = (page: Page) => page.context().clearCookies();

const decodeEntities = (html: string) =>
  html
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");

// biru-api 設 MAIL_PREVIEW=true 時不寄信，把每封信寫成暫存資料夾裡的 HTML
// https://github.com/forwardemail/preview-email
export const readMail = async (email: string, pattern: RegExp) => {
  let found = "";
  await expect(async () => {
    const names = await readdir(tmpdir());
    for (const name of names.filter((name) => name.endsWith(".html"))) {
      const html = await readFile(join(tmpdir(), name), "utf8");
      if (!html.includes(email)) continue;
      // 信件放在 iframe 的 srcdoc，連結跳脫了兩層
      const match = decodeEntities(decodeEntities(html)).match(pattern);
      if (match) found = match[1];
    }
    expect(found).not.toBe("");
  }).toPass({ timeout: 15_000 });

  return found;
};

export const readMailLink = (email: string, page: string) =>
  readMail(email, new RegExp(`href="(${ORIGIN}/[^"]*/auth/${page}\\?[^"]*)"`));

export const readMailCode = (email: string) =>
  readMail(email, />\s*(\d{6})\s*</);

// 直接打 API 註冊並驗證信箱，瀏覽器就是登入狀態
export const registerMember = async (page: Page) => {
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

  const link = new URL(await readMailLink(account.email, "verify-email"));
  const verified = await page.request.get(`${API_URL}/api/auth/verify-email`, {
    params: { token: link.searchParams.get("token") ?? "" },
  });
  expect(verified.ok()).toBe(true);

  return account;
};

export const submitSignIn = (page: Page, { email, password }: Account) =>
  submitAuth(page, "sign-in/email", auth.signIn.label, {
    [auth.email.label]: email,
    [auth.password.label]: password,
  });

export const signIn = async (page: Page, account: Account) => {
  await page.goto("/zh-TW/auth/sign-in");

  return submitSignIn(page, account);
};

export const expectSignedIn = async (page: Page, { email }: Account) => {
  await expect(
    page.getByText(accountMessage(auth.signIn.success, email)),
  ).toBeVisible();
  // 登入成功的提示比跳轉早出現，跳完再換頁，不然兩次換頁會互相打斷
  // https://playwright.dev/docs/navigations
  await page.waitForURL(
    ({ pathname }) => !/\/auth\/(sign-in|two-factor)$/.test(pathname),
  );
};

export const expectRejected = async (
  page: Page,
  response: APIResponse | Response,
) => {
  expect(response.status()).toBe(401);
  const { message } = (await response.json()) as { message: string };
  await expect(page.getByText(message)).toBeVisible();
};
