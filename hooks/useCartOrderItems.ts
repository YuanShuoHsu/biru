"use client";

import { useParams } from "next/navigation";
import { useMemo } from "react";

import { usePrepaidPurchases } from "@/hooks/usePrepaidPurchases";

import { useCartStore } from "@/providers/cart-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";

import type { CartItem } from "@/stores/cart-store";

import type { RouteParams } from "@/types/routeParams";

import { findItemById, getItemKey } from "@/utils/menus";
import { countUsableTickets } from "@/utils/prepaidTickets";

export interface OrderCartItem extends CartItem {
  prepaidQuantity?: number;
}

export interface PrepaidOption {
  item: CartItem;
  max: number;
  quantity: number;
}

export const useCartOrderItems = () => {
  const { cartItemsList, isCartEmpty, prepaidQuantities } = useCartStore(
    (state) => state,
  );
  const { menu } = useMenuStore((state) => state);

  const { organizationSlug } = useParams<RouteParams<"organizationSlug">>();

  const {
    data: purchases,
    error: purchasesError,
    mutate,
  } = usePrepaidPurchases(!isCartEmpty);

  const { orderItems, prepaidOptions } = useMemo(() => {
    const left = countUsableTickets(purchases ?? [], organizationSlug);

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
  }, [cartItemsList, menu, organizationSlug, prepaidQuantities, purchases]);

  return {
    isPrepaidFailed: !!purchasesError && !purchases,
    orderItems,
    prepaidOptions,
    refreshPrepaidTickets: () => mutate(),
  };
};
