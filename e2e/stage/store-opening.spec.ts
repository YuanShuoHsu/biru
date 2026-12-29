import { type APIResponse, expect, test } from "@playwright/test";

import storeOpening from "../../messages/zh-TW/storeOpening.json";
import unsubscribe from "../../messages/zh-TW/unsubscribe.json";

import { secretOf, totpOf } from "../accounts";
import { clickUntilVisible } from "../fixtures";

import { passDeploymentProtection } from "./helpers";

const API_URL = process.env.E2E_STAGE_API_URL;
const STORE_SLUG = "test9";
const EMAIL = "delivered+biru-stage@resend.dev";
const PASSWORD = process.env.E2E_STAGE_PASSWORD;
const UNSUBSCRIBE_TOKEN = process.env.E2E_STAGE_UNSUBSCRIBE_TOKEN;

const ok = async (response: APIResponse) => {
  expect(
    response.ok(),
    `${new URL(response.url()).pathname} ${response.status()} ${response.ok() ? "" : await response.text()}`,
  ).toBe(true);

  return response;
};

test("announces an unopened store and sends a member email", async ({
  baseURL,
  context,
  page,
}) => {
  if (!API_URL || !baseURL || !PASSWORD)
    throw new Error("Missing stage settings");
  const send = async <T>(
    method: "DELETE" | "PATCH" | "POST",
    path: string,
    data?: object,
  ) => {
    const response = await ok(
      await page.request.fetch(`${API_URL}/api/${path}`, {
        data,
        headers: { origin: baseURL },
        method,
      }),
    );
    const text = await response.text();

    return (text ? JSON.parse(text) : null) as T;
  };
  const setOpening = (comingSoon: boolean, openingDate: string | null) =>
    send("PATCH", `organizations/${STORE_SLUG}/opening`, {
      comingSoon,
      openingDate,
    });

  await test.step("signs in with two-factor authentication", async () => {
    await passDeploymentProtection(context, baseURL);
    const signIn = () =>
      send("POST", "auth/sign-in/email", { email: EMAIL, password: PASSWORD });
    await signIn();
    const { totpURI } = await send<{ totpURI: string }>(
      "POST",
      "auth/two-factor/enable",
      { password: PASSWORD },
    );
    const verify = () =>
      send("POST", "auth/two-factor/verify-totp", {
        code: totpOf(secretOf(totpURI)),
      });
    await verify();
    // 啟用時的 session 不算兩步驟登入，要重新登入一次
    await send("POST", "auth/sign-out", {});
    await signIn();
    await verify();
  });

  await test.step("shows the opening notice instead of taking orders", async () => {
    const menuPath = `/zh-TW/order/pickup/${STORE_SLUG}`;
    const signUp = page
      .getByRole("link", { name: storeOpening.signUp })
      .visible();
    try {
      await setOpening(true, null);
      for (const path of [
        menuPath,
        `/zh-TW/prepaid/${STORE_SLUG}`,
        `/zh-TW/reservations/${STORE_SLUG}`,
        `/zh-TW/waitlist/${STORE_SLUG}`,
      ])
        await expect(async () => {
          await page.goto(path);
          await expect(
            page.getByText(storeOpening.comingSoon, { exact: true }).visible(),
          ).toBeVisible({ timeout: 5_000 });
        }, path).toPass({ timeout: 90_000 });

      await setOpening(true, `${new Date().getUTCFullYear() + 1}-03-01`);
      await expect(async () => {
        await page.goto(menuPath);
        await expect(
          page
            .getByText(storeOpening.opensOn.replace("{date}", "3月1日"), {
              exact: true,
            })
            .visible(),
        ).toBeVisible({ timeout: 5_000 });
      }).toPass({ timeout: 90_000 });
    } finally {
      await setOpening(false, null);
    }
    await expect(async () => {
      await page.goto(menuPath);
      await expect(page.getByText(/測試地址（請更新）/).visible()).toBeVisible({
        timeout: 5_000,
      });
      await expect(signUp).toHaveCount(0);
    }).toPass({ timeout: 90_000 });
  });

  await test.step("sends a test email to the test account", async () => {
    const { id } = await send<{ id: string }>("POST", "email-campaigns", {
      actionLabel: { "zh-TW": "查看門市" },
      actionPath: `/order/pickup/${STORE_SLUG}`,
      body: { "zh-TW": "這是 stage 自動測試信。\n新門市即將開幕。" },
      subject: { "zh-TW": "【測試】新門市開幕通知" },
    });
    try {
      await send("POST", `email-campaigns/${id}/test`, { lang: "zh-TW" });
    } finally {
      await send("DELETE", `email-campaigns/${id}`);
    }
  });
});

test("unsubscribes from the link in the email", async ({
  baseURL,
  context,
  page,
}) => {
  if (!baseURL || !UNSUBSCRIBE_TOKEN) throw new Error("Missing stage settings");
  await passDeploymentProtection(context, baseURL);
  await page.goto(
    `/zh-TW/unsubscribe?${new URLSearchParams({ token: UNSUBSCRIBE_TOKEN })}`,
  );
  await clickUntilVisible(
    page.getByRole("button", { name: unsubscribe.confirm.action }),
    page.getByText(unsubscribe.done.title, { exact: true }).visible(),
  );
});
