"use client";

import { useSnackbar } from "notistack";
import { useTransition } from "react";

import useCartHasInvalidItems from "@/hooks/useCartHasInvalidItems";
import { useSharedCartAction } from "@/hooks/useSharedCartAction";

import { useRouter } from "@/i18n/navigation";

import { useCartStore } from "@/providers/cart-store-provider";
import { useJoinedSharedCart } from "@/providers/shared-cart-provider";

import { getErrorMessage } from "@/utils/errors";
import { canCheckOutSharedCart } from "@/utils/sharedCarts";

export const useGoToCheckout = (href: string) => {
  const { isCartEmpty } = useCartStore((state) => state);
  const hasInvalidItems = useCartHasInvalidItems();

  const joinedSharedCart = useJoinedSharedCart();

  const { sendAction } = useSharedCartAction();

  const { enqueueSnackbar } = useSnackbar();

  const router = useRouter();

  const [isPending, startTransition] = useTransition();

  const canCheckout = joinedSharedCart
    ? canCheckOutSharedCart(joinedSharedCart)
    : !isCartEmpty && !hasInvalidItems;

  const goToCheckout = (onNavigate?: () => void) =>
    startTransition(async () => {
      if (joinedSharedCart) {
        try {
          await sendAction("POST", "checkout");
        } catch (error) {
          enqueueSnackbar(getErrorMessage(error), { variant: "error" });

          return;
        }
      }

      startTransition(() => {
        onNavigate?.();
        router.push(href);
      });
    });

  return { canCheckout, goToCheckout, isPending };
};
