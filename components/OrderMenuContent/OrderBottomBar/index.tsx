"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import useCartHasInvalidItems from "@/hooks/useCartHasInvalidItems";
import useCartQuote from "@/hooks/useCartQuote";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useGoToCheckout } from "@/hooks/useGoToCheckout";

import { usePathname } from "@/i18n/navigation";

import { ShoppingCart, WarningAmber } from "@mui/icons-material";
import {
  Badge,
  Button,
  type ButtonProps,
  Chip,
  Container,
  Fade,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useCartStore } from "@/providers/cart-store-provider";
import { useJoinedSharedCart } from "@/providers/shared-cart-provider";

const StyledContainer = styled(Container)(({ theme }) => ({
  position: "sticky",
  bottom: theme.spacing(2),
  pointerEvents: "none",
  zIndex: theme.zIndex.appBar - 1,
}));

const ButtonStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const StyledButton = styled(Button)<ButtonProps>(({ theme, variant }) => ({
  padding: theme.spacing(2, 1.5),
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  pointerEvents: "auto",

  "&.Mui-disabled": {
    pointerEvents: "auto",
    backgroundColor: theme.vars.palette.background.paper,
    backgroundImage: `linear-gradient(${theme.vars.palette.action.disabledBackground}, ${theme.vars.palette.action.disabledBackground})`,
  },

  ...(variant === "outlined" && {
    flex: 1,
  }),
}));

const StyledStack = styled(Stack)(({ theme }) => ({
  flex: 1,
  alignItems: "center",
  gap: theme.spacing(2),
}));

const StyledTypography = styled(Typography)({
  fontWeight: "bold",
  whiteSpace: "nowrap",
});

const StyledChip = styled(Chip)(({ theme }) => ({
  borderColor: theme.vars.palette.background.paper,
  color: theme.vars.palette.background.paper,

  ".Mui-disabled > &": {
    borderColor: "currentColor",
    color: theme.vars.palette.text.disabled,
  },
}));

const OrderBottomBar = () => {
  const { cartTotalQuantity, isCartEmpty } = useCartStore((state) => state);

  const { formatAmount, isQuoted, total } = useCartQuote();
  const hasInvalidItems = useCartHasInvalidItems();

  const joinedSharedCart = useJoinedSharedCart();
  const needsAdjustment = !joinedSharedCart && hasInvalidItems;

  const formatMoney = useFormatMoney();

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
        <ButtonStack direction="row">
          <Tooltip
            describeChild
            title={needsAdjustment ? tOrder("cart.hasInvalidItems") : ""}
          >
            <StyledButton href={cartHref} variant="outlined">
              <StyledStack direction="row">
                <Badge
                  badgeContent={
                    needsAdjustment ? (
                      <WarningAmber fontSize="inherit" />
                    ) : joinedSharedCart ? (
                      joinedSharedCart.items.reduce(
                        (sum, { quantity }) => sum + quantity,
                        0,
                      )
                    ) : (
                      cartTotalQuantity
                    )
                  }
                  color={needsAdjustment ? "warning" : "secondary"}
                >
                  <ShoppingCart />
                </Badge>
                <StyledTypography
                  color={
                    joinedSharedCart || isQuoted ? undefined : "textDisabled"
                  }
                  variant="subtitle1"
                >
                  {joinedSharedCart
                    ? formatMoney(
                        Number(joinedSharedCart.subtotal),
                        joinedSharedCart.priceCurrency,
                      )
                    : formatAmount(total)}
                </StyledTypography>
              </StyledStack>
              <Chip
                color="primary"
                label={tOrder("cart.view")}
                variant="outlined"
              />
            </StyledButton>
          </Tooltip>
          <StyledButton
            disabled={!canCheckout}
            href={canCheckout && !joinedSharedCart ? checkoutHref : undefined}
            loading={isPending}
            onClick={joinedSharedCart ? () => goToCheckout() : undefined}
            variant="contained"
          >
            <StyledChip label={tOrder("cart.next")} variant="outlined" />
          </StyledButton>
        </ButtonStack>
      </StyledContainer>
    </Fade>
  );
};

export default OrderBottomBar;
