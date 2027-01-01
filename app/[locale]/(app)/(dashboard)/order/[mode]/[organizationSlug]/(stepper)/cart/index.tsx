"use client";

import { useTranslations } from "next-intl";
import { useParams, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import BottomBar from "@/components/BottomBar";
import BackButton from "@/components/BottomBar/BackButton";
import NextButton from "@/components/BottomBar/NextButton";
import CartAccordion from "@/components/CartAccordion";
import SharedCartActions from "@/components/SharedCartActions";
import SharedCartLeftoverList from "@/components/SharedCartLeftoverList";
import SharedCartList from "@/components/SharedCartList";
import UnpaidOrderAlert from "@/components/UnpaidOrderAlert";

import { useCartAmount } from "@/hooks/useCartAmount";
import { useGoToCheckout } from "@/hooks/useGoToCheckout";
import { useOrderPath } from "@/hooks/useOrderPath";

import { useRouter } from "@/i18n/navigation";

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
      <BottomBar showsNavigation={!joinedSharedCart && isCartEmpty}>
        <BackButton
          loading={isBackPending}
          onClick={() =>
            startBackTransition(() => router.push(`${orderPath}${query}`))
          }
        >
          {tOrder("cart.back")}
        </BackButton>
        <NextButton
          amount={amount}
          isAmountCurrent={isAmountCurrent}
          disabled={!canCheckout}
          loading={isPending}
          onClick={() => goToCheckout()}
        >
          {tOrder("cart.next")}
        </NextButton>
      </BottomBar>
    </>
  );
};

export default OrderModeOrganizationSlugCart;
