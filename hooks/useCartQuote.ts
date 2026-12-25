"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import useSWR from "swr";

import { API_ORDER_MODE } from "@/constants/orderMode";

import {
  type OrderCartItem,
  useCartOrderItems,
} from "@/hooks/useCartOrderItems";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { useCartStore } from "@/providers/cart-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";

import type { CartItem } from "@/stores/cart-store";

import type { OrderQuoteDto, OrderQuoteResponse } from "@/types/orders";
import type { RouteParams } from "@/types/routeParams";

import { type FetchError, sendRequest } from "@/utils/fetcher";
import { getItemKey, hasPromotions } from "@/utils/menus";
import { isMemberGrantError } from "@/utils/tabletMember";

const QUOTE_DEBOUNCE_MS = 300;
export const PROMOTION_REFRESH_MS = 60_000;

type QuoteKey = [
  string,
  OrderCartItem[],
  OrderQuoteDto["mode"],
  string | undefined,
  string | undefined,
];

export const quoteKeyOf = (
  organizationSlug: string,
  items: OrderCartItem[],
  mode: OrderQuoteDto["mode"],
  memberGrantId?: string,
  pickupTime?: string,
): QuoteKey => [
  `/api/organizations/${organizationSlug}/orders/quote`,
  items,
  mode,
  memberGrantId,
  pickupTime,
];

export const fetchQuote = async (key: QuoteKey) => {
  const [url, items, mode, memberGrantId, pickupTime] = key;
  const quote = await sendRequest<OrderQuoteResponse, OrderQuoteDto>()(url, {
    arg: { items, memberGrantId, mode, pickupTime },
  });

  return {
    prices: new Map(
      items.map((item, index) => [getItemKey(item), quote.items[index]]),
    ),
    requested: JSON.stringify(key),
    ownCupCouponQuantity: quote.ownCupCouponQuantity,
    staffDiscount: quote.staffDiscount,
    staffMealBlockedBy: quote.staffMealBlockedBy,
    staffMealDiscount: quote.items.reduce(
      (sum, { staffMealDiscount }) => sum + Number(staffMealDiscount ?? 0),
      0,
    ),
    subtotal: quote.subtotal,
    total: quote.total,
  };
};

// memberGrantId：點餐平板刷到的會員，以該會員的身分計價；pickupTime：員工免費額度只限當天取餐
const useCartQuote = (memberGrantId?: string, pickupTime?: string) => {
  const { isCartEmpty } = useCartStore((state) => state);
  const { orderItems } = useCartOrderItems();
  const { menu } = useMenuStore((state) => state);

  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();

  const formatMoney = useFormatMoney();

  const [debouncedItems, setDebouncedItems] = useState(orderItems);

  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedItems(orderItems),
      QUOTE_DEBOUNCE_MS,
    );

    return () => clearTimeout(timer);
  }, [orderItems]);

  const keyOf = (items: OrderCartItem[]) =>
    quoteKeyOf(
      organizationSlug,
      items,
      API_ORDER_MODE[mode],
      memberGrantId,
      pickupTime,
    );

  const { data, error, mutate } = useSWR(
    debouncedItems.length ? keyOf(debouncedItems) : null,
    fetchQuote,
    {
      keepPreviousData: true,
      // 促銷的時段開始或結束時，購物車開著也要換成新的金額
      refreshInterval: hasPromotions(menu) ? PROMOTION_REFRESH_MS : 0,
      // 會員授權過期後重試也不會過，要重新刷條碼
      shouldRetryOnError: (error: FetchError) =>
        error.status !== 401 && !isMemberGrantError(error),
    },
  );

  const isQuoted =
    isCartEmpty || data?.requested === JSON.stringify(keyOf(orderItems));
  // 等新金額時先留著上一次的，算失敗就拿掉，不讓客人看到對不上的金額
  const quote = isQuoted || !error ? data : undefined;

  return {
    formatAmount: (amount: string | null | undefined) =>
      amount ? formatMoney(Number(amount), menu?.currency) : "–",
    getItemPrice: (item: CartItem) => quote?.prices.get(getItemKey(item)),
    isQuoted,
    // 有促銷或員工免費額度時送單前重新試算；金額和畫面上的不同時回傳 true
    refreshQuote: async () => {
      if (!hasPromotions(menu) && !data?.staffMealDiscount) return false;

      const refreshed = await mutate();

      return !!refreshed && !!data && refreshed.total !== data.total;
    },
    ownCupCouponQuantity: isCartEmpty ? 0 : (quote?.ownCupCouponQuantity ?? 0),
    revalidateQuote: mutate,
    staffDiscount: isCartEmpty ? null : quote?.staffDiscount,
    staffMealBlockedBy: isCartEmpty
      ? null
      : (quote?.staffMealBlockedBy ?? null),
    staffMealDiscount: isCartEmpty ? 0 : (quote?.staffMealDiscount ?? 0),
    subtotal: isCartEmpty ? "0" : quote?.subtotal,
    total: isCartEmpty ? "0" : quote?.total,
  };
};

export default useCartQuote;
