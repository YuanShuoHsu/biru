"use client";

import { useParams } from "next/navigation";

import { MAX_QUANTITY } from "@/constants/cart";
import { API_ORDER_MODE } from "@/constants/orderMode";

import useCartQuote from "@/hooks/useCartQuote";
import { useOutsideAvailableHours } from "@/hooks/useOutsideAvailableHours";
import { usePurchasedToday } from "@/hooks/usePurchasedToday";

import { useCartStore } from "@/providers/cart-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";

import type { CartItem } from "@/stores/cart-store";

import type { RouteParams } from "@/types/routeParams";

import {
  getCartAvailableHours,
  getItemPurchaseLimit,
  getItemStock,
  getLimitingAddOnsCap,
  getLimitingModifiersCap,
  getModifierTotalQuantity,
  hasInvalidChoices,
  mergeLimits,
} from "@/utils/menus";

const useInvalidCartItems = (): CartItem[] => {
  const { cartItemsList, getCartItemTotalQuantity } = useCartStore(
    (state) => state,
  );
  const { menu } = useMenuStore((state) => state);

  const { mode } = useParams<RouteParams<"mode">>();
  const apiMode = API_ORDER_MODE[mode];

  const { getItemPrice } = useCartQuote();
  const isOutsideAvailableHours = useOutsideAvailableHours();
  const { getModifierPurchasedToday, getPurchasedToday } = usePurchasedToday();

  return cartItemsList.filter((item) => {
    const { addOns, menuItemId } = item;
    const itemStock = getItemStock(menu, menuItemId, apiMode);
    const itemStockLeft = itemStock === null ? Infinity : itemStock;
    const purchaseLimit = getItemPurchaseLimit(
      menu,
      menuItemId,
      getPurchasedToday(menuItemId),
    );
    const cartItemTotalQuantity = getCartItemTotalQuantity(menuItemId, null);

    const perItemCapLeft = MAX_QUANTITY - cartItemTotalQuantity;
    const itemStockCapLeft = itemStockLeft - cartItemTotalQuantity;
    const itemLimitCapLeft =
      (purchaseLimit ?? Infinity) - cartItemTotalQuantity;
    const { cap: addOnCapLeft } = mergeLimits(
      getLimitingAddOnsCap(
        menu,
        menuItemId,
        addOns,
        (addOnId) => getCartItemTotalQuantity(addOnId, null),
        getPurchasedToday,
      ),
      getLimitingModifiersCap(
        menu,
        item,
        (modifierId) => getModifierTotalQuantity(cartItemsList, modifierId),
        getModifierPurchasedToday,
      ),
    );

    return (
      getCartAvailableHours(menu, [item]).some(({ availableHours }) =>
        isOutsideAvailableHours(availableHours),
      ) ||
      !!getItemPrice(item)?.unavailable ||
      hasInvalidChoices(menu, item, apiMode) ||
      Math.min(
        perItemCapLeft,
        itemStockCapLeft,
        itemLimitCapLeft,
        addOnCapLeft,
      ) < 0
    );
  });
};

export default useInvalidCartItems;
