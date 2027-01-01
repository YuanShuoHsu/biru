import { expect, test } from "@playwright/test";

import home from "../messages/zh-TW/home.json";
import order from "../messages/zh-TW/order.json";
import storeOpening from "../messages/zh-TW/storeOpening.json";
import unsubscribe from "../messages/zh-TW/unsubscribe.json";

import { ORIGIN, postAuth, readMail } from "./accounts";
import { API_URL, PLATFORM_ADMIN_STATE, clickUntilVisible } from "./fixtures";
import { newAdmin } from "./menuItems";
import { createStore } from "./stores";

test("announces a store that is not open yet and only lets staff try ordering", async ({
  browser,
  page,
  playwright,
}) => {
  // 門市清單快取一分鐘，過期後第一次開頁仍是舊的，新開的門市要重新開頁等它更新
  test.slow();

  const store = await createStore(playwright, {
    openingHours: "Mo-Su 00:00-00:00",
  });
  const setOpening = (comingSoon: boolean, openingDate: string | null) =>
    store.send("patch", `/organizations/${store.slug}/opening`, {
      comingSoon,
      openingDate,
    });
  const menuPath = `/zh-TW/order/pickup/${store.slug}`;
  const signUp = page
    .getByRole("link", { name: storeOpening.signUp })
    .visible();

  await setOpening(true, null);
  for (const path of [
    menuPath,
    `${menuPath}/cart`,
    `${menuPath}/checkout`,
    `/zh-TW/order-board/${store.slug}`,
    `/zh-TW/reservations/${store.slug}`,
    `/zh-TW/waitlist/${store.slug}`,
    `/zh-TW/waitlist-board/${store.slug}`,
  ]) {
    await page.goto(path);
    await expect(
      page.getByText(storeOpening.comingSoon, { exact: true }).visible().last(),
    ).toBeVisible();
    await expect(signUp).toHaveAttribute("href", "/zh-TW/auth/sign-up");
  }

  const staffContext = await browser.newContext({
    storageState: PLATFORM_ADMIN_STATE,
  });
  const staffPage = await staffContext.newPage();
  for (const path of [menuPath, `${menuPath}/cart`, `${menuPath}/checkout`]) {
    await staffPage.goto(path);
    await expect(
      staffPage.getByText(storeOpening.trial.title, { exact: true }).visible(),
    ).toBeVisible();
    await expect(
      staffPage.getByRole("heading", { level: 1, name: store.name }),
    ).toHaveCount(0);
  }
  await staffContext.close();

  const openingDate = `${new Date().getUTCFullYear() + 1}-03-01`;
  const label = storeOpening.opensOn.replace("{date}", "3月1日");
  await setOpening(true, openingDate);
  await page.goto(menuPath);
  await expect(
    page.getByText(label, { exact: true }).visible().last(),
  ).toBeVisible();

  // 快取可能停在設定開幕日之前，整段重試到它更新
  await expect(async () => {
    await page.goto("/zh-TW");
    expect(await page.content()).toContain(store.slug);
    const option = page.getByRole("option", { name: store.name });
    await clickUntilVisible(
      page.getByRole("combobox", {
        name: home.stores.selectOrganization.label,
      }),
      option,
    );
    await option.click();
    await expect(page.getByText(label, { exact: true }).last()).toBeVisible({
      timeout: 2_000,
    });
  }).toPass({ intervals: [5_000] });
  await expect(signUp).toBeVisible();
  await expect(
    page.getByRole("link", { name: home.stores.pickup, exact: true }),
  ).toHaveCount(0);

  await setOpening(false, null);
  await expect(async () => {
    await page.goto(menuPath);
    await expect(
      page.getByRole("button", { name: order.storeInfo }),
    ).toBeVisible({ timeout: 2_000 });
  }).toPass({ intervals: [5_000] });
  await clickUntilVisible(
    page.getByRole("button", { name: order.storeInfo }),
    page.getByText(/測試路 1 號/).visible(),
  );
  await expect(signUp).toHaveCount(0);

  await store.remove();
});

test("unsubscribes from a member email without signing in", async ({
  page,
  playwright,
}) => {
  const { dispose, request, send } = await newAdmin(playwright);
  const updated = await postAuth(request, "update-user", {
    emailSubscribed: true,
  });
  expect(updated.ok(), await updated.text()).toBe(true);

  const { id } = await send<{ id: string }>("post", "/email-campaigns", {
    actionLabel: null,
    actionPath: null,
    body: { "zh-TW": "E2E 開幕通知" },
    subject: { "zh-TW": "E2E 開幕通知" },
  });
  const sent = await request.post(`${API_URL}/api/email-campaigns/${id}/test`, {
    data: { lang: "zh-TW" },
  });
  expect(sent.ok(), await sent.text()).toBe(true);

  const link = await readMail(
    process.env.E2E_PLATFORM_ADMIN_EMAIL!,
    new RegExp(`href="(${ORIGIN}/zh-TW/unsubscribe\\?token[^"]*)"`),
  );
  const isSubscribed = async () => {
    const session = await request.get(`${API_URL}/api/auth/get-session`, {
      params: { disableCookieCache: true },
    });

    return ((await session.json()) as { user: { emailSubscribed: boolean } })
      .user.emailSubscribed;
  };

  await page.goto(link.replaceAll("&#x3D;", "="));
  await expect(
    page.getByText(unsubscribe.confirm.title).visible(),
  ).toBeVisible();
  // 只開啟連結不能取消：信箱的安全掃描會自動開啟信裡的連結
  expect(await isSubscribed()).toBe(true);

  await clickUntilVisible(
    page.getByRole("button", { name: unsubscribe.confirm.action }),
    page.getByText(unsubscribe.done.title, { exact: true }).visible(),
  );
  expect(await isSubscribed()).toBe(false);

  await request.delete(`${API_URL}/api/email-campaigns/${id}`);
  await dispose();
});

test("says when a closed store opens next and still shows the menu", async ({
  page,
  playwright,
}) => {
  // 門市清單快取一分鐘，過期後第一次開頁仍是舊的，新開的門市要重新開頁等它更新
  test.slow();

  const openingDay = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Taipei",
    weekday: "short",
  })
    .format(Date.now() + 3 * 24 * 60 * 60 * 1000)
    .slice(0, 2);
  const store = await createStore(playwright, {
    openingHours: `${openingDay} 08:00-18:00`,
  });

  await page.goto(`/zh-TW/order/pickup/${store.slug}`);
  const notice = page
    .getByRole("alert")
    .filter({ hasText: order.storeStatus.pickup.split("{time}")[1] });
  await expect(notice).toContainText("08:00");

  const field = page.getByRole("combobox", {
    name: order.organizationSlug.select.label,
  });
  await expect(async () => {
    await page.reload();
    await expect(field).toContainText(home.stores.closed, { timeout: 2_000 });
  }).toPass({ intervals: [5_000] });

  await store.remove();
});
