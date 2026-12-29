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
  OrderMenuComboChoice,
  OrderMenuComboGroup,
  OrderMenuItem,
  OrderMenuModifier,
  OrderMenuModifierGroup,
  OrderMenuOffer,
  OrderMenuPromotion,
  ServingTemperature,
  ServingTemperatureLevel,
  Sweetness,
  SweetnessLevel,
  VegetarianCategory,
} from "@/types/menus";
import type { ApiOrderMode } from "@/types/orderMode";

import { canUseWebgl } from "@/utils/media/canUseWebgl";
import { isOpenAt } from "@/utils/openingHours";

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
  availableHours: string | null;
  name: string | null;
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

const getSpecifiedPromo = (offer?: OrderMenuOffer): PromoInfo | null => {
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
    availableHours: null,
    name: null,
    price: Number(priceSpecification.price),
    validThrough: lastDay ? new Date(lastDay) : null,
  };
};

const isPromotionRunning = ({
  availableHours,
  validFrom,
  validThrough,
}: OrderMenuPromotion): boolean => {
  const now = dayjs();

  return (
    (!validFrom || !now.isBefore(validFrom)) &&
    (!validThrough || !now.isAfter(validThrough)) &&
    (!availableHours || isOpenAt(availableHours, now.tz(STORE_TIMEZONE)))
  );
};

// 和後端一樣只取最低價的一個，比既有的促銷價低才套用；時段看現在，不看取餐時間
export const getActivePromo = (
  offer: OrderMenuOffer | undefined,
  isMember: boolean,
): PromoInfo | null =>
  (offer?.promotions ?? [])
    .filter(
      (promotion) =>
        (isMember || !promotion.isMemberOnly) && isPromotionRunning(promotion),
    )
    .reduce<PromoInfo | null>(
      (best, { availableHours, name, price, validThrough }) =>
        Number(price) < (best?.price ?? Number(offer?.price))
          ? {
              availableHours,
              name,
              price: Number(price),
              validThrough: validThrough ? new Date(validThrough) : null,
            }
          : best,
      getSpecifiedPromo(offer),
    );

// 現在套不到、但登入或換個時間會更便宜的促銷
export const getOtherPromotions = (
  offer: OrderMenuOffer | undefined,
  isMember: boolean,
): OrderMenuPromotion[] => {
  const price = getItemPrice(offer, isMember);

  return (offer?.promotions ?? []).filter(
    ({ price: promotionPrice, validThrough }) =>
      Number(promotionPrice) < price &&
      (!validThrough || !dayjs().isAfter(validThrough)),
  );
};

export const getMemberPrice = (offer?: OrderMenuOffer): number | null => {
  const price = getItemPrice(offer, true);

  return price < getItemPrice(offer, false) ? price : null;
};

export const hasPromotions = (menu: OrderMenu | null): boolean =>
  !!menu?.sections.some(({ menuItems }) =>
    menuItems.some((item) =>
      [item, ...item.addOns.flatMap(({ menuItems }) => menuItems)].some(
        ({ offers }) =>
          // 後端還沒更新時沒有這個欄位
          offers.some(({ promotions }) => promotions?.length > 0),
      ),
    ),
  );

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
        comboGroups: item.comboGroups.map((group) => ({
          ...group,
          menuItems: group.menuItems.map(scopeModifierGroups),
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

export const hasUnsatisfiableComboGroup = (
  comboGroups: OrderMenuComboGroup[],
  mode: ApiOrderMode,
  isOutsideAvailableHours: (
    availableHours: string | null | undefined,
  ) => boolean,
): boolean =>
  comboGroups.some(
    ({ menuItems, minSelectionCount }) =>
      menuItems.filter(
        ({ availableModes, modifierGroups, offers }) =>
          availableModes.includes(mode) &&
          getOfferStock(offers[0]) !== 0 &&
          !isOutsideAvailableHours(offers[0]?.availableHours) &&
          !hasUnsatisfiableModifierGroup(modifierGroups, mode),
      ).length < minSelectionCount,
  );

export const hasVariableComboPrice = (
  comboGroups: OrderMenuComboGroup[],
  mode: ApiOrderMode,
): boolean =>
  comboGroups.some(({ menuItems, minSelectionCount }) => {
    const surcharges = menuItems
      .filter(
        ({ availableModes, offers }) =>
          availableModes.includes(mode) && getOfferStock(offers[0]) !== 0,
      )
      .map(({ surcharge }) => Number(surcharge));
    const included = minSelectionCount > 0 ? Math.min(...surcharges) : 0;

    return surcharges.some((surcharge) => surcharge > included);
  });

export const isMenuItemOrderable = (
  { availableModes, comboGroups, modifierGroups, offers }: OrderMenuItem,
  mode: ApiOrderMode,
  isOutsideAvailableHours: (
    availableHours: string | null | undefined,
  ) => boolean,
): boolean =>
  availableModes.includes(mode) &&
  !isOutsideAvailableHours(offers[0]?.availableHours) &&
  getOfferStock(offers[0]) !== 0 &&
  !hasUnsatisfiableModifierGroup(modifierGroups, mode) &&
  !hasUnsatisfiableComboGroup(comboGroups, mode, isOutsideAvailableHours);

export const ADD_ON_OPTION_ID = "addOns";

const getAddOnItems = (item: OrderMenuItem): OrderMenuAddOnItem[] => {
  const seen = new Set<string>();

  return item.addOns
    .flatMap(({ menuItems }) => menuItems)
    .filter(({ id }) => {
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
};

export const getOptionKey = ({
  comboGroupId,
  menuItemId,
}: Pick<CartAddOn, "comboGroupId" | "menuItemId">): string =>
  comboGroupId ? `${comboGroupId}:${menuItemId}` : menuItemId;

type OptionItem = OrderMenuAddOnItem | OrderMenuComboChoice;

export interface MenuItemOption {
  comboGroupId?: string;
  item: OptionItem;
  key: string;
}

export const getMenuItemOptions = (item: OrderMenuItem): MenuItemOption[] => [
  ...item.comboGroups.flatMap(({ id: comboGroupId, menuItems }) =>
    menuItems.map((choice) => ({
      comboGroupId,
      item: choice,
      key: getOptionKey({ comboGroupId, menuItemId: choice.id }),
    })),
  ),
  ...getAddOnItems(item).map((addOnItem) => ({
    item: addOnItem,
    key: getOptionKey({ menuItemId: addOnItem.id }),
  })),
];

export const getSelectedOptions = (
  options: MenuItemOption[],
  selectedAddOnIds: string[] = [],
  comboChoices: Record<string, string[]>,
): MenuItemOption[] =>
  options.filter(({ comboGroupId, item }) =>
    (comboGroupId ? comboChoices[comboGroupId] : selectedAddOnIds)?.includes(
      item.id,
    ),
  );

export interface GalleryMedia {
  key: string;
  name: string;
  position: number;
  src: string;
  total: number;
  type: OrderMenuItem["media"][number]["type"];
  url: string | null;
}

const toGalleryMedia = (
  key: string,
  name: string,
  { imageUrl, media }: Pick<OrderMenuModifier, "imageUrl" | "media">,
): GalleryMedia[] =>
  imageUrl
    ? [
        { imageUrl, type: "image" as const, url: null },
        ...media.filter(({ type }) => type !== "model" || canUseWebgl()),
      ].map(({ imageUrl, type, url }, index, { length }) => ({
        key: `${key}/${index}`,
        name,
        position: index + 1,
        src: imageUrl,
        total: length,
        type,
        url,
      }))
    : [];

export const getGalleryMedia = (
  menuItem: OrderMenuItem,
  choices: Record<string, string[]>,
  selectedOptions: MenuItemOption[],
  addOnChoices: Record<string, Record<string, string[]>>,
): GalleryMedia[] =>
  [
    { item: menuItem, key: "", selections: choices },
    ...selectedOptions.map(({ item, key }) => ({
      item,
      key,
      selections: addOnChoices[key] || {},
    })),
  ].flatMap(({ item, key, selections }) => [
    ...toGalleryMedia(key, item.name, item),
    ...item.modifierGroups.flatMap(({ id: groupId, modifiers }) =>
      modifiers
        .filter(({ id }) => selections[groupId]?.includes(id))
        .flatMap((modifier) =>
          toGalleryMedia(
            `${key}/${groupId}/${modifier.id}`,
            modifier.displayName,
            modifier,
          ),
        ),
    ),
  ]);

const findOptionItem = (
  item: OrderMenuItem,
  addOn: CartAddOn,
): OptionItem | undefined =>
  getMenuItemOptions(item).find(({ key }) => key === getOptionKey(addOn))?.item;

const getItemPrice = (
  offer: OrderMenuOffer | undefined,
  isMember: boolean,
): number => {
  const promo = getActivePromo(offer, isMember);

  return promo !== null ? promo.price : Number(offer?.price || 0);
};

export const getOptionPrice = (
  option: OptionItem,
  isMember: boolean,
): number =>
  "surcharge" in option
    ? Number(option.surcharge)
    : Math.min(
        getItemPrice(option.offers[0], isMember),
        Number(option.addOnPrice ?? Infinity),
      );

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

export const getOptionCost = (
  option: OptionItem,
  selections: Record<string, string[]>,
  isMember: boolean,
): number => {
  const price = getOptionPrice(option, isMember);

  return (
    price +
    getGroupsExtraCost(
      option.modifierGroups,
      selections,
      "surcharge" in option ? Number(option.offers[0]?.price || 0) : price,
    )
  );
};

export interface ComboUpgrade {
  combo: OrderMenuItem;
  extraCost: number;
  hasVariablePrice: boolean;
  mainGroupId: string;
}

export const getComboUpgrades = (
  menu: OrderMenu | null,
  menuItem: OrderMenuItem,
  mode: ApiOrderMode,
  isOutsideAvailableHours: (
    availableHours: string | null | undefined,
  ) => boolean,
  isMember: boolean,
): ComboUpgrade[] =>
  (menu?.sections ?? [])
    .flatMap(({ menuItems }) => menuItems)
    .flatMap((combo) => {
      // 套餐的第一個群組是主餐；飲料等配餐不列升級，否則每杯飲料都會列出所有套餐
      const [mainGroup, ...sideGroups] = combo.comboGroups;
      const main = mainGroup?.menuItems.find(({ id }) => id === menuItem.id);

      if (!main || !isMenuItemOrderable(combo, mode, isOutsideAvailableHours))
        return [];

      const sideCost = sideGroups
        .flatMap(({ menuItems, minSelectionCount }) =>
          menuItems
            .filter(
              ({ availableModes, offers }) =>
                availableModes.includes(mode) && getOfferStock(offers[0]) !== 0,
            )
            .map(({ surcharge }) => Number(surcharge))
            .sort((a, b) => a - b)
            .slice(0, minSelectionCount),
        )
        .reduce((sum, surcharge) => sum + surcharge, 0);

      return [
        {
          combo,
          extraCost:
            getItemPrice(combo.offers[0], isMember) +
            Number(main.surcharge) +
            sideCost -
            getItemPrice(menuItem.offers[0], isMember),
          hasVariablePrice: hasVariableComboPrice(sideGroups, mode),
          mainGroupId: mainGroup.id,
        },
      ];
    });

export interface ComboMatch {
  combo: OrderMenuItem;
  items: CartItem[];
}

export const findComboMatch = (
  menu: OrderMenu | null,
  cartItemsList: CartItem[],
  mode: ApiOrderMode,
  isOutsideAvailableHours: (
    availableHours: string | null | undefined,
  ) => boolean,
  getQuantityLeft: (combo: OrderMenuItem) => number,
  isMember: boolean,
): ComboMatch | null => {
  const singles = cartItemsList.flatMap((item) => {
    const menuItem = findItemById(menu, item.menuItemId);

    return menuItem && item.addOns.length === 0
      ? [{ item, price: getItemPrice(menuItem.offers[0], isMember) }]
      : [];
  });

  const matches = (menu?.sections ?? [])
    .flatMap(({ menuItems }) => menuItems)
    .filter(
      (combo) =>
        combo.comboGroups.length > 0 &&
        isMenuItemOrderable(combo, mode, isOutsideAvailableHours),
    )
    .flatMap((combo) => {
      const picks: { comboGroupId: string; item: CartItem; value: number }[] =
        [];

      for (const {
        id: comboGroupId,
        menuItems,
        minSelectionCount,
      } of combo.comboGroups) {
        const candidates = singles
          .flatMap(({ item, price }) => {
            const choice = menuItems.find(({ id }) => id === item.menuItemId);

            return choice && !picks.some((pick) => pick.item === item)
              ? [
                  {
                    comboGroupId,
                    item,
                    value: price - Number(choice.surcharge),
                  },
                ]
              : [];
          })
          .sort((a, b) => b.value - a.value)
          .filter(
            ({ item }, index, sorted) =>
              sorted.findIndex(
                (other) => other.item.menuItemId === item.menuItemId,
              ) === index,
          )
          .slice(0, minSelectionCount);

        if (candidates.length < minSelectionCount) return [];

        picks.push(...candidates);
      }

      const comboItem: CartItem = {
        addOns: picks.map(({ comboGroupId, item }) => ({
          comboGroupId,
          menuItemId: item.menuItemId,
          modifiers: item.modifiers,
          servingTemperatureLevel: item.servingTemperatureLevel,
          sweetnessLevel: item.sweetnessLevel,
        })),
        menuItemId: combo.id,
        modifiers: {},
        quantity: Math.min(
          getQuantityLeft(combo),
          ...picks.map(({ item }) => item.quantity),
        ),
        servingTemperatureLevel: null,
        sweetnessLevel: null,
      };
      const saving =
        picks.reduce((sum, { value }) => sum + value, 0) -
        getItemPrice(combo.offers[0], isMember);

      return picks.length > 0 &&
        comboItem.quantity > 0 &&
        saving > 0 &&
        !hasInvalidChoices(menu, comboItem, mode)
        ? [{ combo, comboItem, picks, saving }]
        : [];
    })
    .sort((a, b) => b.saving - a.saving);

  if (matches.length === 0) return null;

  const [{ combo, comboItem, picks }] = matches;

  return {
    combo,
    items: [
      comboItem,
      ...cartItemsList.flatMap((item) => {
        const quantity = picks.some((pick) => pick.item === item)
          ? item.quantity - comboItem.quantity
          : item.quantity;

        return quantity > 0 ? [{ ...item, quantity }] : [];
      }),
    ],
  };
};

const getCartMenuItems = (
  menu: OrderMenu | null,
  cartItemsList: CartItem[],
): (OrderMenuItem | OptionItem)[] =>
  cartItemsList.flatMap(({ addOns, menuItemId }) => {
    const item = findItemById(menu, menuItemId);
    if (!item) return [];

    return [
      item,
      ...addOns.flatMap((addOn) => findOptionItem(item, addOn) ?? []),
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
      .map((addOn) => ({ ...addOn, optionKey: getOptionKey(addOn) }))
      .sort((a, b) => a.optionKey.localeCompare(b.optionKey))
      .flatMap(
        ({
          modifiers,
          optionKey,
          servingTemperatureLevel: addOnServingTemperatureLevel,
          sweetnessLevel: addOnSweetnessLevel,
        }) => [
          `${ADD_ON_OPTION_ID}:${optionKey}`,
          ...(addOnServingTemperatureLevel
            ? [
                `${ADD_ON_OPTION_ID}:${optionKey}:servingTemperatureLevel:${addOnServingTemperatureLevel}`,
              ]
            : []),
          ...(addOnSweetnessLevel
            ? [
                `${ADD_ON_OPTION_ID}:${optionKey}:sweetnessLevel:${addOnSweetnessLevel}`,
              ]
            : []),
          ...Object.entries(modifiers).flatMap(([groupId, selected]) =>
            [...selected]
              .sort()
              .map(
                (modifierId) =>
                  `${ADD_ON_OPTION_ID}:${optionKey}:${groupId}:${modifierId}`,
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

export const getLatestItems = (menu: OrderMenu | null): OrderMenuItem[] => {
  const menuItems = (menu?.sections || []).flatMap(
    ({ menuItems }) => menuItems,
  );
  const latestItems = menuItems.filter(
    ({ createdAt }) =>
      dayjs().diff(dayjs(createdAt), "day") <= NEW_PRODUCT_DAYS,
  );
  if (latestItems.length > menuItems.length / 2) return [];

  return latestItems
    .sort((a, b) => dayjs(b.createdAt).diff(dayjs(a.createdAt)))
    .slice(0, FEATURED_LIMIT);
};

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
  { fixedSweetnessLevel, sweetness }: OrderMenuItem | OptionItem,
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
    hasInvalidSelections(
      menuItem,
      item.modifiers,
      item.servingTemperatureLevel,
    ) ||
    menuItem.comboGroups.some(
      ({ id, maxSelectionCount, minSelectionCount }) => {
        const count = item.addOns.filter(
          ({ comboGroupId }) => comboGroupId === id,
        ).length;

        return count < minSelectionCount || count > maxSelectionCount;
      },
    )
  )
    return true;

  return item.addOns.some((addOn) => {
    const { modifiers, servingTemperatureLevel, sweetnessLevel } = addOn;
    const optionItem = findOptionItem(menuItem, addOn);
    if (!optionItem) return true;

    return (
      !optionItem.availableModes.includes(mode) ||
      isInvalidServingTemperatureLevel(
        optionItem.servingTemperatures,
        servingTemperatureLevel,
      ) ||
      isInvalidSweetnessLevel(optionItem.sweetness, sweetnessLevel) ||
      hasInvalidSelections(optionItem, modifiers, servingTemperatureLevel)
    );
  });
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
  selectedAddOnItems: OptionItem[],
  getUsedQuantity: (addOnId: string) => number,
  getPurchasedToday: (addOnId: string) => number,
): AddOnLimitResult =>
  toLimitResult(
    selectedAddOnItems.map(({ id, name, offers }) => ({
      available: Math.floor(
        (getOfferCap(offers[0], getPurchasedToday(id)) - getUsedQuantity(id)) /
          selectedAddOnItems.filter((selected) => selected.id === id).length,
      ),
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
  [item, ...getMenuItemOptions(item).map((option) => option.item)].flatMap(
    ({ modifierGroups }) =>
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

  return getAddOnsCap(
    addOns.flatMap((addOn) => findOptionItem(item, addOn) ?? []),
    getUsedQuantity,
    getPurchasedToday,
  );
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

  const getOptionPart = (label: string, selected: CartAddOn[]): string[] => {
    const names = selected
      .map((addOn) => {
        const optionItem = findOptionItem(item, addOn);
        if (!optionItem) return "";

        const modifierParts = getSelectionParts(
          optionItem.modifierGroups,
          addOn.modifiers,
          addOn.servingTemperatureLevel,
          getDisplaySweetnessLevel(optionItem, addOn.sweetnessLevel),
        ).join(delimiter);

        return modifierParts
          ? `${optionItem.name}${parenthesisOpen}${modifierParts}${parenthesisClose}`
          : optionItem.name;
      })
      .filter(Boolean)
      .join(delimiter);

    return names ? [`${label}${colon}${names}`] : [];
  };

  return [
    ...getSelectionParts(
      item.modifierGroups,
      modifiers,
      servingTemperatureLevel,
      getDisplaySweetnessLevel(item, sweetnessLevel),
    ),
    ...item.comboGroups.flatMap(({ displayName, id }) =>
      getOptionPart(
        displayName,
        addOns.filter(({ comboGroupId }) => comboGroupId === id),
      ),
    ),
    ...getOptionPart(
      addOnLabel ?? "",
      addOns.filter(({ comboGroupId }) => !comboGroupId),
    ),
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
    complete: parts.every(({ complete }) => complete),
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

const isExcludedByAllergens = (
  { allergens, complete }: MenuLabels,
  excludedAllergens: readonly string[],
) =>
  excludedAllergens.length > 0 &&
  (!complete ||
    allergens.some((allergen) => excludedAllergens.includes(allergen)));

export const isMenuItemExcludedByAllergens = (
  { comboGroups, labels }: OrderMenuItem,
  excludedAllergens: readonly string[],
  mode: ApiOrderMode,
  isOutsideAvailableHours: (
    availableHours: string | null | undefined,
  ) => boolean,
): boolean => {
  if (excludedAllergens.length === 0) return false;

  return (
    isExcludedByAllergens(labels, excludedAllergens) ||
    hasUnsatisfiableComboGroup(
      comboGroups.map((group) => ({
        ...group,
        menuItems: group.menuItems.filter(
          ({ labels }) => !isExcludedByAllergens(labels, excludedAllergens),
        ),
      })),
      mode,
      isOutsideAvailableHours,
    )
  );
};
