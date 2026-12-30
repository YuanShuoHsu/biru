import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

import { expect, test } from "@playwright/test";

import auth from "../messages/zh-TW/auth.json";
import dialog from "../messages/zh-TW/dialog.json";

import { registerMember } from "./accounts";
import { API_URL, PLATFORM_ADMIN_STATE, clickUntilVisible } from "./fixtures";

const OUT = "tier-screens";
mkdirSync(OUT, { recursive: true });

test("redeem screens", async ({ page, playwright }) => {
  test.slow();
  const admin = await playwright.request.newContext({
    extraHTTPHeaders: { origin: "http://localhost:3000" },
    storageState: PLATFORM_ADMIN_STATE,
  });
  for (const [code, discountValue, pointsCost] of [
    ["CAT30", 30, 40],
    ["CAT50", 50, 60],
    ["CAT100", 100, 110],
  ]) {
    const made = await admin.post(`${API_URL}/api/coupons`, {
      data: { code, discountType: "fixed", discountValue, pointsCost },
    });
    expect(made.ok(), await made.text()).toBe(true);
  }
  const { email } = await registerMember(page);
  execFileSync(
    "pnpm",
    ["-s", "tsx", "scripts/tier-scenario.ts", email, "justSilver"],
    { cwd: "../biru-api", stdio: "inherit" },
  );
  const { redeem } = auth.points;
  const shot = async (name: string, fullPage = true) => {
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage });
  };

  await page.goto("/zh-TW/auth/points/store");
  await expect(
    page.getByText(redeem.validity.replace("{days}", "90")),
  ).toBeVisible();
  await shot("1-store");
  const confirm = page.getByRole("dialog", { name: redeem.label });
  await clickUntilVisible(
    page
      .locator(".MuiCard-root")
      .filter({ hasText: "CAT30" })
      .last()
      .getByRole("button", { name: redeem.label }),
    confirm,
  );
  await shot("2-confirm", false);
  await confirm.getByRole("button", { name: dialog.confirm }).click();
  await expect(
    page.getByText(redeem.success.replace("{code}", "CAT30")),
  ).toBeVisible();
  await page.waitForTimeout(6000);
  await page.goto("/zh-TW/auth/coupons");
  await expect(page.getByText("CAT30").first()).toBeVisible();
  await shot("3-wallet");
  await page.goto("/zh-TW/auth/member-tier");
  await shot("4-tier");
  for (const lang of ["zh-CN", "en", "ja", "ko"]) {
    await page.goto(`/${lang}/auth/points/store`);
    await shot(`5-store-${lang}`);
  }
});
