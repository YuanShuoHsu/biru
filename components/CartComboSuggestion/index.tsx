"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import useSWR from "swr";

import { Alert, Button } from "@mui/material";

import { MAX_QUANTITY } from "@/constants/cart";
import { API_ORDER_MODE } from "@/constants/orderMode";

import { useCartOrderItems } from "@/hooks/useCartOrderItems";
import useCartQuote, { fetchQuote, quoteKeyOf } from "@/hooks/useCartQuote";
import { useEditCartItem } from "@/hooks/useEditCartItem";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useOutsideAvailableHours } from "@/hooks/useOutsideAvailableHours";
import { usePurchasedToday } from "@/hooks/usePurchasedToday";

import { useCartStore } from "@/providers/cart-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";

import type { RouteParams } from "@/types/routeParams";

import {
  findComboMatch,
  findItemById,
  getComboUpgrades,
  getOfferPurchaseLimit,
  getOfferStock,
} from "@/utils/menus";

const CartComboSuggestion = () => {
  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();
  const apiMode = API_ORDER_MODE[mode];

  const { cartItemsList, getCartItemTotalQuantity, replaceCart } = useCartStore(
    (state) => state,
  );
  const { menu } = useMenuStore((state) => state);
  const { orderItems } = useCartOrderItems();
  const { isQuoted, total } = useCartQuote();

  const { getPurchasedToday, isMember } = usePurchasedToday();
  const isOutsideAvailableHours = useOutsideAvailableHours();
  const editCartItem = useEditCartItem();
  const formatMoney = useFormatMoney();

  const tOrder = useTranslations("order");

  const isSuggestible =
    isQuoted && !orderItems.some(({ prepaidQuantity }) => prepaidQuantity);

  const match = isSuggestible
    ? findComboMatch(
        menu,
        cartItemsList,
        apiMode,
        isOutsideAvailableHours,
        ({ id, offers }) =>
          Math.min(
            MAX_QUANTITY,
            getOfferStock(offers[0]) ?? Infinity,
            getOfferPurchaseLimit(offers[0], getPurchasedToday(id)) ?? Infinity,
          ) - getCartItemTotalQuantity(id, null),
        isMember,
      )
    : null;

  const { data: quote } = useSWR(
    match && quoteKeyOf(organizationSlug, match.items, apiMode),
    fetchQuote,
    { onError: () => {} },
  );

  if (!isSuggestible) return null;

  if (match) {
    const isPriced =
      !!quote &&
      [...quote.prices.values()].every(({ unavailable }) => !unavailable);
    const saving = isPriced ? Number(total) - Number(quote.total) : 0;
    if (saving <= 0) return null;

    return (
      <Alert
        action={
          <Button
            color="inherit"
            onClick={() => replaceCart(mode, organizationSlug, match.items)}
            size="small"
          >
            {tOrder("cart.comboSuggestion.apply")}
          </Button>
        }
        severity="info"
      >
        {tOrder("cart.comboSuggestion.saving", {
          amount: formatMoney(saving, menu?.currency),
          name: match.combo.name,
        })}
      </Alert>
    );
  }

  const [upgradable] = cartItemsList.flatMap((item) => {
    const menuItem = findItemById(menu, item.menuItemId);
    const upgrades = menuItem
      ? getComboUpgrades(
          menu,
          menuItem,
          apiMode,
          isOutsideAvailableHours,
          isMember,
        )
      : [];

    return menuItem && upgrades.length > 0
      ? [{ item, menuItem, upgrades }]
      : [];
  });
  if (!upgradable) return null;

  const { item, menuItem, upgrades } = upgradable;
  const price = formatMoney(
    Math.max(0, Math.min(...upgrades.map(({ extraCost }) => extraCost))),
    menu?.currency,
  );

  return (
    <Alert
      action={
        <Button color="inherit" onClick={() => editCartItem(item)} size="small">
          {tOrder("menuItem.comboUpgrade.label")}
        </Button>
      }
      severity="info"
    >
      {tOrder("cart.comboSuggestion.upgrade", {
        name: menuItem.name,
        price:
          upgrades.length > 1 || upgrades[0].hasVariablePrice
            ? tOrder("menuItem.priceFrom", { price })
            : price,
      })}
    </Alert>
  );
};

export default CartComboSuggestion;
