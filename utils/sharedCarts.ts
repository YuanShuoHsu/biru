import type { CartItem } from "@/stores/cart-store";

import type { SharedCartItem } from "@/types/sharedCarts";

export const toCartItem = ({
  addOns,
  menuItemId,
  modifiers,
  quantity,
  servingTemperatureLevel,
  sweetnessLevel,
}: SharedCartItem): CartItem => ({
  addOns: addOns.map((addOn) => ({
    ...addOn,
    servingTemperatureLevel: addOn.servingTemperatureLevel ?? null,
    sweetnessLevel: addOn.sweetnessLevel ?? null,
  })),
  menuItemId,
  modifiers,
  quantity,
  servingTemperatureLevel: servingTemperatureLevel ?? null,
  sweetnessLevel: sweetnessLevel ?? null,
});

export const getSharedCartItemTotalQuantity = (
  items: SharedCartItem[],
  menuItemId: string,
) =>
  items.reduce(
    (sum, { addOns, menuItemId: id, quantity }) =>
      sum +
      ((id === menuItemId ? 1 : 0) +
        (addOns.some((addOn) => addOn.menuItemId === menuItemId) ? 1 : 0)) *
        quantity,
    0,
  );
