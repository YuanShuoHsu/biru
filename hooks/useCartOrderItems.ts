"use client";

import { useMemo } from "react";
import useSWR from "swr";

import { useSession } from "@/hooks/useSession";

import { useCartStore } from "@/providers/cart-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";
import { useTablet } from "@/providers/tablet-provider";

import type { CartItem } from "@/stores/cart-store";

import type { MyPrepaidPurchase } from "@/types/prepaidPlans";

import { fetcher } from "@/utils/fetcher";
import { findItemById, getItemKey } from "@/utils/menus";
import {
  PREPAID_PURCHASES_KEY,
  countUsableTickets,
} from "@/utils/prepaidTickets";

export interface OrderCartItem extends CartItem {
  prepaidQuantity?: number;
}

export interface PrepaidOption {
  item: CartItem;
  max: number;
  quantity: number;
}

export const useCartOrderItems = () => {
  const tablet = useTablet();
  const session = useSession();

  const { cartItemsList, isCartEmpty, prepaidQuantities } = useCartStore(
    (state) => state,
  );
  const { menu } = useMenuStore((state) => state);

  const {
    data: purchases,
    error: purchasesError,
    mutate,
  } = useSWR<MyPrepaidPurchase[]>(
    session && !tablet && !isCartEmpty
      ? [PREPAID_PURCHASES_KEY, session.user.id]
      : null,
    ([url]: [string, string]) => fetcher<MyPrepaidPurchase[]>(url),
    { onError: () => {} },
  );

  const { orderItems, prepaidOptions } = useMemo(() => {
    const left = countUsableTickets(purchases ?? []);

    const lines = cartItemsList.map((item) => {
      const catalogItemId =
        findItemById(menu, item.menuItemId)?.catalogItemId ?? "";
      const quantity = Math.min(
        prepaidQuantities[getItemKey(item)] ?? 0,
        item.quantity,
        left.get(catalogItemId) ?? 0,
      );
      left.set(catalogItemId, (left.get(catalogItemId) ?? 0) - quantity);

      return { catalogItemId, item, quantity };
    });

    return {
      orderItems: lines.map(
        ({ item, quantity }): OrderCartItem =>
          quantity ? { ...item, prepaidQuantity: quantity } : item,
      ),
      prepaidOptions: lines
        .map(
          ({ catalogItemId, item, quantity }): PrepaidOption => ({
            item,
            max: Math.min(
              item.quantity,
              quantity + (left.get(catalogItemId) ?? 0),
            ),
            quantity,
          }),
        )
        .filter(({ max }) => max > 0),
    };
  }, [cartItemsList, menu, prepaidQuantities, purchases]);

  return {
    isPrepaidFailed: !!purchasesError && !purchases,
    orderItems,
    prepaidOptions,
    refreshPrepaidTickets: () => mutate(),
  };
};
