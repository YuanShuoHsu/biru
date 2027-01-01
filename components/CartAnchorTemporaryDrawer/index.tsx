"use client";

import { useTranslations } from "next-intl";
import { useSearchParams, useSelectedLayoutSegments } from "next/navigation";
import { useEffect } from "react";

import CartComboSuggestion from "@/components/CartComboSuggestion";
import CartItemList from "@/components/CartItemList";
import SharedCartLeftoverList from "@/components/SharedCartLeftoverList";
import SharedCartList from "@/components/SharedCartList";

import {
  Close,
  MenuBook,
  ShoppingCart,
  ShoppingCartCheckout,
} from "@mui/icons-material";
import {
  AppBar,
  Box,
  Button,
  Drawer,
  IconButton,
  Stack,
  Toolbar,
  Typography,
  type TypographyProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useCartStore } from "@/providers/cart-store-provider";
import { useDrawerStore } from "@/providers/drawer-store-provider";
import { useJoinedSharedCart } from "@/providers/shared-cart-provider";

import useCartHasInvalidItems from "@/hooks/useCartHasInvalidItems";
import useCartQuote from "@/hooks/useCartQuote";
import { useGoToCheckout } from "@/hooks/useGoToCheckout";
import { useOrderPath } from "@/hooks/useOrderPath";

import { useToggleDrawer } from "@/utils/drawer";
import { getSharedCartQuantity } from "@/utils/sharedCarts";

const DrawerBox = styled(Box)({
  width: 250,
});

const SharedCartBox = styled(Box)(({ theme }) => ({
  padding: theme.spacing(2),
}));

const StyledAppBar = styled(AppBar)({
  backgroundImage: "none",
}) as typeof AppBar;

const StyledToolbar = styled(Toolbar)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const TitleTypography = styled(Typography)({
  flexGrow: 1,
});

const StickyFooter = styled(Box)(({ theme }) => ({
  position: "sticky",
  bottom: 0,
  zIndex: theme.zIndex.appBar,
  padding: theme.spacing(2),
  borderTop: `1px solid ${theme.vars.palette.divider}`,
  backgroundColor: theme.vars.palette.background.paper,
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2),
}));

const StyledStack = styled(Stack)({
  flexDirection: "row",
  justifyContent: "space-between",
  alignItems: "center",
});

const StyledTypography = styled(Typography)<TypographyProps>({
  fontWeight: "bold",
});

const CartAnchorTemporaryDrawer = () => {
  const { isCartEmpty, setHasInvalidItems, setSharedCartQuantity } =
    useCartStore((state) => state);
  const { formatAmount, isQuoted, total } = useCartQuote();
  const hasInvalidItems = useCartHasInvalidItems();
  const joinedSharedCart = useJoinedSharedCart();
  const needsAdjustment = !joinedSharedCart && hasInvalidItems;
  const { drawer } = useDrawerStore((state) => state);
  const open = drawer.cart;
  const toggleDrawer = useToggleDrawer();
  const handleClose = toggleDrawer("cart", false);

  const sharedCartQuantity = joinedSharedCart
    ? getSharedCartQuantity(joinedSharedCart)
    : null;

  // AppBar 在 MenuStoreProvider 外面，讀不到菜單，由這裡把結果交給它
  useEffect(() => {
    setHasInvalidItems(needsAdjustment);

    return () => setHasInvalidItems(false);
  }, [needsAdjustment, setHasInvalidItems]);

  useEffect(() => {
    setSharedCartQuantity(sharedCartQuantity);

    return () => setSharedCartQuantity(null);
  }, [setSharedCartQuantity, sharedCartQuantity]);

  const basePath = useOrderPath();
  const step = useSelectedLayoutSegments().at(-1);

  const searchParams = useSearchParams();
  const orderSearchParams = new URLSearchParams(searchParams);
  orderSearchParams.delete("orderId");
  orderSearchParams.delete("accessToken");
  const query = orderSearchParams.size ? `?${orderSearchParams}` : "";

  const tAppBar = useTranslations("appBar");
  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const isCheckoutPage = step === "checkout";
  const isCartPage = step === "cart";

  const menuHref = `${basePath}${query}`;
  const cartHref = `${basePath}/cart${query}`;
  const checkoutHref = `${basePath}/checkout${query}`;

  const { canCheckout, goToCheckout, isPending } =
    useGoToCheckout(checkoutHref);

  const drawerList = (
    <DrawerBox role="presentation">
      <StyledAppBar component="div" position="sticky">
        <StyledToolbar>
          <TitleTypography variant="h6">{tOrder("cart.title")}</TitleTypography>
          {joinedSharedCart?.code && (
            <Typography variant="body2">
              {tOrder("sharedCart.code.current", {
                code: joinedSharedCart.code,
              })}
            </Typography>
          )}
          <IconButton
            aria-label={tAppBar("closeCart")}
            color="inherit"
            edge="end"
            onClick={handleClose}
          >
            <Close />
          </IconButton>
        </StyledToolbar>
      </StyledAppBar>
      {joinedSharedCart ? (
        <SharedCartBox>
          <SharedCartList compact sharedCart={joinedSharedCart} />
          <SharedCartLeftoverList />
        </SharedCartBox>
      ) : (
        <>
          <CartItemList />
          {!isCheckoutPage && <CartComboSuggestion />}
        </>
      )}
      <StickyFooter>
        {!joinedSharedCart && (
          <StyledStack>
            <Typography component="span" variant="subtitle1">
              {tCommon("total")}
            </Typography>
            <StyledTypography
              color={isQuoted ? "primary" : "textDisabled"}
              component="span"
              variant="h6"
            >
              {formatAmount(total)}
            </StyledTypography>
          </StyledStack>
        )}
        {(isCartPage || isCheckoutPage) && (
          <Button
            fullWidth
            href={menuHref}
            onClick={handleClose}
            startIcon={<MenuBook />}
            variant="outlined"
          >
            {tOrder("cart.back")}
          </Button>
        )}
        {!isCartPage && (
          <Button
            disabled={!isCheckoutPage && !joinedSharedCart && isCartEmpty}
            endIcon={isCheckoutPage ? undefined : <ShoppingCart />}
            fullWidth
            href={cartHref}
            onClick={handleClose}
            startIcon={isCheckoutPage ? <ShoppingCart /> : undefined}
            variant="outlined"
          >
            {isCheckoutPage ? tOrder("checkout.back") : tOrder("cart.view")}
          </Button>
        )}
        {!isCheckoutPage && (
          <Button
            disabled={!canCheckout}
            endIcon={<ShoppingCartCheckout />}
            fullWidth
            href={joinedSharedCart ? undefined : checkoutHref}
            loading={isPending}
            loadingPosition="end"
            onClick={
              joinedSharedCart ? () => goToCheckout(handleClose) : handleClose
            }
            variant="contained"
          >
            {tOrder("cart.next")}
          </Button>
        )}
      </StickyFooter>
    </DrawerBox>
  );

  return (
    <Drawer
      anchor="right"
      ModalProps={{ keepMounted: true }}
      onClose={handleClose}
      open={open}
    >
      {drawerList}
    </Drawer>
  );
};

export default CartAnchorTemporaryDrawer;
