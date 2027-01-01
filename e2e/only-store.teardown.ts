import { expect, test as teardown } from "@playwright/test";

import appBar from "../messages/zh-TW/appBar.json";
import order from "../messages/zh-TW/order.json";
import waitlist from "../messages/zh-TW/waitlist.json";

import { API_URL, MENU_PATH, STORE } from "./fixtures";

for (const [path, label] of [
  [MENU_PATH, order.mode.pickup.label],
  [`${MENU_PATH}/cart`, order.mode.pickup.label],
  [`/zh-TW/order-board/${STORE.slug}`, order.board.label],
  [`/zh-TW/waitlist-board/${STORE.slug}`, waitlist.board.label],
])
  teardown(
    `does not link ${path} to a store list that leads back to it`,
    async ({ page, request }) => {
      // 門市清單快取一分鐘，其他測試刪掉的門市要等它更新
      teardown.slow();

      const listed = await request.get(`${API_URL}/api/organizations`);
      const openStores = (
        (await listed.json()) as { closedAt: string | null }[]
      ).filter(({ closedAt }) => !closedAt);
      teardown.skip(openStores.length > 1, "needs a single open store");

      const breadcrumb = page.getByLabel(appBar.breadcrumb);
      await expect(async () => {
        await page.goto(path);
        await expect(breadcrumb.getByText(label)).toBeVisible();
        await expect(breadcrumb.getByRole("link", { name: label })).toHaveCount(
          0,
          { timeout: 1_000 },
        );
      }).toPass({ intervals: [5_000] });
    },
  );
