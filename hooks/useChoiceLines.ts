import { useTranslations } from "next-intl";

import { useMenuStore } from "@/providers/menu-store-provider";

import type { CartItem } from "@/stores/cart-store";

import type { OrderItemResponse } from "@/types/orders";

import { type ChoiceLine, getChoiceLines } from "@/utils/menus";

const useChoiceLabels = () => {
  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  return {
    addOnLabel: tOrder("menuItem.addOn"),
    colon: tCommon("colon"),
    delimiter: tCommon("delimiter"),
    getServingTemperatureLevelName: (
      level: NonNullable<OrderItemResponse["servingTemperatureLevel"]>,
    ) => tOrder(`menuItem.servingTemperatureLevels.${level}`),
    getSweetnessLevelName: (
      level: NonNullable<OrderItemResponse["sweetnessLevel"]>,
    ) => tOrder(`menuItem.sweetnessLevels.${level}`),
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
    getServingTemperatureLevelName,
    getSweetnessLevelName,
  } = useChoiceLabels();

  const getSelectionText = ({
    modifiers,
    servingTemperatureLevel,
    sweetnessLevel,
  }: Pick<
    OrderItemResponse,
    "modifiers" | "servingTemperatureLevel" | "sweetnessLevel"
  >) =>
    [
      ...(servingTemperatureLevel
        ? [getServingTemperatureLevelName(servingTemperatureLevel)]
        : []),
      ...(sweetnessLevel ? [getSweetnessLevelName(sweetnessLevel)] : []),
      ...(modifiers ?? []).map(({ modifierName }) => modifierName),
    ].join(delimiter);

  return (item: OrderItemResponse): ChoiceLine[] => {
    const selection = getSelectionText(item);

    return [
      ...(selection ? [{ text: selection }] : []),
      ...(item.addOns ?? []).map((addOn) => ({
        detail: getSelectionText(addOn),
        text: `${addOn.comboGroupName ?? addOnLabel}${colon}${addOn.menuItemName}`,
      })),
    ];
  };
};
