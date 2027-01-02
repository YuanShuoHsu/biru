import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import CartLine from "@/components/CartLine";
import ChoiceLines from "@/components/ChoiceLines";
import NumberSpinner from "@/components/NumberSpinner";

import { MAX_QUANTITY } from "@/constants/cart";

import { useChoiceLines } from "@/hooks/useChoiceLines";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useSharedCartAction } from "@/hooks/useSharedCartAction";

import { Delete } from "@mui/icons-material";
import { Button } from "@mui/material";

import { useMenuStore } from "@/providers/menu-store-provider";

import type { SharedCartItem } from "@/types/sharedCarts";

import { findItemById } from "@/utils/menus";
import { toCartItem } from "@/utils/sharedCarts";

interface SharedCartItemRowProps {
  compact?: boolean;
  item: SharedCartItem;
  locked: boolean;
  priceCurrency: string;
}

const SharedCartItemRow = ({
  compact = false,
  item,
  locked,
  priceCurrency,
}: SharedCartItemRowProps) => {
  const { amount, id, menuItemId, menuItemName, quantity, unavailable } = item;

  const { menu } = useMenuStore((state) => state);

  const formatMoney = useFormatMoney();
  const getItemChoiceLines = useChoiceLines();
  const { runAction } = useSharedCartAction();

  const [draft, setDraft] = useState<number | null>();
  const [isPending, startTransition] = useTransition();

  const tCommon = useTranslations("common");

  const cartItem = toCartItem(item);
  const menuItem = findItemById(menu, menuItemId);
  const itemName = menuItem?.name || menuItemName || "";
  const imageUrl = menuItem?.imageUrl ?? null;

  const isUnavailable = amount === null;

  const value = draft === undefined ? quantity : draft;

  const handleValueCommitted = (committed: number | null) => {
    const nextQuantity = committed === null ? quantity : Math.round(committed);
    if (nextQuantity === quantity) {
      setDraft(undefined);
      return;
    }

    startTransition(async () => {
      await (nextQuantity <= 0
        ? runAction("DELETE", `items/${id}`)
        : runAction("PUT", `items/${id}`, {
            ...cartItem,
            quantity: nextQuantity,
          }));

      startTransition(() => setDraft(undefined));
    });
  };

  const handleDelete = () => {
    startTransition(async () => {
      await runAction("DELETE", `items/${id}`);
    });
  };

  return (
    <CartLine
      amount={amount !== null && formatMoney(Number(amount), priceCurrency)}
      imageUrl={imageUrl}
      name={itemName}
      secondary={<ChoiceLines lines={getItemChoiceLines(cartItem)} />}
      stacked={compact}
      unavailableLabel={
        isUnavailable
          ? (unavailable?.message ??
            tCommon(menuItem ? "unavailable" : "discontinued"))
          : undefined
      }
    >
      {isUnavailable ? (
        <Button
          color="error"
          disabled={locked}
          fullWidth
          loading={isPending}
          loadingPosition="start"
          onClick={handleDelete}
          startIcon={<Delete fontSize="small" />}
          variant="outlined"
        >
          {tCommon("delete")}
        </Button>
      ) : (
        <NumberSpinner
          {...(value !== null &&
            value <= 1 && {
              slotProps: {
                decrement: {
                  "aria-label": tCommon("delete"),
                  children: <Delete fontSize="small" />,
                },
              },
            })}
          disabled={isPending || locked}
          format={{ maximumFractionDigits: 0 }}
          fullWidth
          max={MAX_QUANTITY}
          min={0}
          onValueChange={setDraft}
          onValueCommitted={handleValueCommitted}
          size="small"
          value={value}
        />
      )}
    </CartLine>
  );
};

export default SharedCartItemRow;
