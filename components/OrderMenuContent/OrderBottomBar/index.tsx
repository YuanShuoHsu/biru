"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import useCartHasInvalidItems from "@/hooks/useCartHasInvalidItems";
import useCartQuote from "@/hooks/useCartQuote";
import { useFormatMoney } from "@/hooks/useFormatMoney";

import { usePathname } from "@/i18n/navigation";

import { ShoppingCart } from "@mui/icons-material";
import {
  Alert,
  Badge,
  Button,
  type ButtonProps,
  Chip,
  Container,
  Fade,
  Stack,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useCartStore } from "@/providers/cart-store-provider";
import { useJoinedSharedCart } from "@/providers/shared-cart-provider";

const StyledContainer = styled(Container)(({ theme }) => ({
  position: "sticky",
  bottom: theme.spacing(2),
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1),
  pointerEvents: "none",
  zIndex: theme.zIndex.appBar - 1,
}));

const StyledAlert = styled(Alert)({
  pointerEvents: "auto",
});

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
    color: theme.vars.palette.text.secondary,
  },
}));

const OrderBottomBar = () => {
  const { cartTotalQuantity, isCartEmpty } = useCartStore((state) => state);

  const { formatAmount, isQuoted, total } = useCartQuote();
  const hasInvalidItems = useCartHasInvalidItems();

  const joinedSharedCart = useJoinedSharedCart();
  const canCheckout = !joinedSharedCart && !hasInvalidItems;

  const formatMoney = useFormatMoney();

  const pathname = usePathname();

  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const query = search ? `?${search}` : "";
  const cartHref = `${pathname}/cart${query}`;
  const checkoutHref = `${pathname}/checkout${query}`;

  const tOrder = useTranslations("order");

  return (
    <Fade in={!!joinedSharedCart || !isCartEmpty} unmountOnExit>
      <StyledContainer disableGutters maxWidth="sm">
        {!joinedSharedCart && hasInvalidItems && (
          <StyledAlert severity="warning">
            {tOrder("cart.hasInvalidItems")}
          </StyledAlert>
        )}
        <ButtonStack direction="row">
          <StyledButton href={cartHref} variant="outlined">
            <StyledStack direction="row">
              <Badge
                badgeContent={
                  joinedSharedCart
                    ? joinedSharedCart.items.reduce(
                        (sum, { quantity }) => sum + quantity,
                        0,
                      )
                    : cartTotalQuantity
                }
                color="secondary"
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
          <StyledButton
            disabled={!canCheckout}
            href={canCheckout ? checkoutHref : undefined}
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
