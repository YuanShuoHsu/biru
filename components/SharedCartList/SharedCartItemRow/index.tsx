import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import CartLine from "@/components/CartLine";
import ChoiceLines from "@/components/ChoiceLines";
import NumberSpinner from "@/components/NumberSpinner";
import SoldOutOverlay from "@/components/SoldOutOverlay";

import { MAX_QUANTITY } from "@/constants/cart";

import { useChoiceLines } from "@/hooks/useChoiceLines";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useSharedCartAction } from "@/hooks/useSharedCartAction";

import { Delete } from "@mui/icons-material";
import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useMenuStore } from "@/providers/menu-store-provider";

import type { SharedCartItem } from "@/types/sharedCarts";

import { findItemById } from "@/utils/menus";
import { toCartItem } from "@/utils/sharedCarts";

const DeleteBox = styled(Box)(({ theme }) => ({
  position: "absolute",
  top: theme.spacing(1),
  right: theme.spacing(1),
  width: theme.spacing(4),
  height: theme.spacing(4),
  backgroundColor: `rgba(${theme.vars.palette.background.paperChannel} / 0.8)`,
  border: `1px solid ${theme.vars.palette.error.main}`,
  borderRadius: "50%",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
}));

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
  const { amount, id, menuItemId, quantity, unavailable } = item;

  const { menu } = useMenuStore((state) => state);

  const formatMoney = useFormatMoney();
  const getItemChoiceLines = useChoiceLines();
  const { runAction } = useSharedCartAction();

  const [draft, setDraft] = useState<number | null>();
  const [isPending, startTransition] = useTransition();

  const tCommon = useTranslations("common");

  const cartItem = toCartItem(item);
  const menuItem = findItemById(menu, menuItemId);
  const itemName = menuItem?.name || "";
  const imageUrl = menuItem?.imageUrl ?? null;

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
    if (isPending || locked) return;

    startTransition(async () => {
      await runAction("DELETE", `items/${id}`);
    });
  };

  return (
    <CartLine
      amount={amount !== null && formatMoney(Number(amount), priceCurrency)}
      imageUrl={imageUrl}
      name={itemName}
      overlay={
        <SoldOutOverlay
          active={amount === null}
          message={
            unavailable?.message ??
            tCommon(menuItem ? "unavailable" : "discontinued")
          }
          onClick={handleDelete}
          square
        >
          <DeleteBox>
            <Delete fontSize="small" />
          </DeleteBox>
        </SoldOutOverlay>
      }
      secondary={<ChoiceLines lines={getItemChoiceLines(cartItem)} />}
      stacked={compact}
    >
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
    </CartLine>
  );
};

export default SharedCartItemRow;
