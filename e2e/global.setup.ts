// https://playwright.dev/docs/auth

import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import {
  type APIRequestContext,
  expect,
  test as setup,
} from "@playwright/test";

import { expectSignedIn, postAuth, signIn, totpOf } from "./accounts";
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

// 與 biru-api scripts/seed-e2e.ts 由密碼推導的方式一致
const totpSecretOf = (password: string) =>
  createHash("sha256")
    .update(`biru-e2e-totp:${password}`)
    .digest("hex")
    .slice(0, 32);

const signInWithTotp = async (
  request: APIRequestContext,
  role: "OWNER" | "PLATFORM_ADMIN",
) => {
  const { email, password } = credentialsOf(role);
  const signedIn = await postAuth(request, "sign-in/email", {
    email,
    password,
  });
  expect(signedIn.ok()).toBe(true);
  const verified = await postAuth(request, "two-factor/verify-totp", {
    code: totpOf(totpSecretOf(password)),
  });
  expect(verified.ok()).toBe(true);
};

setup("signs in as a member", async ({ page }) => {
  const account = credentialsOf("CUSTOMER");

  expect((await signIn(page, account)).ok()).toBe(true);
  await expectSignedIn(page, account);
  await page.context().storageState({ path: CUSTOMER_STATE });
});

setup("signs in as a platform admin", async ({ request }) => {
  await signInWithTotp(request, "PLATFORM_ADMIN");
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

    await signInWithTotp(request, "OWNER");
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
