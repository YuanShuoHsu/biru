import dayjs from "dayjs";
import timezonePlugin from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

import {
  LOW_STOCK_THRESHOLD,
  SERVING_TEMPERATURE_OF_LEVEL,
} from "@/constants/menus";
import { FEATURED_LIMIT, NEW_PRODUCT_DAYS } from "@/constants/tab";
import { STORE_TIMEZONE } from "@/constants/timezone";

import type { CartAddOn, CartItem } from "@/stores/cart-store";

import { allergenValues, servingTemperatureLevelValues } from "@/types/api";

import type {
  MenuLabels,
  OrderMenu,
  OrderMenuAddOnItem,
  OrderMenuItem,
  OrderMenuModifier,
  OrderMenuModifierGroup,
  OrderMenuOffer,
  ServingTemperature,
  ServingTemperatureLevel,
  Sweetness,
  SweetnessLevel,
  VegetarianCategory,
} from "@/types/menus";
import type { ApiOrderMode } from "@/types/orderMode";

dayjs.extend(utc);
dayjs.extend(timezonePlugin);

type StockedEntry = Pick<
  OrderMenuOffer,
  "availability" | "dailyLimit" | "eligibleQuantity" | "inventoryLevel"
>;

export const isStockLeftShown = (offer?: StockedEntry): boolean => {
  const stock = offer?.inventoryLevel?.value;
  if (stock == null || stock <= 0) return false;
  if (offer?.availability === "SoldOut") return false;

  return offer?.dailyLimit != null || stock <= LOW_STOCK_THRESHOLD;
};

interface PromoInfo {
  price: number;
  validThrough: Date | null;
}

// API 計價用同一個格式判斷促銷期間，改這裡要一起改
const PROMO_DATE_PATTERN =
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2}))?$/;

const storeDateOf = (value: string): string | null => {
  if (!PROMO_DATE_PATTERN.test(value)) return null;
  const date = dayjs.utc(value);
  return date.isValid() ? date.tz(STORE_TIMEZONE).format("YYYY-MM-DD") : null;
};

export const getActivePromo = (offer?: OrderMenuOffer): PromoInfo | null => {
  const priceSpecification = offer?.priceSpecification;
  if (!priceSpecification) return null;

  const { validFrom, validThrough } = priceSpecification;
  const firstDay = validFrom ? storeDateOf(validFrom) : undefined;
  const lastDay = validThrough ? storeDateOf(validThrough) : undefined;
  const today = dayjs().tz(STORE_TIMEZONE).format("YYYY-MM-DD");

  if (firstDay === null || lastDay === null) return null;
  if (firstDay && today < firstDay) return null;
  if (lastDay && today > lastDay) return null;

  return {
    price: Number(priceSpecification.price),
    validThrough: lastDay ? new Date(lastDay) : null,
  };
};

export const getServingTemperatureLevels = (
  servingTemperatures: ServingTemperature[],
): ServingTemperatureLevel[] =>
  servingTemperatureLevelValues.filter((level) =>
    servingTemperatures.includes(SERVING_TEMPERATURE_OF_LEVEL[level]),
  );

export const allowsServingTemperatureLevel = (
  { servingTemperatures }: OrderMenuModifier,
  servingTemperatureLevel: ServingTemperatureLevel | null,
): boolean =>
  !servingTemperatureLevel ||
  !servingTemperatures ||
  servingTemperatures.includes(
    SERVING_TEMPERATURE_OF_LEVEL[servingTemperatureLevel],
  );

type ModifierRuleItem = Pick<
  OrderMenuItem,
  "excludedModifierIds" | "modifierGroups"
>;

const findModifier = (
  { modifierGroups }: ModifierRuleItem,
  modifierId: string,
): OrderMenuModifier | undefined =>
  modifierGroups
    .flatMap(({ modifiers }) => modifiers)
    .find(({ id }) => id === modifierId);

// 品項連結了有辣度的選項群組、且沒把這些辣度選項全部排除時，客人可以選辣度
export const hasSpiceOptions = ({
  excludedModifierIds,
  modifierGroups,
}: ModifierRuleItem): boolean =>
  modifierGroups.some(({ modifiers }) =>
    modifiers.some(
      ({ id, spiceLevel }) => !!spiceLevel && !excludedModifierIds.includes(id),
    ),
  );

export const isModifierOnItem = (
  modifier: OrderMenuModifier,
  item: ModifierRuleItem,
  servingTemperatureLevel: ServingTemperatureLevel | null,
): boolean => {
  if (
    item.excludedModifierIds.includes(modifier.id) ||
    modifier.requiredModifiersMissing ||
    !allowsServingTemperatureLevel(modifier, servingTemperatureLevel)
  )
    return false;

  return (
    modifier.requiresModifierIds.length === 0 ||
    modifier.requiresModifierIds.some((requiredId) => {
      const required = findModifier(item, requiredId);

      return (
        !!required &&
        allowsServingTemperatureLevel(required, servingTemperatureLevel)
      );
    })
  );
};

export const getMissingRequiredModifiers = (
  { requiresModifierIds }: OrderMenuModifier,
  item: ModifierRuleItem,
  selectedIds: string[],
): OrderMenuModifier[] =>
  requiresModifierIds.some((id) => selectedIds.includes(id))
    ? []
    : requiresModifierIds.flatMap((id) => findModifier(item, id) ?? []);

export const getConflictingModifiers = (
  { excludesModifierIds }: OrderMenuModifier,
  item: ModifierRuleItem,
  selectedIds: string[],
): OrderMenuModifier[] =>
  excludesModifierIds
    .filter((id) => selectedIds.includes(id))
    .flatMap((id) => findModifier(item, id) ?? []);

export const getSelectedModifierIds = (
  { modifierGroups }: ModifierRuleItem,
  selections: Record<string, string[]>,
): string[] => modifierGroups.flatMap(({ id }) => selections[id] || []);

export const pruneModifierSelections = (
  item: ModifierRuleItem,
  selections: Record<string, string[]>,
  servingTemperatureLevel: ServingTemperatureLevel | null,
): { selections: Record<string, string[]>; removed: OrderMenuModifier[] } => {
  const removed: OrderMenuModifier[] = [];
  let current = selections;

  for (;;) {
    const selectedIds = getSelectedModifierIds(item, current);
    const kept: string[] = [];

    const next = Object.fromEntries(
      item.modifierGroups.map(({ id: groupId }) => [
        groupId,
        (current[groupId] || []).filter((modifierId) => {
          const modifier = findModifier(item, modifierId);
          const allowed =
            !modifier ||
            (isModifierOnItem(modifier, item, servingTemperatureLevel) &&
              getMissingRequiredModifiers(modifier, item, selectedIds)
                .length === 0 &&
              getConflictingModifiers(modifier, item, kept).length === 0);

          if (allowed) kept.push(modifierId);
          else if (modifier) removed.push(modifier);

          return allowed;
        }),
      ]),
    );

    if (kept.length === selectedIds.length)
      return { selections: { ...current, ...next }, removed };

    current = { ...current, ...next };
  }
};

const isModifierGroupOfferedIn = (
  { modifiers }: OrderMenuModifierGroup,
  mode: ApiOrderMode,
  isOnItem: (modifier: OrderMenuModifier) => boolean = () => true,
) => {
  const listed = modifiers.filter(
    ({ availability }) => availability !== "Discontinued",
  );

  return (
    listed.length === 0 ||
    listed.some(
      (modifier) =>
        modifier.availableModes.includes(mode) && isOnItem(modifier),
    )
  );
};

export const getRequiredSelectionCount = (
  group: OrderMenuModifierGroup,
  mode: ApiOrderMode,
  item: ModifierRuleItem,
  servingTemperatureLevel: ServingTemperatureLevel | null,
): number =>
  isModifierGroupOfferedIn(group, mode, (modifier) =>
    isModifierOnItem(modifier, item, servingTemperatureLevel),
  )
    ? group.minSelectionCount
    : 0;

export const scopeMenuToMode = (
  menu: OrderMenu,
  mode: ApiOrderMode,
): OrderMenu => {
  const scopeModifierGroups = <
    T extends { modifierGroups: OrderMenuModifierGroup[] },
  >(
    item: T,
  ): T => ({
    ...item,
    modifierGroups: item.modifierGroups.filter((group) =>
      isModifierGroupOfferedIn(group, mode),
    ),
  });

  return {
    ...menu,
    sections: menu.sections.map((section) => ({
      ...section,
      menuItems: section.menuItems.map((item) => ({
        ...scopeModifierGroups(item),
        addOns: item.addOns.map((addOn) => ({
          ...addOn,
          menuItems: addOn.menuItems.map(scopeModifierGroups),
        })),
      })),
    })),
  };
};

export const hasUnsatisfiableModifierGroup = (
  modifierGroups: OrderMenuModifierGroup[],
  mode: ApiOrderMode,
): boolean =>
  modifierGroups.some(
    ({ minSelectionCount, modifiers }) =>
      modifiers.filter(
        ({ availability, availableModes }) =>
          availability !== "SoldOut" &&
          availability !== "Discontinued" &&
          availableModes.includes(mode),
      ).length < minSelectionCount,
  );

export const ADD_ON_OPTION_ID = "addOns";

export const getAddOnItems = (item: OrderMenuItem): OrderMenuAddOnItem[] => {
  const seen = new Set<string>();

  return item.addOns
    .flatMap(({ menuItems }) => menuItems)
    .filter(({ id }) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
};

const getItemPrice = (offer?: OrderMenuOffer): number => {
  const promo = getActivePromo(offer);

  return promo !== null ? promo.price : Number(offer?.price || 0);
};

export const getAddOnPrice = (addOnItem: OrderMenuAddOnItem): number =>
  getItemPrice(addOnItem.offers[0]);

export const getGroupsExtraCost = (
  groups: OrderMenuModifierGroup[],
  selections: Record<string, string[]>,
  basePrice: number,
): number => {
  const selectedModifiers = groups.flatMap(({ id, modifiers }) =>
    modifiers.filter((modifier) => selections[id]?.includes(modifier.id)),
  );
  const adjustment = selectedModifiers.reduce(
    (sum, { priceAdjustment }) => sum + Number(priceAdjustment || 0),
    0,
  );
  const ownCupDiscount =
    selectedModifiers.find(({ ownCupDiscount }) => ownCupDiscount)
      ?.ownCupDiscount ?? 0;

  return adjustment - Math.min(ownCupDiscount, basePrice + adjustment);
};

const calcCartItemExtraCost = (
  item: OrderMenuItem,
  modifiers: Record<string, string[]>,
  addOns: CartAddOn[],
): number => {
  const modifierExtraCost = getGroupsExtraCost(
    item.modifierGroups,
    modifiers,
    getItemPrice(item.offers[0]),
  );

  const addOnMap = new Map(addOns.map((a) => [a.menuItemId, a]));
  const selectedAddOnItems = getAddOnItems(item).filter(({ id }) =>
    addOnMap.has(id),
  );

  const addOnExtraCost = selectedAddOnItems.reduce((sum, addOnItem) => {
    const addOnModifiers = addOnMap.get(addOnItem.id)?.modifiers || {};
    const addOnPrice = getAddOnPrice(addOnItem);

    return (
      sum +
      addOnPrice +
      getGroupsExtraCost(addOnItem.modifierGroups, addOnModifiers, addOnPrice)
    );
  }, 0);

  return modifierExtraCost + addOnExtraCost;
};

export const calcCartItemAmount = (
  menu: OrderMenu | null,
  item: CartItem,
): number => {
  const { menuItemId, modifiers, addOns, quantity } = item;
  const menuItem = findItemById(menu, menuItemId);
  if (!menuItem) return 0;

  const offer = menuItem.offers[0];
  const price = getItemPrice(offer);
  const extraCost = calcCartItemExtraCost(menuItem, modifiers, addOns);

  return (price + extraCost) * quantity;
};

const getCartMenuItems = (
  menu: OrderMenu | null,
  cartItemsList: CartItem[],
): (OrderMenuItem | OrderMenuAddOnItem)[] =>
  cartItemsList.flatMap(({ addOns, menuItemId }) => {
    const item = findItemById(menu, menuItemId);
    if (!item) return [];

    const addOnItems = getAddOnItems(item);

    return [
      item,
      ...addOns.flatMap(({ menuItemId }) =>
        addOnItems.filter(({ id }) => id === menuItemId),
      ),
    ];
  });

export const getCartAvailableHours = (
  menu: OrderMenu | null,
  cartItemsList: CartItem[],
): { availableHours: string; name: string }[] =>
  getCartMenuItems(menu, cartItemsList).map(({ name, offers }) => ({
    availableHours: offers[0]?.availableHours || "",
    name,
  }));

export const getCartLeadTimeMinutes = (
  menu: OrderMenu | null,
  cartItemsList: CartItem[],
): number =>
  Math.max(
    0,
    ...getCartMenuItems(menu, cartItemsList).map(
      ({ offers }) => offers[0]?.deliveryLeadTimeMinutes ?? 0,
    ),
  );

export const getItemKey = ({
  addOns,
  menuItemId,
  modifiers,
  servingTemperatureLevel,
  sweetnessLevel,
}: Omit<CartItem, "quantity">): string => {
  const parts = [
    ...(servingTemperatureLevel
      ? [`servingTemperatureLevel:${servingTemperatureLevel}`]
      : []),
    ...(sweetnessLevel ? [`sweetnessLevel:${sweetnessLevel}`] : []),
    ...Object.entries(modifiers).flatMap(([groupId, selected]) =>
      [...selected].sort().map((modifierId) => `${groupId}:${modifierId}`),
    ),
    ...[...addOns]
      .sort((a, b) => a.menuItemId.localeCompare(b.menuItemId))
      .flatMap(
        ({
          menuItemId: addOnId,
          modifiers,
          servingTemperatureLevel: addOnServingTemperatureLevel,
          sweetnessLevel: addOnSweetnessLevel,
        }) => [
          `${ADD_ON_OPTION_ID}:${addOnId}`,
          ...(addOnServingTemperatureLevel
            ? [
                `${ADD_ON_OPTION_ID}:${addOnId}:servingTemperatureLevel:${addOnServingTemperatureLevel}`,
              ]
            : []),
          ...(addOnSweetnessLevel
            ? [
                `${ADD_ON_OPTION_ID}:${addOnId}:sweetnessLevel:${addOnSweetnessLevel}`,
              ]
            : []),
          ...Object.entries(modifiers).flatMap(([groupId, selected]) =>
            [...selected]
              .sort()
              .map(
                (modifierId) =>
                  `${ADD_ON_OPTION_ID}:${addOnId}:${groupId}:${modifierId}`,
              ),
          ),
        ],
      ),
  ];

  return parts.length > 0 ? `${menuItemId}_${parts.join("_")}` : menuItemId;
};

export const findItemById = (
  menu: OrderMenu | null,
  itemId: string,
): OrderMenuItem | undefined =>
  menu?.sections
    ?.flatMap(({ menuItems }) => menuItems)
    .find(({ id }) => id === itemId);

export const getTopSoldItems = (menu: OrderMenu | null): OrderMenuItem[] =>
  (menu?.sections || [])
    .flatMap(({ menuItems }) => menuItems)
    .filter(({ sold }) => sold > 0)
    .sort((a, b) => b.sold - a.sold)
    .slice(0, FEATURED_LIMIT);

export const getLatestItems = (menu: OrderMenu | null): OrderMenuItem[] =>
  (menu?.sections || [])
    .flatMap(({ menuItems }) => menuItems)
    .filter(
      ({ createdAt }) =>
        dayjs().diff(dayjs(createdAt), "day") <= NEW_PRODUCT_DAYS,
    )
    .sort((a, b) => dayjs(b.createdAt).diff(dayjs(a.createdAt)))
    .slice(0, FEATURED_LIMIT);

export const getOfferStock = (offer?: StockedEntry): number | null => {
  if (
    offer?.availability === "SoldOut" ||
    offer?.availability === "Discontinued"
  )
    return 0;

  // || 把 0 當 null，null 代表無追蹤，缺貨變無限制
  return offer?.inventoryLevel?.value ?? null;
};

export const getOfferPurchaseLimit = (
  offer: StockedEntry | undefined,
  purchasedToday: number,
): number | null => {
  const maxValue = offer?.eligibleQuantity?.maxValue;

  return maxValue == null ? null : Math.max(0, maxValue - purchasedToday);
};

const getOfferCap = (
  offer: StockedEntry | undefined,
  purchasedToday: number,
): number => {
  const stock = getOfferStock(offer);
  const limit = getOfferPurchaseLimit(offer, purchasedToday);

  return Math.min(stock ?? Infinity, limit ?? Infinity);
};

export const getItemPurchaseLimit = (
  menu: OrderMenu | null,
  itemId: string,
  purchasedToday: number,
): number | null =>
  getOfferPurchaseLimit(findItemById(menu, itemId)?.offers[0], purchasedToday);

export const getItemStock = (
  menu: OrderMenu | null,
  itemId: string,
  mode: ApiOrderMode,
): number | null => {
  const item = findItemById(menu, itemId);
  if (!item) return 0;
  if (!item.availableModes.includes(mode)) return 0;

  return getOfferStock(item.offers[0]);
};

const isInvalidServingTemperatureLevel = (
  servingTemperatures: ServingTemperature[],
  servingTemperatureLevel: ServingTemperatureLevel | null,
): boolean =>
  servingTemperatures.length > 0
    ? !servingTemperatureLevel ||
      !servingTemperatures.includes(
        SERVING_TEMPERATURE_OF_LEVEL[servingTemperatureLevel],
      )
    : !!servingTemperatureLevel;

// 只有可調才看客人選的值；不可調時後端以品項設定為準，再訂一次帶回的固定甜度不算錯
const isInvalidSweetnessLevel = (
  sweetness: Sweetness,
  sweetnessLevel: SweetnessLevel | null,
): boolean => sweetness === "Adjustable" && !sweetnessLevel;

const getDisplaySweetnessLevel = (
  { fixedSweetnessLevel, sweetness }: OrderMenuItem | OrderMenuAddOnItem,
  sweetnessLevel: SweetnessLevel | null,
): SweetnessLevel | null =>
  sweetness === "Adjustable"
    ? sweetnessLevel
    : sweetness === "Fixed"
      ? fixedSweetnessLevel || null
      : null;

export const hasInvalidChoices = (
  menu: OrderMenu | null,
  item: CartItem,
  mode: ApiOrderMode,
): boolean => {
  const menuItem = findItemById(menu, item.menuItemId);
  if (!menuItem) return false;

  const hasInvalidSelections = (
    ruleItem: ModifierRuleItem,
    selections: Record<string, string[]>,
    servingTemperatureLevel: ServingTemperatureLevel | null,
  ) => {
    const selectedIds = Object.values(selections).flat();

    return (
      selectedIds.some((selectedId) => {
        const modifier = findModifier(ruleItem, selectedId);

        return (
          !modifier ||
          !modifier.availableModes.includes(mode) ||
          modifier.availability === "SoldOut" ||
          modifier.availability === "Discontinued" ||
          !isModifierOnItem(modifier, ruleItem, servingTemperatureLevel) ||
          getMissingRequiredModifiers(modifier, ruleItem, selectedIds).length >
            0 ||
          getConflictingModifiers(modifier, ruleItem, selectedIds).length > 0
        );
      }) ||
      ruleItem.modifierGroups.some((group) => {
        const selected = selections[group.id] || [];

        return (
          selected.length <
            getRequiredSelectionCount(
              group,
              mode,
              ruleItem,
              servingTemperatureLevel,
            ) ||
          (group.maxSelectionCount != null &&
            selected.length > group.maxSelectionCount)
        );
      })
    );
  };

  if (
    isInvalidServingTemperatureLevel(
      menuItem.servingTemperatures,
      item.servingTemperatureLevel,
    ) ||
    isInvalidSweetnessLevel(menuItem.sweetness, item.sweetnessLevel) ||
    hasInvalidSelections(menuItem, item.modifiers, item.servingTemperatureLevel)
  )
    return true;

  const addOnItems = getAddOnItems(menuItem);

  return item.addOns.some(
    ({ menuItemId, modifiers, servingTemperatureLevel, sweetnessLevel }) => {
      const addOnItem = addOnItems.find(({ id }) => id === menuItemId);
      if (!addOnItem) return true;

      return (
        !addOnItem.availableModes.includes(mode) ||
        isInvalidServingTemperatureLevel(
          addOnItem.servingTemperatures,
          servingTemperatureLevel,
        ) ||
        isInvalidSweetnessLevel(addOnItem.sweetness, sweetnessLevel) ||
        hasInvalidSelections(addOnItem, modifiers, servingTemperatureLevel)
      );
    },
  );
};

type AddOnLimitResult = { cap: number; names: string[] };

const toLimitResult = (
  entries: { available: number; name: string }[],
): AddOnLimitResult =>
  entries.reduce<AddOnLimitResult>(
    (acc, { available, name }) => {
      if (available < acc.cap) return { cap: available, names: [name] };
      if (
        available === acc.cap &&
        acc.cap !== Infinity &&
        !acc.names.includes(name)
      )
        acc.names.push(name);

      return acc;
    },
    { cap: Infinity, names: [] },
  );

export const mergeLimits = (...results: AddOnLimitResult[]): AddOnLimitResult =>
  toLimitResult(
    results.flatMap(({ cap, names }) =>
      names.map((name) => ({ available: cap, name })),
    ),
  );

export const getAddOnsCap = (
  selectedAddOnItems: OrderMenuAddOnItem[],
  getUsedQuantity: (addOnId: string) => number,
  getPurchasedToday: (addOnId: string) => number,
): AddOnLimitResult =>
  toLimitResult(
    selectedAddOnItems.map(({ id, name, offers }) => ({
      available:
        getOfferCap(offers[0], getPurchasedToday(id)) - getUsedQuantity(id),
      name,
    })),
  );

type ModifierSelections = Pick<CartItem, "modifiers"> & {
  addOns: Pick<CartAddOn, "modifiers">[];
};

export const getModifierServings = (
  { addOns, modifiers }: ModifierSelections,
  modifierId: string,
): number =>
  [modifiers, ...addOns.map((addOn) => addOn.modifiers)]
    .flatMap((selections) => Object.values(selections).flat())
    .filter((id) => id === modifierId).length;

export const getModifierTotalQuantity = (
  items: (ModifierSelections & Pick<CartItem, "quantity">)[],
  modifierId: string,
): number =>
  items.reduce(
    (sum, item) => sum + getModifierServings(item, modifierId) * item.quantity,
    0,
  );

export const getItemModifiers = (item: OrderMenuItem): OrderMenuModifier[] =>
  [item, ...getAddOnItems(item)].flatMap(({ modifierGroups }) =>
    modifierGroups.flatMap(({ modifiers }) => modifiers),
  );

export const getModifiersCap = (
  modifiers: OrderMenuModifier[],
  selections: ModifierSelections,
  getUsedQuantity: (modifierId: string) => number,
  getPurchasedToday: (modifierId: string) => number,
): AddOnLimitResult =>
  toLimitResult(
    modifiers.flatMap((modifier) => {
      const servings = getModifierServings(selections, modifier.id);

      return servings > 0
        ? [
            {
              available: Math.floor(
                (getOfferCap(modifier, getPurchasedToday(modifier.id)) -
                  getUsedQuantity(modifier.id)) /
                  servings,
              ),
              name: modifier.displayName,
            },
          ]
        : [];
    }),
  );

export const getLimitingModifiersCap = (
  menu: OrderMenu | null,
  item: CartItem,
  getUsedQuantity: (modifierId: string) => number,
  getPurchasedToday: (modifierId: string) => number,
): AddOnLimitResult => {
  const menuItem = findItemById(menu, item.menuItemId);
  if (!menuItem) return { cap: Infinity, names: [] };

  return getModifiersCap(
    getItemModifiers(menuItem),
    item,
    getUsedQuantity,
    getPurchasedToday,
  );
};

export const getLimitingAddOnsCap = (
  menu: OrderMenu | null,
  menuItemId: string,
  addOns: CartAddOn[],
  getUsedQuantity: (addOnId: string) => number,
  getPurchasedToday: (addOnId: string) => number,
): AddOnLimitResult => {
  const item = findItemById(menu, menuItemId);
  if (!item) return { cap: Infinity, names: [] };

  const selectedAddOnItems = getAddOnItems(item).filter(({ id }) =>
    addOns.some((addOn) => addOn.menuItemId === id),
  );

  return getAddOnsCap(selectedAddOnItems, getUsedQuantity, getPurchasedToday);
};

interface ChoiceNameOptions {
  addOnLabel?: string;
  colon: string;
  delimiter: string;
  getServingTemperatureLevelLabel: (level: ServingTemperatureLevel) => string;
  getServingTemperatureLevelName: (level: ServingTemperatureLevel) => string;
  getSweetnessLevelName: (level: SweetnessLevel) => string;
  parenthesisOpen: string;
  parenthesisClose: string;
  sweetnessLabel: string;
}

export const getChoiceNames = (
  menu: OrderMenu | null,
  {
    addOns,
    menuItemId,
    modifiers,
    servingTemperatureLevel,
    sweetnessLevel,
  }: CartItem,
  {
    addOnLabel,
    colon,
    delimiter,
    getServingTemperatureLevelLabel,
    getServingTemperatureLevelName,
    getSweetnessLevelName,
    parenthesisOpen,
    parenthesisClose,
    sweetnessLabel,
  }: ChoiceNameOptions,
): string => {
  const item = findItemById(menu, menuItemId);
  if (!item) return "";

  const getSelectionParts = (
    modifierGroups: OrderMenuModifierGroup[],
    selections: Record<string, string[]>,
    level: ServingTemperatureLevel | null,
    displaySweetnessLevel: SweetnessLevel | null,
  ): string[] => [
    ...(level
      ? [
          `${getServingTemperatureLevelLabel(level)}${colon}${getServingTemperatureLevelName(level)}`,
        ]
      : []),
    ...(displaySweetnessLevel
      ? [
          `${sweetnessLabel}${colon}${getSweetnessLevelName(displaySweetnessLevel)}`,
        ]
      : []),
    ...Object.entries(selections).flatMap(([groupId, modifierIds]) => {
      if (!modifierIds.length) return [];

      const group = modifierGroups.find(({ id }) => id === groupId);
      const names = modifierIds
        .map(
          (modifierId) =>
            group?.modifiers.find(({ id }) => id === modifierId)?.displayName,
        )
        .filter(Boolean)
        .join(delimiter);

      return names ? [`${group?.displayName ?? ""}${colon}${names}`] : [];
    }),
  ];

  const addOnItems = getAddOnItems(item);
  const addOnNames = addOns
    .map(
      ({
        menuItemId: addOnId,
        modifiers,
        servingTemperatureLevel: addOnServingTemperatureLevel,
        sweetnessLevel: addOnSweetnessLevel,
      }) => {
        const addOnItem = addOnItems.find(({ id }) => id === addOnId);
        if (!addOnItem) return "";

        const modifierParts = getSelectionParts(
          addOnItem.modifierGroups,
          modifiers,
          addOnServingTemperatureLevel,
          getDisplaySweetnessLevel(addOnItem, addOnSweetnessLevel),
        ).join(delimiter);

        return modifierParts
          ? `${addOnItem.name}${parenthesisOpen}${modifierParts}${parenthesisClose}`
          : addOnItem.name;
      },
    )
    .filter(Boolean)
    .join(delimiter);

  return [
    ...getSelectionParts(
      item.modifierGroups,
      modifiers,
      servingTemperatureLevel,
      getDisplaySweetnessLevel(item, sweetnessLevel),
    ),
    ...(addOnNames ? [`${addOnLabel ?? ""}${colon}${addOnNames}`] : []),
  ].join(delimiter);
};

const combineVegetarianCategories = (
  categories: (VegetarianCategory | null)[],
): VegetarianCategory | null => {
  if (categories.includes(null)) return null;
  // 植物五辛素可含奶蛋，有五辛的部分就決定了類別
  if (categories.includes("FivePungent")) return "FivePungent";

  const hasEgg = categories.some(
    (value) => value === "Ovo" || value === "OvoLacto",
  );
  const hasMilk = categories.some(
    (value) => value === "Lacto" || value === "OvoLacto",
  );

  return hasEgg && hasMilk
    ? "OvoLacto"
    : hasEgg
      ? "Ovo"
      : hasMilk
        ? "Lacto"
        : "Vegan";
};

export const mergeMenuLabels = (
  item: MenuLabels,
  modifiers: MenuLabels[],
): MenuLabels => {
  if (!item.derivable) return item;

  const parts = [item, ...modifiers.filter(({ derivable }) => derivable)];
  const originsOf = (animal: keyof MenuLabels["animalOrigins"]) => {
    const codes = [
      ...new Set(
        parts.flatMap(({ animalOrigins }) => animalOrigins[animal] ?? []),
      ),
    ].sort();

    return codes.length ? { [animal]: codes } : {};
  };

  return {
    animalOrigins: { ...originsOf("pork"), ...originsOf("beef") },
    geneticallyModified: parts.some(
      ({ geneticallyModified }) => geneticallyModified,
    ),
    allergens: allergenValues.filter((allergen) =>
      parts.some(({ allergens }) => allergens.includes(allergen)),
    ),
    vegetarianCategory: combineVegetarianCategories(
      parts.map(({ vegetarianCategory }) => vegetarianCategory),
    ),
    derivable: true,
  };
};

export const getSelectedLabels = (
  item: ModifierRuleItem & { labels: MenuLabels },
  selections: Record<string, string[]>,
): MenuLabels => {
  const selectedIds = getSelectedModifierIds(item, selections);

  return mergeMenuLabels(
    item.labels,
    item.modifierGroups.flatMap(({ modifiers }) =>
      modifiers
        .filter(({ id }) => selectedIds.includes(id))
        .map(({ labels }) => labels),
    ),
  );
};

export const isExcludedByAllergens = (
  { allergens, derivable }: MenuLabels,
  excludedAllergens: readonly string[],
) =>
  excludedAllergens.length > 0 &&
  (!derivable ||
    allergens.some((allergen) => excludedAllergens.includes(allergen)));
