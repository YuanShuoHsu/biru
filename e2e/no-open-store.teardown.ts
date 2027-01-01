import { expect, test as teardown } from "@playwright/test";

import home from "../messages/zh-TW/home.json";
import storeOpening from "../messages/zh-TW/storeOpening.json";

import { API_URL } from "./fixtures";
import { type Admin, newAdmin } from "./menuItems";

// 還有沒完成的自取單時，門市不能改成尚未開幕
const finishOrders = async ({ request, send }: Admin, slug: string) => {
  const ordersPath = `/organizations/${slug}/orders`;
  for (const [fromStatus, toStatus] of [
    ["OrderPaymentDue", "OrderCancelled"],
    ["OrderProcessing", "OrderPickupAvailable"],
    ["OrderPickupAvailable", "OrderDelivered"],
  ])
    await expect(async () => {
      const listed = await request.get(`${API_URL}/api${ordersPath}`, {
        params: {
          filterField: "orderStatus",
          filterOperator: "is",
          filterValue: fromStatus,
          limit: 100,
        },
      });
      const { data, total } = (await listed.json()) as {
        data: { id: string }[];
        total: number;
      };
      if (data.length)
        await send("patch", `${ordersPath}/transitions/${toStatus}`, {
          orderIds: data.map(({ id }) => id),
        });
      expect(total).toBe(data.length);
    }).toPass({ timeout: 60_000 });
};

// 要把所有門市改成尚未開幕，會影響其他測試，所以排在全部跑完後
teardown(
  "announces the opening on the home page until a store takes orders",
  async ({ page, playwright }) => {
    // 門市清單快取一分鐘，開幕前後都要等它更新
    teardown.setTimeout(300_000);

    const admin = await newAdmin(playwright);
    const { dispose, request, send } = admin;
    const listed = await request.get(`${API_URL}/api/organizations`);
    expect(listed.ok(), await listed.text()).toBe(true);
    const openStores = (
      (await listed.json()) as { comingSoon: boolean; slug: string }[]
    ).filter(({ comingSoon }) => !comingSoon);
    const setComingSoon = async (comingSoon: boolean) => {
      for (const { slug } of openStores)
        await send("patch", `/organizations/${slug}/opening`, {
          comingSoon,
          openingDate: null,
        });
    };

    const hero = page.locator("section").filter({
      has: page.getByRole("heading", { level: 1 }),
    });
    const orderNow = hero.getByRole("link", { name: home.hero.pickup });
    const signUp = hero.getByRole("link", { name: storeOpening.signUp });

    for (const { slug } of openStores) await finishOrders(admin, slug);

    try {
      await setComingSoon(true);
      await expect(async () => {
        await page.goto("/zh-TW");
        await expect(
          hero.getByText(storeOpening.comingSoon, { exact: true }),
        ).toBeVisible({ timeout: 2_000 });
      }).toPass({ intervals: [5_000] });
      await expect(signUp).toHaveAttribute("href", "/zh-TW/auth/sign-up");
      await expect(orderNow).toHaveCount(0);

      await expect(async () => {
        await page.goto("/zh-TW/prepaid");
        await expect(
          page
            .getByText(storeOpening.comingSoon, { exact: true })
            .visible()
            .last(),
        ).toBeVisible({ timeout: 2_000 });
      }).toPass({ intervals: [5_000] });
    } finally {
      await setComingSoon(false);
    }

    await expect(async () => {
      await page.goto("/zh-TW");
      await expect(orderNow).toBeVisible({ timeout: 2_000 });
    }).toPass({ intervals: [5_000] });
    await expect(signUp).toHaveCount(0);

    await dispose();
  },
);
