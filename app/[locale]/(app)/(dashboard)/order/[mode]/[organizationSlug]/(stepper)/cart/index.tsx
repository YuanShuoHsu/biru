"use client";

import { useTranslations } from "next-intl";
import { useParams, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import BottomBar from "@/components/BottomBar";
import AmountButton from "@/components/BottomBar/AmountButton";
import CartAccordion from "@/components/CartAccordion";
import SharedCartActions from "@/components/SharedCartActions";
import SharedCartLeftoverList from "@/components/SharedCartLeftoverList";
import SharedCartList from "@/components/SharedCartList";
import UnpaidOrderAlert from "@/components/UnpaidOrderAlert";

import { useCartAmount } from "@/hooks/useCartAmount";
import { useGoToCheckout } from "@/hooks/useGoToCheckout";
import { useOrderPath } from "@/hooks/useOrderPath";

import { useRouter } from "@/i18n/navigation";

import { MenuBook } from "@mui/icons-material";
import { Button } from "@mui/material";

import { useCartStore } from "@/providers/cart-store-provider";
import { useJoinedSharedCart } from "@/providers/shared-cart-provider";

import type { RouteParams } from "@/types/routeParams";

const OrderModeOrganizationSlugCart = () => {
  const isCartEmpty = useCartStore((state) => state.isCartEmpty);
  const joinedSharedCart = useJoinedSharedCart();
  const { amount, isAmountCurrent } = useCartAmount();

  const { organizationSlug } = useParams<RouteParams<"organizationSlug">>();
  const orderPath = useOrderPath();

  const router = useRouter();

  const [isBackPending, startBackTransition] = useTransition();

  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const query = search ? `?${search}` : "";

  const { canCheckout, goToCheckout, isPending } = useGoToCheckout(
    `${orderPath}/checkout${query}`,
  );

  const tOrder = useTranslations("order");

  const backButtonProps = {
    loading: isBackPending,
    onClick: () =>
      startBackTransition(() => router.push(`${orderPath}${query}`)),
    startIcon: <MenuBook />,
  };

  return (
    <>
      <UnpaidOrderAlert organizationSlug={organizationSlug} />
      <SharedCartActions />
      {joinedSharedCart ? (
        <>
          <SharedCartList sharedCart={joinedSharedCart} />
          <SharedCartLeftoverList />
        </>
      ) : (
        <CartAccordion coupon={null} defaultExpanded />
      )}
      {joinedSharedCart || !isCartEmpty ? (
        <BottomBar>
          <AmountButton
            amount={amount}
            caption={tOrder("cart.back")}
            isAmountCurrent={isAmountCurrent}
            {...backButtonProps}
          />
          <Button
            disabled={!canCheckout}
            loading={isPending}
            onClick={() => goToCheckout()}
            size="large"
            variant="contained"
          >
            {tOrder("cart.next")}
          </Button>
        </BottomBar>
      ) : (
        <Button
          fullWidth
          loadingPosition="start"
          size="large"
          variant="outlined"
          {...backButtonProps}
        >
          {tOrder("cart.back")}
        </Button>
      )}
    </>
  );
};

export default OrderModeOrganizationSlugCart;
