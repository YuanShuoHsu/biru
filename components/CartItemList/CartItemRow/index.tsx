import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";

import CartLine from "@/components/CartLine";
import ChoiceLines from "@/components/ChoiceLines";
import NumberSpinner from "@/components/NumberSpinner";

import { MAX_QUANTITY } from "@/constants/cart";
import { API_ORDER_MODE } from "@/constants/orderMode";

import { useCartOrderItems } from "@/hooks/useCartOrderItems";
import useCartQuote from "@/hooks/useCartQuote";
import { useChoiceLines } from "@/hooks/useChoiceLines";
import { useEditCartItem } from "@/hooks/useEditCartItem";
import { useOutsideAvailableHours } from "@/hooks/useOutsideAvailableHours";
import { usePurchasedToday } from "@/hooks/usePurchasedToday";

import { Delete, Edit } from "@mui/icons-material";
import { Button } from "@mui/material";

import { useCartStore } from "@/providers/cart-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";

import { type CartItem } from "@/stores/cart-store";

import type { RouteParams } from "@/types/routeParams";

import {
  findItemById,
  getCartAvailableHours,
  getItemKey,
  getItemPurchaseLimit,
  getItemStock,
  getLimitingAddOnsCap,
  getLimitingModifiersCap,
  getModifierTotalQuantity,
  hasInvalidChoices,
  mergeLimits,
} from "@/utils/menus";

interface CartItemRowProps {
  compact?: boolean;
  item: CartItem;
  memberGrantId?: string;
  pickupTime?: string;
}

const CartItemRow = ({
  compact = false,
  item,
  memberGrantId,
  pickupTime,
}: CartItemRowProps) => {
  const { addOns, menuItemId, quantity } = item;

  const { formatAmount, getItemPrice, isQuoted } = useCartQuote(
    memberGrantId,
    pickupTime,
  );
  const { orderItems } = useCartOrderItems();
  const prepaidQuantity = orderItems.find(
    (orderItem) => getItemKey(orderItem) === getItemKey(item),
  )?.prepaidQuantity;

  const { mode } = useParams<RouteParams<"mode">>();
  const apiMode = API_ORDER_MODE[mode];

  const { menu } = useMenuStore((state) => state);

  const isOutsideAvailableHours = useOutsideAvailableHours();
  const { getModifierPurchasedToday, getPurchasedToday } = usePurchasedToday();
  const getItemChoiceLines = useChoiceLines();
  const editCartItem = useEditCartItem();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const menuItem = findItemById(menu, menuItemId);
  const offer = menuItem?.offers[0];
  const imageUrl = menuItem?.imageUrl ?? null;
  const price = getItemPrice(item);
  const itemName = menuItem?.name || price?.menuItemName || "";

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

  const unavailableLabel = getUnavailableLabel();
  const isDiscontinued = !menuItem || offer?.availability === "Discontinued";
  const targetQuantity = quantity + availableToAdd;
  const shouldDelete =
    !!unavailableLabel || (availableToAdd < 0 && targetQuantity <= 0);
  const shouldReduce =
    !shouldDelete && availableToAdd < 0 && targetQuantity > 0;
  const exceedsPurchaseLimit =
    itemLimitCapLeft === availableToAdd &&
    itemStockCapLeft > availableToAdd &&
    addOnCapLeft > availableToAdd;

  const getDeleteLabel = () => {
    if (isDiscontinued) return tCommon("discontinued");
    if (unavailableLabel) return unavailableLabel;
    if (!exceedsPurchaseLimit) return tCommon("soldOut");

    return purchaseLimit === 0
      ? tOrder("menuItem.eligibleQuantity.reachedToday")
      : tOrder("menuItem.eligibleQuantity.reached");
  };

  const getReduceLabel = () => {
    if (exceedsPurchaseLimit)
      return tOrder("menuItem.eligibleQuantity.left", {
        quantity: targetQuantity,
      });
    if (itemStockCapLeft !== availableToAdd && addOnCapLeft !== availableToAdd)
      return tCommon("maxQuantity", { quantity: MAX_QUANTITY });

    return tOrder("cart.quantityExceedsStock", {
      label:
        itemStockCapLeft === availableToAdd ? "" : `${limitingAddOnsLabel}\n`,
      stock: targetQuantity,
    }).trim();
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

  const handleEdit = () => editCartItem(item);

  const handleDelete = () => deleteCartItem(item);

  const handleReduce = () => addCartItem({ ...item, quantity: availableToAdd });

  return (
    <CartLine
      amount={formatAmount(price?.amount)}
      amountColor={isQuoted ? "primary" : "textDisabled"}
      imageUrl={imageUrl}
      name={itemName}
      onClick={shouldDelete || shouldReduce ? undefined : handleEdit}
      secondary={
        <>
          <ChoiceLines lines={getItemChoiceLines(item)} />
          {[
            prepaidQuantity &&
              tOrder("prepaidUsed", { count: prepaidQuantity }),
            Number(price?.staffMealDiscount) > 0 &&
              tOrder("cart.staffMeal.applied", {
                amount: formatAmount(price?.staffMealDiscount),
              }),
          ]
            .filter(Boolean)
            .join("\n")}
        </>
      }
      stacked={!compact}
      unavailableLabel={
        shouldDelete
          ? getDeleteLabel()
          : shouldReduce
            ? getReduceLabel()
            : undefined
      }
    >
      {shouldDelete ? (
        <Button
          color="error"
          fullWidth
          onClick={handleDelete}
          startIcon={<Delete fontSize="small" />}
          variant="outlined"
        >
          {tCommon("delete")}
        </Button>
      ) : shouldReduce ? (
        <Button
          color="error"
          fullWidth
          onClick={handleReduce}
          startIcon={<Edit fontSize="small" />}
          variant="outlined"
        >
          {tOrder("cart.reduceQuantity", { quantity: targetQuantity })}
        </Button>
      ) : (
        <NumberSpinner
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
      )}
    </CartLine>
  );
};

export default CartItemRow;
