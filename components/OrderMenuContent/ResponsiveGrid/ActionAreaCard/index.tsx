import { useTranslations } from "next-intl";
import Image from "next/image";
import { useParams } from "next/navigation";

import CardDialogContent from "@/components/CardDialogContent";
import CartBadge from "@/components/CartBadge";
import MenuItemIcons from "@/components/MenuItemIcons";
import UnavailableImageBar from "@/components/UnavailableImageBar";

import { API_ORDER_MODE } from "@/constants/orderMode";
import { ViewDirections, ViewImageSizes } from "@/constants/view";

import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useAvailableHoursLabel } from "@/hooks/useAvailableHoursLabel";
import { useOutsideAvailableHours } from "@/hooks/useOutsideAvailableHours";
import { usePrepaidPurchases } from "@/hooks/usePrepaidPurchases";
import { usePurchasedToday } from "@/hooks/usePurchasedToday";

import {
  CheckCircleOutlined,
  RestaurantMenu,
  WarningAmber,
} from "@mui/icons-material";
import {
  Box,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Stack,
  Typography,
} from "@mui/material";
import { type CSSObject, styled } from "@mui/material/styles";

import { useCartStore } from "@/providers/cart-store-provider";
import { useDialogStore } from "@/providers/dialog-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";
import { useOrderSearchStore } from "@/providers/order-search-store-provider";
import { useJoinedSharedCart } from "@/providers/shared-cart-provider";
import { useTablet } from "@/providers/tablet-provider";
import { useViewStore } from "@/providers/view-store-provider";

import type { OrderMenuItem } from "@/types/menus";
import type { FrequentItem } from "@/types/orders";
import type { RouteParams } from "@/types/routeParams";
import type { ViewDirection } from "@/types/view";

import {
  getActivePromo,
  getMemberPrice,
  getMenuItemAllergenStatus,
  getOfferPurchaseLimit,
  hasVariableComboPrice,
  isMenuItemOrderable,
  isStockLeftShown,
} from "@/utils/menus";
import { countUsableTickets } from "@/utils/prepaidTickets";
import { getSharedCartItemTotalQuantity } from "@/utils/sharedCarts";

const StyledCard = styled(Card)({
  position: "relative",
  width: "100%",
  height: "100%",
});

const QuantityBadge = styled(CartBadge)(({ theme }) => ({
  position: "absolute",
  top: theme.spacing(1),
  right: theme.spacing(1),
  pointerEvents: "none",
  zIndex: 3,

  "& .MuiBadge-badge": {
    minWidth: theme.spacing(3.5),
    height: theme.spacing(3.5),
    border: `2px solid ${theme.vars.palette.background.paper}`,
    borderRadius: theme.spacing(1.75),
    fontSize: theme.typography.subtitle2.fontSize,
    fontWeight: "bold",
    transform: "scale(1)",
  },

  "& .MuiBadge-invisible": {
    transform: "scale(0)",
  },
}));

const StyledCardActionArea = styled(CardActionArea, {
  shouldForwardProp: (prop) => prop !== "viewDirection",
})<{ viewDirection: ViewDirection }>(({ viewDirection }) => ({
  height: "100%",
  display: "flex",
  flexDirection: viewDirection,
}));

const ImageBox = styled(Box, {
  shouldForwardProp: (prop) => prop !== "viewDirection",
})<{ viewDirection: ViewDirection }>(({ viewDirection, theme }) => ({
  position: "relative",
  backgroundColor: theme.vars.palette.action.hover,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  overflow: "hidden",
  ...(viewDirection === "column"
    ? { width: "100%", aspectRatio: "16/9" }
    : { width: "40%", height: "100%" }),
}));

const StyledRestaurantMenu = styled(RestaurantMenu)(({ theme }) => ({
  fontSize: theme.spacing(6),
}));

const StyledCardContent = styled(CardContent)(({ theme }) => ({
  width: "100%",
  flex: 1,
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1),
}));

const TitleBox = styled(Box)(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1),
}));

const wrapStyle: CSSObject = {
  overflowWrap: "anywhere",
};

const WrapTypography = styled(Typography)({
  ...wrapStyle,
  fontWeight: "bold",
});

const NameTypography = styled(WrapTypography)({
  flex: "1 1 0",
  minWidth: "3em",
});

const ClampTypography = styled(Typography)({
  ...wrapStyle,
  display: "-webkit-box",
  WebkitLineClamp: 2,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
});

const AllergenBox = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "flex-start",
  gap: theme.spacing(0.5),
}));

const AllergenTypography = styled(Typography)({
  ...wrapStyle,
  fontWeight: "bold",
});

const OriginalPriceTypography = styled(Typography, {
  shouldForwardProp: (prop) => prop !== "isPromo",
})<{ isPromo: boolean }>(({ isPromo }) => ({
  ...wrapStyle,
  fontWeight: "bold",
  ...(isPromo && {
    textDecoration: "line-through",
  }),
}));

const PriceStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
}));

interface ActionAreaCardProps {
  frequentItem?: FrequentItem;
  isLatest: boolean;
  isTopSold: boolean;
  menuItem: OrderMenuItem;
  needsAdjustment: boolean;
  priority: boolean;
}

const ActionAreaCard = ({
  frequentItem,
  isLatest,
  isTopSold,
  menuItem,
  needsAdjustment,
  priority,
}: ActionAreaCardProps) => {
  const { availableModes, comboGroups, description, imageUrl, name, offers } =
    menuItem;
  const offer = offers[0];
  const price = Number(offer.price);
  const priceCurrency = offer.priceCurrency;
  const stock = offer.inventoryLevel?.value;
  const stockUnit = offer.inventoryLevel?.unitText;
  const availability = offer.availability;
  const isDailyLimited = offer.dailyLimit != null;
  const maxPurchaseQuantity = offer.eligibleQuantity?.maxValue;

  const { mode, organizationSlug } =
    useParams<RouteParams<"mode" | "organizationSlug">>();
  const apiMode = API_ORDER_MODE[mode];

  const personalCartItemQuantity = useCartStore((state) =>
    state.getCartItemTotalQuantity(menuItem.id, null),
  );
  const joinedSharedCart = useJoinedSharedCart();
  const cartItemQuantity = joinedSharedCart
    ? getSharedCartItemTotalQuantity(joinedSharedCart.items, menuItem.id)
    : personalCartItemQuantity;
  const { data: prepaidPurchases = [] } =
    usePrepaidPurchases(!joinedSharedCart);
  const prepaidTicketCount = joinedSharedCart
    ? 0
    : (countUsableTickets(prepaidPurchases, organizationSlug).get(
        menuItem.catalogItemId ?? "",
      ) ?? 0);
  const { setDialog } = useDialogStore((state) => state);
  const { menu } = useMenuStore((state) => state);
  const excludedAllergens = useOrderSearchStore(
    (state) => state.excludedAllergens,
  );
  const { getPurchasedToday, isMember } = usePurchasedToday();
  const promoInfo = getActivePromo(offer, isMember);
  const tablet = useTablet();
  // 平板不能登入會員
  const memberPrice = isMember || tablet ? null : getMemberPrice(offer);
  const { view } = useViewStore((state) => state);

  const getAvailableHoursLabel = useAvailableHoursLabel();
  const isOutsideAvailableHours = useOutsideAvailableHours();

  const formatMoney = useFormatMoney();

  const tCommon = useTranslations("common");
  const tDialog = useTranslations("dialog");
  const tOrder = useTranslations("order");
  const tPrepaid = useTranslations("prepaid");

  const viewDirection = ViewDirections[view];

  const isModeUnavailable = !availableModes.includes(apiMode);
  const isOutsideHours = isOutsideAvailableHours(offer.availableHours);
  const isItemOutOfStock = !isMenuItemOrderable(
    menuItem,
    apiMode,
    isOutsideAvailableHours,
  );
  const allergenStatus = getMenuItemAllergenStatus(
    menuItem,
    excludedAllergens,
    apiMode,
    isOutsideAvailableHours,
  );
  const showStockLeft = !isItemOutOfStock && isStockLeftShown(offer);
  const purchaseLimit = getOfferPurchaseLimit(
    offer,
    getPurchasedToday(menuItem.id),
  );
  const availableHoursLabel = getAvailableHoursLabel(offer.availableHours);

  const soldOutLabel =
    availability === "Discontinued"
      ? tCommon("discontinued")
      : isModeUnavailable
        ? tOrder(`mode.${apiMode}.unavailable`)
        : isOutsideHours
          ? tOrder("menuItem.outsideAvailableHours")
          : isItemOutOfStock
            ? isDailyLimited && stock === 0
              ? tOrder("menuItem.soldOutToday")
              : tCommon("soldOut")
            : "";

  const comboSurcharge =
    menuItem.minComboSurchargesByMode.find(({ mode }) => mode === apiMode)
      ?.surcharge ?? menuItem.minComboSurcharge;

  const getPriceLabel = (value: number) => {
    const label = formatMoney(
      value + Number(comboSurcharge ?? 0),
      priceCurrency,
    );

    return hasVariableComboPrice(comboGroups, apiMode)
      ? tOrder("menuItem.priceFrom", { price: label })
      : label;
  };

  const handleDialogClick = () => {
    setDialog({
      cancelText: tDialog("close"),
      confirmText: tDialog("addToCart"),
      content: (
        <CardDialogContent
          frequentItem={frequentItem}
          isLatest={isLatest}
          isTopSold={isTopSold}
          menu={menu}
          menuItem={menuItem}
        />
      ),
      formId: "add-to-cart-form",
      open: true,
      scroll: "paper",
      title: name,
    });
  };

  return (
    <StyledCard variant="outlined">
      <QuantityBadge
        badgeContent={cartItemQuantity}
        needsAdjustment={needsAdjustment}
      />
      <StyledCardActionArea
        disabled={isItemOutOfStock}
        onClick={handleDialogClick}
        title={needsAdjustment ? tOrder("cart.hasInvalidItems") : undefined}
        viewDirection={viewDirection}
      >
        <ImageBox viewDirection={viewDirection}>
          {soldOutLabel && <UnavailableImageBar title={soldOutLabel} />}
          {imageUrl ? (
            <Image
              alt={name}
              draggable={false}
              fill
              priority={priority}
              sizes={ViewImageSizes[view]}
              src={imageUrl}
              style={{ objectFit: "cover" }}
            />
          ) : (
            <StyledRestaurantMenu color="disabled" />
          )}
        </ImageBox>
        <StyledCardContent>
          <TitleBox>
            <NameTypography
              color={isItemOutOfStock ? "textSecondary" : undefined}
              variant="subtitle1"
            >
              {name}
            </NameTypography>
            <MenuItemIcons
              isLatest={isLatest}
              isTopSold={isTopSold}
              menuItem={menuItem}
            />
          </TitleBox>
          {allergenStatus && (
            <AllergenBox>
              {allergenStatus === "free" ? (
                <CheckCircleOutlined color="success" fontSize="small" />
              ) : (
                <WarningAmber color="warning" fontSize="small" />
              )}
              <AllergenTypography variant="caption">
                {tOrder(
                  allergenStatus === "free"
                    ? "mode.storeSlug.tableNumber.allergenFilter.free"
                    : "mode.storeSlug.tableNumber.allergenFilter.askStaff",
                )}
              </AllergenTypography>
            </AllergenBox>
          )}
          {description && (
            <ClampTypography color="textSecondary" variant="body2">
              {description}
            </ClampTypography>
          )}
          <Stack>
            <PriceStack direction="row">
              <Stack>
                <OriginalPriceTypography
                  color={
                    promoInfo
                      ? "textDisabled"
                      : isItemOutOfStock
                        ? "textSecondary"
                        : "primary"
                  }
                  isPromo={!!promoInfo}
                  variant={promoInfo ? "caption" : "subtitle2"}
                >
                  {getPriceLabel(price)}
                </OriginalPriceTypography>
                {promoInfo && (
                  <WrapTypography
                    color={isItemOutOfStock ? "textSecondary" : "error"}
                    variant="subtitle2"
                  >
                    {getPriceLabel(promoInfo.price)}
                  </WrapTypography>
                )}
              </Stack>
              {prepaidTicketCount > 0 && (
                <Chip
                  color="success"
                  label={tPrepaid("tickets.owned", {
                    count: prepaidTicketCount,
                  })}
                  size="small"
                  variant="outlined"
                />
              )}
            </PriceStack>
            {promoInfo && (
              <Typography color="error" variant="caption">
                {promoInfo.name}
              </Typography>
            )}
            {memberPrice !== null && (
              <Typography color="textSecondary" variant="caption">
                {tOrder("menuItem.memberPrice", {
                  price: getPriceLabel(memberPrice),
                })}
              </Typography>
            )}
            {isDailyLimited && (
              <Typography color="textSecondary" variant="caption">
                {tOrder("menuItem.dailyLimit")}
              </Typography>
            )}
            {showStockLeft && (
              <Typography color="textSecondary" variant="caption">
                {tOrder(
                  isDailyLimited
                    ? "menuItem.stockLeftToday"
                    : "menuItem.stockLeft",
                  { stock: [stock, stockUnit].filter(Boolean).join(" ") },
                )}
              </Typography>
            )}
            {maxPurchaseQuantity != null && (
              <Typography color="textSecondary" variant="caption">
                {purchaseLimit === 0
                  ? tOrder("menuItem.eligibleQuantity.reachedToday")
                  : tOrder(
                      isMember
                        ? "menuItem.eligibleQuantity.member"
                        : "menuItem.eligibleQuantity.guest",
                      { quantity: maxPurchaseQuantity },
                    )}
              </Typography>
            )}
            {availableHoursLabel && (
              <Typography color="textSecondary" variant="caption">
                {availableHoursLabel}
              </Typography>
            )}
          </Stack>
        </StyledCardContent>
      </StyledCardActionArea>
    </StyledCard>
  );
};

export default ActionAreaCard;
