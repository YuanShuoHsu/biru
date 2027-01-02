"use client";

import { ActionStack } from "../../styled";

import BottomBarSkeleton from "@/components/BottomBarSkeleton";
import CardSkeletons from "@/components/CardSkeletons";
import ChipSkeleton from "@/components/ChipSkeleton";

import { useCartStore } from "@/providers/cart-store-provider";

import { getCartSkeletonHeight } from "@/utils/cartSkeleton";

const SHARED_CART_BUTTON_HEIGHT = 42;

const OrderModeOrganizationSlugCartLoading = () => {
  const { cartItemsList, isCartEmpty } = useCartStore((state) => state);

  return (
    <>
      <ActionStack direction="row">
        <ChipSkeleton variant="rounded" />
      </ActionStack>
      <CardSkeletons
        heights={[
          SHARED_CART_BUTTON_HEIGHT,
          getCartSkeletonHeight(cartItemsList.length),
        ]}
      />
      <BottomBarSkeleton showsNavigation={isCartEmpty} />
    </>
  );
};

export default OrderModeOrganizationSlugCartLoading;
