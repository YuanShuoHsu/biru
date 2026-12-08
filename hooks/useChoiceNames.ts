import { useTranslations } from "next-intl";

import { SERVING_TEMPERATURE_OF_LEVEL } from "@/constants/menus";

import { useServingTemperatureLabel } from "@/hooks/useServingTemperatureLabel";

import { useMenuStore } from "@/providers/menu-store-provider";

import type { CartItem } from "@/stores/cart-store";

import { getChoiceNames } from "@/utils/menus";

export const useChoiceNames = () => {
  const { menu } = useMenuStore((state) => state);

  const getServingTemperatureLabel = useServingTemperatureLabel();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  return (item: CartItem) =>
    getChoiceNames(menu, item, {
      addOnLabel: tOrder("menuItem.addOn"),
      colon: tCommon("colon"),
      delimiter: tCommon("delimiter"),
      getServingTemperatureLevelLabel: (level) =>
        getServingTemperatureLabel([SERVING_TEMPERATURE_OF_LEVEL[level]]),
      getServingTemperatureLevelName: (level) =>
        tOrder(`menuItem.servingTemperatureLevels.${level}`),
      getSweetnessLevelName: (level) =>
        tOrder(`menuItem.sweetnessLevels.${level}`),
      parenthesisOpen: tCommon("parenthesisOpen"),
      parenthesisClose: tCommon("parenthesisClose"),
      sweetnessLabel: tOrder("menuItem.sweetness.label"),
    });
};
