import { randomUUID } from "node:crypto";

import { type Page, type PlaywrightWorkerArgs, expect } from "@playwright/test";

import dialogMessages from "../messages/zh-TW/dialog.json";

import {
  API_URL,
  PLATFORM_ADMIN_STATE,
  STORE,
  clickUntilVisible,
} from "./fixtures";

type PlaywrightLibrary = PlaywrightWorkerArgs["playwright"];

const LANGUAGES = ["zh-TW", "zh-CN", "en", "ja", "ko"];
const CATALOG_PATH = `/organizations/${STORE.slug}/catalog`;

const localized = (text: string) =>
  Object.fromEntries(LANGUAGES.map((language) => [language, text]));

export interface Modifier {
  displayName: string;
  // 用同群組選項的名稱指定，要列在被指定的選項之後
  excludes?: string[];
  [field: string]: unknown;
}

interface MenuItemFixture {
  addOns?: { catalogItemId: string; price: string }[];
  fields?: object;
  modifiers?: Modifier[];
  offer: { price: string; [field: string]: unknown };
}

export const newAdmin = async (playwright: PlaywrightLibrary) => {
  const request = await playwright.request.newContext({
    extraHTTPHeaders: { origin: "http://localhost:3000" },
    storageState: PLATFORM_ADMIN_STATE,
  });
  const send = async <T>(
    method: "patch" | "post",
    path: string,
    data: object,
  ) => {
    const response = await request[method](`${API_URL}/api${path}`, { data });
    expect(response.ok()).toBe(true);

    return (await response.json()) as T;
  };

  return { dispose: () => request.dispose(), request, send };
};

export type Admin = Awaited<ReturnType<typeof newAdmin>>;

const createModifierGroup = async ({ send }: Admin, modifiers: Modifier[]) => {
  const group = await send<{ id: string }>(
    "post",
    `${CATALOG_PATH}/modifier-groups`,
    {
      displayName: localized("E2E options"),
      maxSelectionCount: null,
      minSelectionCount: 1,
    },
  );
  const ids = new Map<string, string>();
  for (const { displayName, excludes = [], ...fields } of modifiers) {
    const { id } = await send<{ id: string }>(
      "post",
      `/catalog-modifier-groups/${group.id}/modifiers`,
      {
        ...fields,
        displayName: localized(displayName),
        excludesModifierIds: excludes.map((name) => ids.get(name)),
      },
    );
    ids.set(displayName, id);
  }

  return group.id;
};

// 每個測試用自己的品項，改售價或售完才不會影響同時跑的測試
export const createMenuItem = async (
  admin: Admin,
  { addOns, fields, modifiers, offer }: MenuItemFixture,
) => {
  const name = `E2E ${randomUUID().slice(0, 8)}`;
  const section = await admin.send<{ id: string }>(
    "post",
    `${CATALOG_PATH}/sections`,
    { name: localized(`${name} section`) },
  );
  const { id: catalogItemId } = await admin.send<{ id: string }>(
    "post",
    `${CATALOG_PATH}/items`,
    {
      ...fields,
      addOns,
      catalogSectionId: section.id,
      modifierGroupIds: modifiers && [
        await createModifierGroup(admin, modifiers),
      ],
      name: localized(name),
      suggestedPrice: offer.price,
    },
  );
  const listing = await admin.send<{ offer: { id: string } }>(
    "post",
    `/organizations/${STORE.slug}/menu-items`,
    { catalogItemId, offer },
  );

  return { catalogItemId, name, offerId: listing.offer.id };
};

// 上方的推薦列也有同一張卡片，菜單裡的排在最後
export const menuCard = (page: Page, name: string) =>
  page.locator(".MuiCard-root").filter({ hasText: name }).last();

export const openMenuItem = async (page: Page, name: string) => {
  const itemDialog = page.getByRole("dialog", { name });
  await clickUntilVisible(
    page.getByRole("button", { name: new RegExp(`^${name}`) }).last(),
    itemDialog,
  );

  return itemDialog;
};

export const addToCart = async (page: Page, name: string) => {
  const itemDialog = page.getByRole("dialog", { name });
  await itemDialog
    .getByRole("button", { name: dialogMessages.addToCart })
    .click();
  await expect(itemDialog).toBeHidden();
};
