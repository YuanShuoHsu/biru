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
