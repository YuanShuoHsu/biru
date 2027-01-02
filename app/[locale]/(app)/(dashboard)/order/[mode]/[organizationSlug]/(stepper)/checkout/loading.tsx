"use client";

import { useParams } from "next/navigation";

import { ActionStack } from "../../styled";

import BottomBarSkeleton from "@/components/BottomBarSkeleton";
import CardSkeletons from "@/components/CardSkeletons";
import ChipSkeleton from "@/components/ChipSkeleton";

import { ORDER_MODE } from "@/constants/orderMode";

import { useCartStore } from "@/providers/cart-store-provider";

import type { RouteParams } from "@/types/routeParams";

import { getCartSkeletonHeight } from "@/utils/cartSkeleton";

const NOTE_AND_COUPON_HEIGHT = 171;

const OrderModeOrganizationSlugCheckoutLoading = () => {
  const { mode } = useParams<RouteParams<"mode">>();
  const cartItemsList = useCartStore((state) => state.cartItemsList);

  return (
    <>
      {mode !== ORDER_MODE.Pickup && (
        <ActionStack direction="row">
          <ChipSkeleton variant="rounded" />
        </ActionStack>
      )}
      <CardSkeletons
        heights={[
          getCartSkeletonHeight(cartItemsList.length, NOTE_AND_COUPON_HEIGHT),
          { xs: 1184, sm: 1112 },
        ]}
      />
      <BottomBarSkeleton />
    </>
  );
};

export default OrderModeOrganizationSlugCheckoutLoading;
