"use client";

import BottomBarSkeleton from "@/components/BottomBarSkeleton";
import CardSkeletons from "@/components/CardSkeletons";

import { useCartStore } from "@/providers/cart-store-provider";

import { getCartSkeletonHeight } from "@/utils/cartSkeleton";

const NOTE_AND_COUPON_HEIGHT = 171;

const OrderModeOrganizationSlugCheckoutLoading = () => {
  const cartItemsList = useCartStore((state) => state.cartItemsList);

  return (
    <>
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
