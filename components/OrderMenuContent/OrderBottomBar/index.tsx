"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import BottomBar from "@/components/BottomBar";
import AmountButton from "@/components/BottomBar/AmountButton";
import CartBadge from "@/components/CartBadge";

import { useCartAmount } from "@/hooks/useCartAmount";
import useCartHasInvalidItems from "@/hooks/useCartHasInvalidItems";
import { useGoToCheckout } from "@/hooks/useGoToCheckout";

import { usePathname } from "@/i18n/navigation";

import { ShoppingCart } from "@mui/icons-material";
import { Button, Fade, Tooltip } from "@mui/material";

import { useCartStore } from "@/providers/cart-store-provider";
import { useJoinedSharedCart } from "@/providers/shared-cart-provider";

import { getSharedCartQuantity } from "@/utils/sharedCarts";

const OrderBottomBar = () => {
  const { cartTotalQuantity, isCartEmpty } = useCartStore((state) => state);

  const { amount, isAmountCurrent } = useCartAmount();
  const hasInvalidItems = useCartHasInvalidItems();

  const joinedSharedCart = useJoinedSharedCart();
  const needsAdjustment = !joinedSharedCart && hasInvalidItems;

  const pathname = usePathname();

  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const query = search ? `?${search}` : "";
  const cartHref = `${pathname}/cart${query}`;
  const checkoutHref = `${pathname}/checkout${query}`;

  const { canCheckout, goToCheckout, isPending } =
    useGoToCheckout(checkoutHref);

  const tOrder = useTranslations("order");

  return (
    <Fade in={!!joinedSharedCart || !isCartEmpty} unmountOnExit>
      <BottomBar>
        <Tooltip
          describeChild
          title={needsAdjustment ? tOrder("cart.hasInvalidItems") : ""}
        >
          <AmountButton
            amount={amount}
            aria-label={`${tOrder("cart.view")} ${amount}`}
            href={cartHref}
            isAmountCurrent={isAmountCurrent}
            startIcon={
              <CartBadge
                badgeContent={
                  joinedSharedCart
                    ? getSharedCartQuantity(joinedSharedCart)
                    : cartTotalQuantity
                }
                needsAdjustment={needsAdjustment}
              >
                <ShoppingCart />
              </CartBadge>
            }
          />
        </Tooltip>
        <Button
          disabled={!canCheckout}
          href={canCheckout && !joinedSharedCart ? checkoutHref : undefined}
          loading={isPending}
          onClick={joinedSharedCart ? () => goToCheckout() : undefined}
          size="large"
          variant="contained"
        >
          {tOrder("cart.next")}
        </Button>
      </BottomBar>
    </Fade>
  );
};

export default OrderBottomBar;
