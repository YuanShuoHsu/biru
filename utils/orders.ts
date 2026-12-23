import type { CartItem } from "@/stores/cart-store";

import type { OrderItemResponse } from "@/types/orders";

type ModifierSnapshot = NonNullable<OrderItemResponse["modifiers"]>[number];

const groupModifiers = (
  modifiers: ModifierSnapshot[] | null | undefined,
): Record<string, string[]> => {
  const groups: Record<string, string[]> = {};

  for (const { modifierGroupId, modifierId } of modifiers || []) {
    (groups[modifierGroupId] ||= []).push(modifierId);
  }

  return groups;
};

export const getCartItems = (items: OrderItemResponse[]): CartItem[] =>
  items.map(
    ({
      addOns,
      menuItemId,
      modifiers,
      orderQuantity,
      servingTemperatureLevel,
      sweetnessLevel,
    }) => ({
      addOns: (addOns || []).map((addOn) => ({
        ...(addOn.comboGroupId && { comboGroupId: addOn.comboGroupId }),
        menuItemId: addOn.menuItemId,
        modifiers: groupModifiers(addOn.modifiers),
        servingTemperatureLevel: addOn.servingTemperatureLevel || null,
        sweetnessLevel: addOn.sweetnessLevel || null,
      })),
      menuItemId,
      modifiers: groupModifiers(modifiers),
      quantity: orderQuantity,
      servingTemperatureLevel: servingTemperatureLevel || null,
      sweetnessLevel: sweetnessLevel || null,
    }),
  );
