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
export const CATALOG_PATH = `/organizations/${STORE.slug}/catalog`;

export const localized = (text: string) =>
  Object.fromEntries(LANGUAGES.map((language) => [language, text]));

// 從今天開始的整整兩天，快轉三天就會在時段外
export const todayAndTomorrow = () => {
  const days = [0, 1].map((offset) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Taipei",
      weekday: "short",
    })
      .format(Date.now() + offset * 24 * 60 * 60 * 1000)
      .slice(0, 2),
  );

  return `${days.join(",")} 00:00-00:00`;
};

export interface Modifier {
  displayName: string;
  // 用同群組選項的名稱指定，要列在被指定的選項之後
  excludes?: string[];
  [field: string]: unknown;
}

interface MenuItemFixture {
  addOns?: { catalogItemId: string; price: string }[];
  catalogSectionId?: string;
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

  return { id: group.id, ids };
};

// 每個測試用自己的品項，改售價或售完才不會影響同時跑的測試
export const createMenuItem = async (
  admin: Admin,
  { addOns, catalogSectionId, fields, modifiers, offer }: MenuItemFixture,
) => {
  const name = `E2E ${randomUUID().slice(0, 8)}`;
  const sectionId =
    catalogSectionId ??
    (
      await admin.send<{ id: string }>("post", `${CATALOG_PATH}/sections`, {
        name: localized(`${name} section`),
      })
    ).id;
  const group = modifiers && (await createModifierGroup(admin, modifiers));
  const { id: catalogItemId, ownerOrganizationId } = await admin.send<{
    id: string;
    ownerOrganizationId: string;
  }>("post", `${CATALOG_PATH}/items`, {
    ...fields,
    addOns,
    catalogSectionId: sectionId,
    modifierGroupIds: group && [group.id],
    name: localized(name),
    suggestedPrice: offer.price,
  });
  const listing = await admin.send<{ id: string; offer: { id: string } }>(
    "post",
    `/organizations/${STORE.slug}/menu-items`,
    { catalogItemId, offer },
  );

  return {
    catalogItemId,
    catalogSectionId: sectionId,
    menuItemId: listing.id,
    modifierIds: group?.ids ?? new Map<string, string>(),
    name,
    offerId: listing.offer.id,
    ownerOrganizationId,
  };
};

// 售價 100、預設打 8 折的品項
export const createPromotedItem = async (
  admin: Admin,
  promotion: object = {},
) => {
  const item = await createMenuItem(admin, { offer: { price: "100" } });
  const promotionName = `${item.name} deal`;
  await admin.send("post", "/promotions", {
    // 單店獨家的品項只能用在只適用該門市的促銷
    applicableOrganizationIds: [item.ownerOrganizationId],
    catalogItemIds: [item.catalogItemId],
    discountType: "percentage",
    discountValue: 20,
    name: localized(promotionName),
    ...promotion,
  });

  return { ...item, promotionName };
};

// 標示由食譜裡的食材推算
export const addIngredient = async (
  admin: Admin,
  target: string | { modifierId: string },
  labels: object,
) => {
  const name = localized(`E2E ${randomUUID().slice(0, 8)}`);
  const { id: ingredientId } = await admin.send<{ id: string }>(
    "post",
    `/organizations/${STORE.slug}/ingredients`,
    {
      ...labels,
      eligibleQuantity: "1000",
      eligibleQuantityUnitCode: "GRM",
      name,
      price: "100",
      unitCode: "GRM",
    },
  );
  const recipe = await admin.send<{ id: string }>(
    "post",
    `/organizations/${STORE.slug}/recipes`,
    {
      ...(typeof target === "string" ? { menuItemId: target } : target),
      name,
    },
  );
  await admin.send("post", `/recipes/${recipe.id}/recipe-ingredients`, {
    ingredientId,
    requiredQuantity: "10",
  });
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
