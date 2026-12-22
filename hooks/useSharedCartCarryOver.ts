"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { useSharedCartAction } from "@/hooks/useSharedCartAction";

import {
  useCartStore,
  useCartStoreRehydrate,
} from "@/providers/cart-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";

import type { RouteParams } from "@/types/routeParams";
import type {
  AddSharedCartItemsResponse,
  SharedCartResponse,
} from "@/types/sharedCarts";

import { getErrorMessage } from "@/utils/errors";
import type { FetchError } from "@/utils/fetcher";
import { findItemById } from "@/utils/menus";
import { getCheckoutHolder, getSharedCartInMode } from "@/utils/sharedCarts";

export const useSharedCartCarryOver = (
  sharedCart: SharedCartResponse | null,
) => {
  const { cartItemsList, deleteCartItem } = useCartStore((state) => state);
  const { menu } = useMenuStore((state) => state);
  const rehydrateCart = useCartStoreRehydrate();

  const { mode } = useParams<RouteParams<"mode">>();

  const { requestAction } = useSharedCartAction();

  const { enqueueSnackbar } = useSnackbar();

  const attemptedFor = useRef<string | null>(null);
  const [failedFor, setFailedFor] = useState<string | null>(null);

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const targetCart = getSharedCartInMode(sharedCart, mode);
  const checkoutHolder = targetCart && getCheckoutHolder(targetCart);
  const participantId =
    targetCart?.me.carriedOverAt === null &&
    (!checkoutHolder || checkoutHolder.isMe) &&
    cartItemsList.length > 0
      ? targetCart.me.id
      : null;

  const carryOver = useEffectEvent(async (meId: string) => {
    if (attemptedFor.current === meId) return false;
    attemptedFor.current = meId;

    const items = cartItemsList;

    try {
      const { rejected } = await requestAction<AddSharedCartItemsResponse>(
        "POST",
        "items",
        { carryOver: true, items },
      );
      const rejectedIndexes = new Set(rejected.map(({ index }) => index));

      items.forEach((item, index) => {
        if (!rejectedIndexes.has(index)) deleteCartItem(item);
      });

      if (rejected.length > 0)
        enqueueSnackbar(
          tOrder("sharedCart.carryOver.failed", {
            count: rejected.length,
            names: rejected
              .map(
                ({ index }) =>
                  findItemById(menu, items[index].menuItemId)?.name ??
                  tCommon("discontinued"),
              )
              .join(tCommon("delimiter")),
          }),
          { variant: "warning" },
        );

      return false;
    } catch (error) {
      if ((error as FetchError).info?.code === "sharedCartAlreadyCarriedOver") {
        await rehydrateCart();
        return false;
      }

      enqueueSnackbar(getErrorMessage(error), { variant: "error" });

      return true;
    }
  });

  useEffect(() => {
    if (!participantId) return;

    void carryOver(participantId).then(
      (failed) => failed && setFailedFor(participantId),
    );
  }, [participantId]);

  return !!sharedCart && failedFor === sharedCart.me.id;
};
