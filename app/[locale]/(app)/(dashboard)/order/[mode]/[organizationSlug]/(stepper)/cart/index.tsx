"use client";

import { useTranslations } from "next-intl";
import { useParams, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import CartAccordion from "@/components/CartAccordion";
import SharedCartActions from "@/components/SharedCartActions";
import SharedCartLeftoverList from "@/components/SharedCartLeftoverList";
import SharedCartList from "@/components/SharedCartList";
import UnpaidOrderAlert from "@/components/UnpaidOrderAlert";

import { useGoToCheckout } from "@/hooks/useGoToCheckout";
import { useOrderPath } from "@/hooks/useOrderPath";

import { useRouter } from "@/i18n/navigation";

import { MenuBook, ShoppingCartCheckout } from "@mui/icons-material";
import { Button, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useCartStore } from "@/providers/cart-store-provider";
import { useJoinedSharedCart } from "@/providers/shared-cart-provider";

import type { RouteParams } from "@/types/routeParams";

const StyledStack = styled(Stack)({
  justifyContent: "space-between",
});

const OrderModeOrganizationSlugCart = () => {
  const isCartEmpty = useCartStore((state) => state.isCartEmpty);
  const joinedSharedCart = useJoinedSharedCart();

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
      <StyledStack
        data-checkout={joinedSharedCart || !isCartEmpty ? "" : undefined}
        direction="row"
      >
        <Button
          loading={isBackPending}
          loadingPosition="start"
          onClick={() =>
            startBackTransition(() => router.push(`${orderPath}${query}`))
          }
          startIcon={<MenuBook />}
          variant="outlined"
        >
          {tOrder("cart.back")}
        </Button>
        <Button
          disabled={!canCheckout}
          endIcon={<ShoppingCartCheckout />}
          loading={isPending}
          loadingPosition="end"
          onClick={() => goToCheckout()}
          variant="contained"
        >
          {tOrder("cart.next")}
        </Button>
      </StyledStack>
    </>
  );
};

export default OrderModeOrganizationSlugCart;
