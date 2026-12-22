"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import useSWR from "swr";

import { API_ORDER_MODE } from "@/constants/orderMode";

import { useFormatMoney } from "@/hooks/useFormatMoney";

import { useCartStore } from "@/providers/cart-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";

import type { CartItem } from "@/stores/cart-store";

import type { OrderQuoteDto, OrderQuoteResponse } from "@/types/orders";
import type { RouteParams } from "@/types/routeParams";

import { sendRequest } from "@/utils/fetcher";
import { getItemKey } from "@/utils/menus";

const QUOTE_DEBOUNCE_MS = 300;

type QuoteKey = [string, CartItem[], OrderQuoteDto["mode"]];

const fetchQuote = async (key: QuoteKey) => {
  const [url, items, mode] = key;
  const quote = await sendRequest<OrderQuoteResponse, OrderQuoteDto>()(url, {
    arg: { items, mode },
  });

  return {
    prices: new Map(
      items.map((item, index) => [getItemKey(item), quote.items[index]]),
    ),
    requested: JSON.stringify(key),
    subtotal: quote.subtotal,
  };
};

const useCartQuote = () => {
  const { cartItemsList, isCartEmpty } = useCartStore((state) => state);
  const { menu } = useMenuStore((state) => state);

  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();

  const formatMoney = useFormatMoney();

  const [debouncedItems, setDebouncedItems] = useState(cartItemsList);

  useEffect(() => {
    const timer = setTimeout(
      () => setDebouncedItems(cartItemsList),
      QUOTE_DEBOUNCE_MS,
    );

    return () => clearTimeout(timer);
  }, [cartItemsList]);

  const keyOf = (items: CartItem[]): QuoteKey => [
    `/api/organizations/${organizationSlug}/orders/quote`,
    items,
    API_ORDER_MODE[mode],
  ];

  const { data, error } = useSWR(
    debouncedItems.length ? keyOf(debouncedItems) : null,
    fetchQuote,
    { keepPreviousData: true },
  );

  const isQuoted =
    isCartEmpty || data?.requested === JSON.stringify(keyOf(cartItemsList));
  // 等新金額時先留著上一次的，算失敗就拿掉，不讓客人看到對不上的金額
  const quote = isQuoted || !error ? data : undefined;

  return {
    formatAmount: (amount: string | null | undefined) =>
      amount ? formatMoney(Number(amount), menu?.currency) : "–",
    getItemPrice: (item: CartItem) => quote?.prices.get(getItemKey(item)),
    isQuoted,
    subtotal: isCartEmpty ? "0" : quote?.subtotal,
  };
};

export default useCartQuote;
