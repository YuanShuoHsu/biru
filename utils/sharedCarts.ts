import { API_ORDER_MODE } from "@/constants/orderMode";

import type { CartItem } from "@/stores/cart-store";

import type { OrderMode } from "@/types/orderMode";

import type { SharedCartItem, SharedCartResponse } from "@/types/sharedCarts";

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

export const getSharedCartQuantity = ({ items }: SharedCartResponse) =>
  items.reduce((sum, { quantity }) => sum + quantity, 0);

export const getSharedCartItemTotalQuantity = (
  items: SharedCartItem[],
  menuItemId: string,
) =>
  items.reduce(
    (sum, { addOns, menuItemId: id, quantity }) =>
      sum +
      ((id === menuItemId ? 1 : 0) +
        addOns.filter((addOn) => addOn.menuItemId === menuItemId).length) *
        quantity,
    0,
  );

export const getCheckoutHolder = ({
  checkout,
  participants,
}: SharedCartResponse) =>
  (checkout && participants.find(({ id }) => id === checkout.participantId)) ||
  null;

export const canCheckOutSharedCart = (sharedCart: SharedCartResponse) => {
  const holder = getCheckoutHolder(sharedCart);

  return (
    sharedCart.items.length > 0 &&
    sharedCart.items.every(({ amount }) => amount !== null) &&
    (!holder || holder.isMe)
  );
};

export const getSharedCartInMode = (
  sharedCart: SharedCartResponse | null | undefined,
  mode: OrderMode,
) =>
  sharedCart?.me.status === "active" && sharedCart.mode === API_ORDER_MODE[mode]
    ? sharedCart
    : null;
