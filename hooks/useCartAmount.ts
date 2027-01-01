"use client";

import useCartQuote from "@/hooks/useCartQuote";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { useJoinedSharedCart } from "@/providers/shared-cart-provider";

export const useCartAmount = () => {
  const { formatAmount, isQuoted, total } = useCartQuote();
  const joinedSharedCart = useJoinedSharedCart();

  const formatMoney = useFormatMoney();

  return joinedSharedCart
    ? {
        amount: formatMoney(
          Number(joinedSharedCart.subtotal),
          joinedSharedCart.priceCurrency,
        ),
        isAmountCurrent: true,
      }
    : { amount: formatAmount(total), isAmountCurrent: isQuoted };
};
