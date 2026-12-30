import { expect, test as base } from "@playwright/test";

import order from "../messages/zh-TW/order.json";

import { API_URL, clickUntilVisible } from "./fixtures";
import { type StoreFixture, addDiningTables, createStore } from "./stores";

const { status, title, type } = order.serviceCall;

const TABLE_NUMBER = 1;
// 沒連上即時更新時每 15 秒輪詢一次
const LIVE_UPDATE = { timeout: 20_000 };

const test = base.extend<{ store: StoreFixture }>({
  // 同一桌完成後 1 分鐘內不能再叫，每個測試一間自己的門市
  store: async ({ playwright }, provide) => {
    const store = await createStore(playwright, {
      openingHours: "Mo-Su 00:00-00:00",
    });
    await addDiningTables(store.request, store.slug, [TABLE_NUMBER]);
    await provide(store);
    await store.remove();
  },
});

test("calls staff from the table and follows the call until it is done", async ({
  page,
  store,
}) => {
  const storeUrl = `${API_URL}/api/organizations/${store.slug}`;
  const tokenResponse = await store.request.get(
    `${storeUrl}/dine-in-tables/${TABLE_NUMBER}/token`,
  );
  expect(tokenResponse.ok(), await tokenResponse.text()).toBe(true);
  const { token } = (await tokenResponse.json()) as { token: string };

  await page.goto(
    `/order/dine-in/${store.slug}?${new URLSearchParams({
      tableNumber: String(TABLE_NUMBER),
      tableToken: token,
    })}`,
  );

  const card = page.getByRole("region", { name: title });
  const callButton = card.getByRole("button", { name: title });
  const cleaning = page.getByRole("menuitem", { name: type.cleaning });
  const assistance = page.getByRole("menuitem", { name: type.assistance });
  await clickUntilVisible(callButton, cleaning);
  await cleaning.click();
  await expect(card.getByText(status.pending)).toBeVisible();
  await clickUntilVisible(callButton, assistance);
  await expect(cleaning).toBeHidden();
  await page.keyboard.press("Escape");

  const callsUrl = `${storeUrl}/service-calls`;
  const listed = await store.request.get(callsUrl);
  expect(listed.ok(), await listed.text()).toBe(true);
  const [{ id }] = (await listed.json()) as { id: string }[];

  const accepted = await store.request.post(`${callsUrl}/${id}/accept`);
  expect(accepted.ok(), await accepted.text()).toBe(true);
  await expect(card.getByText(status.accepted)).toBeVisible(LIVE_UPDATE);

  const completed = await store.request.post(`${callsUrl}/${id}/complete`);
  expect(completed.ok(), await completed.text()).toBe(true);
  await expect(card.getByText(status.accepted)).toBeHidden(LIVE_UPDATE);
  await clickUntilVisible(callButton, cleaning);
});
