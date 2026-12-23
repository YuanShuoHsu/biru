import { useTranslations } from "next-intl";
import Image from "next/image";
import { useParams } from "next/navigation";

import CartItemSoldOut from "./CartItemSoldOut";

import CardDialogContent from "@/components/CardDialogContent";
import NumberSpinner from "@/components/NumberSpinner";

import { MAX_QUANTITY } from "@/constants/cart";
import { API_ORDER_MODE } from "@/constants/orderMode";

import { useCartOrderItems } from "@/hooks/useCartOrderItems";
import useCartQuote from "@/hooks/useCartQuote";
import { useChoiceNames } from "@/hooks/useChoiceNames";
import { useOutsideAvailableHours } from "@/hooks/useOutsideAvailableHours";
import { usePurchasedToday } from "@/hooks/usePurchasedToday";

import { Delete, RestaurantMenu } from "@mui/icons-material";
import {
  Box,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Stack,
  Typography,
  TypographyProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useCartStore } from "@/providers/cart-store-provider";
import { useDialogStore } from "@/providers/dialog-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";

import { type CartItem } from "@/stores/cart-store";

import type { RouteParams } from "@/types/routeParams";

import {
  findItemById,
  getCartAvailableHours,
  getItemKey,
  getItemPurchaseLimit,
  getItemStock,
  getLatestItems,
  getLimitingAddOnsCap,
  getLimitingModifiersCap,
  getModifierTotalQuantity,
  getTopSoldItems,
  hasInvalidChoices,
  mergeLimits,
} from "@/utils/menus";

const StyledListItem = styled(ListItem)(({ theme }) => ({
  position: "relative",
  padding: theme.spacing(2),
  display: "flex",
  gap: theme.spacing(2),
  cursor: "pointer",
  transition: theme.transitions.create("background-color"),

  "&:hover": {
    backgroundColor: theme.vars.palette.action.hover,
  },
}));

const ContentStack = styled(Stack)(({ theme }) => ({
  width: "100%",
  gap: theme.spacing(2),
}));

const InfoStack = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(2),
}));

const StyledListItemAvatar = styled(ListItemAvatar)({
  margin: 0,
  flex: 1,
  aspectRatio: "16/9",
  minWidth: 0,
});

const ImageBox = styled(Box)(({ theme }) => ({
  position: "relative",
  width: "100%",
  height: "100%",
  backgroundColor: theme.palette.action.hover,
  borderRadius: theme.shape.borderRadius,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  overflow: "hidden",
}));

const StyledRestaurantMenu = styled(RestaurantMenu)(({ theme }) => ({
  fontSize: theme.spacing(4),
}));

const StyledListItemText = styled(ListItemText)({
  margin: 0,
  flex: 1,
  wordBreak: "break-word",
  whiteSpace: "pre-line",
});

const ControlsStack = styled(Stack, {
  shouldForwardProp: (prop) => prop !== "compact",
})<{ compact: boolean }>(({ compact, theme }) => ({
  alignItems: "stretch",
  gap: theme.spacing(2),

  ...(compact && {
    alignItems: "center",
  }),
}));

const StyledTypography = styled(Typography)<TypographyProps>({
  flex: 1,
  fontWeight: "bold",
});

const StyledNumberSpinner = styled(NumberSpinner)({
  flex: 1,
});

interface CartItemRowProps {
  compact?: boolean;
  item: CartItem;
}

const CartItemRow = ({ compact = false, item }: CartItemRowProps) => {
  const { addOns, menuItemId, quantity } = item;

  const { formatAmount, getItemPrice, isQuoted } = useCartQuote();
  const { orderItems } = useCartOrderItems();
  const prepaidQuantity = orderItems.find(
    (orderItem) => getItemKey(orderItem) === getItemKey(item),
  )?.prepaidQuantity;

  const { mode } = useParams<RouteParams<"mode">>();
  const apiMode = API_ORDER_MODE[mode];

  const { menu } = useMenuStore((state) => state);
  const { setDialog } = useDialogStore((state) => state);

  const isOutsideAvailableHours = useOutsideAvailableHours();
  const { getModifierPurchasedToday, getPurchasedToday } = usePurchasedToday();
  const getItemChoiceNames = useChoiceNames();

  const tCommon = useTranslations("common");
  const tDialog = useTranslations("dialog");
  const tOrder = useTranslations("order");

  const menuItem = findItemById(menu, menuItemId);
  const itemName = menuItem?.name || "";
  const offer = menuItem?.offers[0];
  const imageUrl = menuItem?.imageUrl ?? null;
  const price = getItemPrice(item);
  const choiceNames = getItemChoiceNames(item);

  const {
    addCartItem,
    cartItemsList,
    deleteCartItem,
    getCartItemTotalQuantity,
  } = useCartStore((state) => state);

  const itemStock = getItemStock(menu, menuItemId, apiMode);
  const itemStockLeft = itemStock === null ? Infinity : itemStock;
  const purchaseLimit = getItemPurchaseLimit(
    menu,
    menuItemId,
    getPurchasedToday(menuItemId),
  );
  const cartItemTotalQuantity = getCartItemTotalQuantity(menuItemId, null);

  const perItemCapLeft = MAX_QUANTITY - cartItemTotalQuantity;
  const itemStockCapLeft = itemStockLeft - cartItemTotalQuantity;
  const itemLimitCapLeft = (purchaseLimit ?? Infinity) - cartItemTotalQuantity;

  const { names: limitingAddOnNames, cap: addOnCapLeft } = mergeLimits(
    getLimitingAddOnsCap(
      menu,
      menuItemId,
      addOns,
      (addOnId) => getCartItemTotalQuantity(addOnId, null),
      getPurchasedToday,
    ),
    getLimitingModifiersCap(
      menu,
      item,
      (modifierId) => getModifierTotalQuantity(cartItemsList, modifierId),
      getModifierPurchasedToday,
    ),
  );

  const limitingAddOnsLabel =
    limitingAddOnNames.length > 0
      ? limitingAddOnNames.join(tCommon("delimiter"))
      : "";

  const availableToAdd = Math.min(
    perItemCapLeft,
    itemStockCapLeft,
    itemLimitCapLeft,
    addOnCapLeft,
  );

  const getUnavailableLabel = () => {
    if (menuItem && !menuItem.availableModes.includes(apiMode))
      return tOrder(`mode.${apiMode}.unavailable`);

    if (hasInvalidChoices(menu, item, apiMode))
      return price?.unavailable?.message ?? tCommon("unavailable");

    if (
      getCartAvailableHours(menu, [item]).some(({ availableHours }) =>
        isOutsideAvailableHours(availableHours),
      )
    )
      return tOrder("menuItem.outsideAvailableHours");

    return (availableToAdd >= 0 && price?.unavailable?.message) || "";
  };

  const formHelperText =
    perItemCapLeft === availableToAdd
      ? tCommon("maxQuantity", { quantity: MAX_QUANTITY })
      : itemStockCapLeft === availableToAdd
        ? tCommon("reachStockLimit", { label: "" })
        : itemLimitCapLeft === availableToAdd
          ? purchaseLimit === 0
            ? tOrder("menuItem.eligibleQuantity.reachedToday")
            : tOrder("menuItem.eligibleQuantity.reached")
          : addOnCapLeft === availableToAdd
            ? tCommon("reachStockLimit", { label: limitingAddOnsLabel })
            : "";

  const canIncrease = availableToAdd > 0;

  const handleValueChange = (value: number | null) => {
    if (value === null) return;

    const nextQuantity = Math.round(value);

    if (nextQuantity <= 0) {
      deleteCartItem(item);

      return;
    }

    const delta = nextQuantity - quantity;

    if (delta) {
      addCartItem({ ...item, quantity: delta });
    }
  };

  const handleEdit = () => {
    if (!menuItem || availableToAdd < 0) return;

    setDialog({
      cancelText: tDialog("close"),
      confirmText: tDialog("updateCart"),
      content: (
        <CardDialogContent
          cartItem={item}
          isLatest={getLatestItems(menu).some(({ id }) => id === menuItemId)}
          isTopSold={getTopSoldItems(menu).some(({ id }) => id === menuItemId)}
          menu={menu}
          menuItem={menuItem}
        />
      ),
      formId: "add-to-cart-form",
      open: true,
      title: itemName,
    });
  };

  return (
    <StyledListItem disablePadding onClick={handleEdit}>
      <CartItemSoldOut
        addOnCapLeft={addOnCapLeft}
        availableToAdd={availableToAdd}
        discontinued={offer?.availability === "Discontinued" || !menuItem}
        item={item}
        itemLimitCapLeft={itemLimitCapLeft}
        itemStockCapLeft={itemStockCapLeft}
        limitingAddOnsLabel={limitingAddOnsLabel}
        purchaseLimitReached={purchaseLimit === 0}
        unavailableLabel={getUnavailableLabel()}
      />
      <ContentStack>
        <InfoStack direction="row">
          <StyledListItemAvatar>
            <ImageBox>
              {imageUrl ? (
                <Image
                  alt={itemName}
                  draggable={false}
                  fill
                  sizes={compact ? "(min-width: 600px) 280px, 50vw" : "104px"}
                  src={imageUrl}
                  style={{ objectFit: "cover" }}
                />
              ) : (
                <StyledRestaurantMenu color="disabled" />
              )}
            </ImageBox>
          </StyledListItemAvatar>
          <StyledListItemText
            primary={itemName}
            secondary={[
              choiceNames,
              prepaidQuantity &&
                tOrder("prepaidUsed", { count: prepaidQuantity }),
            ]
              .filter(Boolean)
              .join("\n")}
          />
        </InfoStack>
        <ControlsStack compact={compact} direction={compact ? "row" : "column"}>
          <StyledTypography
            color={isQuoted ? "primary" : "textDisabled"}
            component="span"
            variant="body2"
          >
            {formatAmount(price?.amount)}
          </StyledTypography>
          <StyledNumberSpinner
            {...(quantity <= 1 && {
              slotProps: {
                decrement: {
                  "aria-label": tCommon("delete"),
                  children: <Delete fontSize="small" />,
                },
              },
            })}
            disabled={!quantity}
            error={!canIncrease}
            format={{ maximumFractionDigits: 0 }}
            fullWidth
            helperText={!canIncrease ? formHelperText : undefined}
            max={quantity + availableToAdd}
            min={0}
            onValueChange={handleValueChange}
            size="small"
            value={quantity}
          />
        </ControlsStack>
      </ContentStack>
    </StyledListItem>
  );
};

export default CartItemRow;
