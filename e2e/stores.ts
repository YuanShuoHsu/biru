import { randomUUID } from "node:crypto";

import {
  type APIRequestContext,
  type Page,
  type PlaywrightWorkerArgs,
  expect,
} from "@playwright/test";

import { postAuth } from "./accounts";
import { API_URL } from "./fixtures";
import { localized, newAdmin } from "./menuItems";

const diningTablesUrl = (slug: string) =>
  `${API_URL}/api/organizations/${slug}/dining-tables`;

const findDiningTables = async (request: APIRequestContext, slug: string) => {
  const response = await request.get(diningTablesUrl(slug));
  expect(response.ok(), await response.text()).toBe(true);
  const { tables } = (await response.json()) as {
    tables: { id: string; tableNumber: number }[];
  };

  return tables;
};

// 重試時桌位可能已經建好，只補還沒有的桌號
export const addDiningTables = async (
  request: APIRequestContext,
  slug: string,
  tableNumbers: number[],
) => {
  const existing = new Set(
    (await findDiningTables(request, slug)).map(
      ({ tableNumber }) => tableNumber,
    ),
  );
  const missing = tableNumbers.filter((number) => !existing.has(number));
  if (!missing.length) return;

  const response = await request.post(diningTablesUrl(slug), {
    data: { maxPartySize: 4, minPartySize: 1, tableNumbers: missing },
  });
  expect(response.ok(), await response.text()).toBe(true);
};

export const removeDiningTables = async (
  request: APIRequestContext,
  slug: string,
) => {
  const tables = await findDiningTables(request, slug);
  const response = await request.delete(diningTablesUrl(slug), {
    data: { ids: tables.map(({ id }) => id) },
  });
  expect(response.ok(), await response.text()).toBe(true);
};

export const createStore = async (
  playwright: PlaywrightWorkerArgs["playwright"],
  fields: object = {},
) => {
  const { dispose, request, send } = await newAdmin(playwright);
  const slug = `e2e-${randomUUID().slice(0, 8)}`;
  const created = await postAuth(request, "organization/create", {
    addressCountry: "TW",
    addressLocality: "大園區",
    addressRegion: "桃園市",
    name: slug,
    slug,
    streetAddress: "測試路 1 號",
  });
  expect(created.ok(), await created.text()).toBe(true);
  const { id } = (await created.json()) as { id: string };

  const update = async (data: object) => {
    const updated = await postAuth(request, "organization/update", {
      data,
      organizationId: id,
    });
    expect(updated.ok(), await updated.text()).toBe(true);
  };
  await update(fields);

  // 有候位紀錄的門市不能刪，改成停業
  const remove = async () => {
    const deleted = await postAuth(request, "organization/delete", {
      organizationId: id,
    });
    if (!deleted.ok()) {
      const closed = await request.post(
        `${API_URL}/api/organizations/${id}/close`,
      );
      expect(closed.ok(), await closed.text()).toBe(true);
    }
    await dispose();
  };

  return { id, name: slug, remove, request, send, slug, update };
};

export type StoreFixture = Awaited<ReturnType<typeof createStore>>;

// 在門市上架一個自己的品牌品項
export const addMenuItem = async (
  { send, slug }: Pick<StoreFixture, "send" | "slug">,
  price: string,
  section: object = {},
) => {
  const name = `E2E ${randomUUID().slice(0, 8)}`;
  const { id: sectionId } = await send<{ id: string }>(
    "post",
    "/catalog/sections",
    { ...section, name: localized(`${name} section`) },
  );
  const { id: catalogItemId } = await send<{ id: string }>(
    "post",
    `/catalog/sections/${sectionId}/items`,
    { name: localized(name) },
  );
  await send("post", `/organizations/${slug}/menu-items`, {
    catalogItemId,
    offer: { price },
  });

  return { catalogItemId, name };
};

// 開櫃檯 QR code 印的網址
export const openCounter = async (
  page: Page,
  { request, slug }: StoreFixture,
) => {
  const response = await request.get(
    `${API_URL}/api/organizations/${slug}/order-modes/counter/token`,
  );
  const { token } = (await response.json()) as { token: string };
  const counterPath = `/zh-TW/order/counter/${slug}`;
  await page.goto(
    `/order/counter/${slug}?${new URLSearchParams({ modeToken: token })}`,
  );
  await page.waitForURL(({ pathname }) => pathname === counterPath);

  return counterPath;
};
