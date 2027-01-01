"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import CartBadge from "@/components/CartBadge";

import { HINT_HEIGHT } from "@/constants/hint";

import useCartHasInvalidItems from "@/hooks/useCartHasInvalidItems";
import useCartQuote from "@/hooks/useCartQuote";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useGoToCheckout } from "@/hooks/useGoToCheckout";

import { usePathname } from "@/i18n/navigation";

import { ShoppingCart } from "@mui/icons-material";
import {
  Button,
  type ButtonProps,
  Container,
  Fade,
  Paper,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useCartStore } from "@/providers/cart-store-provider";
import { useJoinedSharedCart } from "@/providers/shared-cart-provider";

import { getSharedCartQuantity } from "@/utils/sharedCarts";

const StyledContainer = styled(Container)(({ theme }) => ({
  position: "sticky",
  bottom: `calc(env(safe-area-inset-bottom) + ${theme.spacing(2)})`,
  pointerEvents: "none",
  zIndex: theme.zIndex.appBar - 1,

  "body:has([data-bottom-hint]) &": {
    marginTop: `calc(var(${HINT_HEIGHT}) + ${theme.spacing(2)})`,
  },
}));

const BarPaper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(1),
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  pointerEvents: "auto",
}));

const CartButton = styled(Button)<ButtonProps>(({ theme }) => ({
  flex: 1,
  justifyContent: "flex-start",
  gap: theme.spacing(2),
}));

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
  whiteSpace: "nowrap",
});

const OrderBottomBar = () => {
  const { cartTotalQuantity, isCartEmpty } = useCartStore((state) => state);

  const { formatAmount, isQuoted, total } = useCartQuote();
  const hasInvalidItems = useCartHasInvalidItems();

  const joinedSharedCart = useJoinedSharedCart();
  const needsAdjustment = !joinedSharedCart && hasInvalidItems;

  const formatMoney = useFormatMoney();
  const amount = joinedSharedCart
    ? formatMoney(
        Number(joinedSharedCart.subtotal),
        joinedSharedCart.priceCurrency,
      )
    : formatAmount(total);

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
      <StyledContainer disableGutters maxWidth="sm">
        <BarPaper data-bottom-bar elevation={4}>
          <Tooltip
            describeChild
            title={needsAdjustment ? tOrder("cart.hasInvalidItems") : ""}
          >
            <CartButton
              aria-label={`${tOrder("cart.view")} ${amount}`}
              href={cartHref}
              size="large"
            >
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
              <StyledTypography
                color={
                  joinedSharedCart || isQuoted ? undefined : "textDisabled"
                }
                variant="subtitle1"
              >
                {amount}
              </StyledTypography>
            </CartButton>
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
        </BarPaper>
      </StyledContainer>
    </Fade>
  );
};

export default OrderBottomBar;
