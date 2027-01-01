import { useTranslations } from "next-intl";

import { SERVING_TEMPERATURE_OF_LEVEL } from "@/constants/menus";

import { useServingTemperatureLabel } from "@/hooks/useServingTemperatureLabel";

import { useMenuStore } from "@/providers/menu-store-provider";

import type { CartItem } from "@/stores/cart-store";

import type { OrderItemResponse } from "@/types/orders";

import { type ChoiceLine, getChoiceLines } from "@/utils/menus";

const useChoiceLabels = () => {
  const getServingTemperatureLabel = useServingTemperatureLabel();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  return {
    addOnLabel: tOrder("menuItem.addOn"),
    colon: tCommon("colon"),
    delimiter: tCommon("delimiter"),
    getServingTemperatureLevelLabel: (
      level: keyof typeof SERVING_TEMPERATURE_OF_LEVEL,
    ) => getServingTemperatureLabel([SERVING_TEMPERATURE_OF_LEVEL[level]]),
    getServingTemperatureLevelName: (
      level: NonNullable<OrderItemResponse["servingTemperatureLevel"]>,
    ) => tOrder(`menuItem.servingTemperatureLevels.${level}`),
    getSweetnessLevelName: (
      level: NonNullable<OrderItemResponse["sweetnessLevel"]>,
    ) => tOrder(`menuItem.sweetnessLevels.${level}`),
    sweetnessLabel: tOrder("menuItem.sweetness.label"),
  };
};

export const useChoiceLines = () => {
  const { menu } = useMenuStore((state) => state);

  const labels = useChoiceLabels();

  return (item: CartItem) => getChoiceLines(menu, item, labels);
};

export const useOrderItemChoiceLines = () => {
  const {
    addOnLabel,
    colon,
    delimiter,
    getServingTemperatureLevelLabel,
    getServingTemperatureLevelName,
    getSweetnessLevelName,
    sweetnessLabel,
  } = useChoiceLabels();

  const getSelectionParts = ({
    modifiers,
    servingTemperatureLevel,
    sweetnessLevel,
  }: Pick<
    OrderItemResponse,
    "modifiers" | "servingTemperatureLevel" | "sweetnessLevel"
  >) => {
    const namesByGroup = new Map<string, string[]>();
    for (const { modifierGroupName, modifierName } of modifiers ?? [])
      namesByGroup.set(modifierGroupName, [
        ...(namesByGroup.get(modifierGroupName) ?? []),
        modifierName,
      ]);

    return [
      ...(servingTemperatureLevel
        ? [
            `${getServingTemperatureLevelLabel(servingTemperatureLevel)}${colon}${getServingTemperatureLevelName(servingTemperatureLevel)}`,
          ]
        : []),
      ...(sweetnessLevel
        ? [`${sweetnessLabel}${colon}${getSweetnessLevelName(sweetnessLevel)}`]
        : []),
      ...[...namesByGroup].map(
        ([groupName, names]) => `${groupName}${colon}${names.join(delimiter)}`,
      ),
    ];
  };

  return (item: OrderItemResponse): ChoiceLine[] => [
    ...getSelectionParts(item).map((text) => ({ details: [], text })),
    ...(item.addOns ?? []).map((addOn) => ({
      details: getSelectionParts(addOn),
      text: `${addOn.comboGroupName ?? addOnLabel}${colon}${addOn.menuItemName}`,
    })),
  ];
};
