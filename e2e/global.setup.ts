// https://playwright.dev/docs/auth

import { createHash, createHmac } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import {
  type APIRequestContext,
  type APIResponse,
  type Response,
  expect,
  test as setup,
} from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";

import {
  API_URL,
  CUSTOMER_STATE,
  ORDER_QR_URLS,
  type OrderQrUrls,
  OWNER_STATE,
  PLATFORM_ADMIN_STATE,
  STORE,
} from "./fixtures";

const DINE_IN_TABLES = { dineIn: "1", dineInOther: "2" };

const credentialsOf = (role: "CUSTOMER" | "OWNER" | "PLATFORM_ADMIN") => {
  const email = process.env[`E2E_${role}_EMAIL`];
  const password = process.env[`E2E_${role}_PASSWORD`];
  if (!email || !password)
    throw new Error(`Missing E2E_${role}_EMAIL or E2E_${role}_PASSWORD`);

  return { email, password };
};

// secret 與 biru-api scripts/seed-e2e.ts 由密碼推導的方式一致
// https://datatracker.ietf.org/doc/html/rfc6238
const totpOf = (password: string) => {
  const secret = createHash("sha256")
    .update(`biru-e2e-totp:${password}`)
    .digest("hex")
    .slice(0, 32);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hmac = createHmac("sha1", secret).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0xf;

  return String((hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(
    6,
    "0",
  );
};

// 沒有 client IP 時 better-auth 的登入與兩步驟驗證限流是全平台共用一桶，被擋就等它說的秒數再送
const sendUntilNotThrottled = async (
  send: () => Promise<APIResponse | Response>,
) => {
  for (;;) {
    const response = await send();
    if (response.status() !== 429) {
      expect(response.ok()).toBe(true);

      return response;
    }

    const retryAfter = Number(response.headers()["x-retry-after"]) || 10;
    await sleep(retryAfter * 1000);
  }
};

const signInWithTotp = async (
  request: APIRequestContext,
  origin: string,
  role: "OWNER" | "PLATFORM_ADMIN",
) => {
  const { email, password } = credentialsOf(role);
  const post = (path: string, data: object) =>
    request.post(`${API_URL}${path}`, { data, headers: { origin } });

  await sendUntilNotThrottled(() =>
    post("/api/auth/sign-in/email", { email, password }),
  );
  await sendUntilNotThrottled(() =>
    post("/api/auth/two-factor/verify-totp", { code: totpOf(password) }),
  );
};

setup("signs in as a member", async ({ page }) => {
  const { email, password } = credentialsOf("CUSTOMER");

  await page.goto("/zh-TW/auth/sign-in");
  await page.getByRole("textbox", { name: auth.email.label }).fill(email);
  await page
    .getByRole("textbox", { name: auth.password.label, exact: true })
    .fill(password);
  await sendUntilNotThrottled(async () => {
    const [response] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          response.url() === `${API_URL}/api/auth/sign-in/email`,
      ),
      page
        .getByRole("button", { name: auth.signIn.label, exact: true })
        .click(),
    ]);

    return response;
  });

  await expect(
    page.getByText(auth.signIn.success.replace("{email}", email)),
  ).toBeVisible();
  await page.context().storageState({ path: CUSTOMER_STATE });
});

setup("signs in as a platform admin", async ({ baseURL, request }) => {
  await signInWithTotp(request, String(baseURL), "PLATFORM_ADMIN");
  await request.storageState({ path: PLATFORM_ADMIN_STATE });
});

// seed 沒開內用桌，由店主開兩桌，再取得櫃檯與各桌印出的 QR code 網址
setup(
  "prints the in-store order QR codes as the owner",
  async ({ baseURL, request }) => {
    const getJson = async <T>(path: string) => {
      const response = await request.get(`${API_URL}${path}`);
      expect(response.ok()).toBe(true);

      return (await response.json()) as T;
    };

    await signInWithTotp(request, String(baseURL), "OWNER");
    await request.storageState({ path: OWNER_STATE });

    const organizationPath = `/api/organizations/${STORE.slug}`;
    const { id } = await getJson<{ id: string }>(organizationPath);
    const updated = await request.post(
      `${API_URL}/api/auth/organization/update`,
      {
        data: {
          data: { dineInTableCount: Object.keys(DINE_IN_TABLES).length },
          organizationId: id,
        },
        headers: { origin: String(baseURL) },
      },
    );
    expect(updated.ok()).toBe(true);

    const modeUrl = async (mode: "counter" | "driveThru", segment: string) => {
      const { token } = await getJson<{ token: string }>(
        `${organizationPath}/order-modes/${mode}/token`,
      );

      return `/order/${segment}/${STORE.slug}?${new URLSearchParams({
        modeToken: token,
      })}`;
    };
    const tableUrl = async (tableNumber: string) => {
      const { token } = await getJson<{ token: string }>(
        `${organizationPath}/dine-in-tables/${tableNumber}/token`,
      );

      return `/order/dine-in/${STORE.slug}?${new URLSearchParams({
        tableNumber,
        tableToken: token,
      })}`;
    };
    const urls: OrderQrUrls = {
      counter: await modeUrl("counter", "counter"),
      dineIn: await tableUrl(DINE_IN_TABLES.dineIn),
      dineInOther: await tableUrl(DINE_IN_TABLES.dineInOther),
      driveThru: await modeUrl("driveThru", "drive-thru"),
    };

    await mkdir(dirname(ORDER_QR_URLS), { recursive: true });
    await writeFile(ORDER_QR_URLS, JSON.stringify(urls));
  },
);
