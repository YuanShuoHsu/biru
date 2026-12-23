import { randomUUID } from "node:crypto";

import { type PlaywrightWorkerArgs, expect } from "@playwright/test";

import { postAuth } from "./accounts";
import { API_URL } from "./fixtures";
import { newAdmin } from "./menuItems";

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
