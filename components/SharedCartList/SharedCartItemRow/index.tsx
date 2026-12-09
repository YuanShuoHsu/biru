import { useTranslations } from "next-intl";
import Image from "next/image";
import { useState, useTransition } from "react";

import NumberSpinner from "@/components/NumberSpinner";

import { MAX_QUANTITY } from "@/constants/cart";

import { useChoiceNames } from "@/hooks/useChoiceNames";
import { useFormatMoney } from "@/hooks/useFormatMoney";
import { useSharedCartAction } from "@/hooks/useSharedCartAction";

import { Delete, RestaurantMenu } from "@mui/icons-material";
import {
  Box,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Stack,
  Typography,
  type TypographyProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useMenuStore } from "@/providers/menu-store-provider";

import type { SharedCartItem } from "@/types/sharedCarts";

import { calcCartItemAmount, findItemById } from "@/utils/menus";
import { toCartItem } from "@/utils/sharedCarts";

const StyledListItem = styled(ListItem)(({ theme }) => ({
  padding: theme.spacing(2),
  display: "flex",
  gap: theme.spacing(2),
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

const ControlsStack = styled(Stack)(({ theme }) => ({
  alignItems: "center",
  gap: theme.spacing(2),
}));

const StyledTypography = styled(Typography)<TypographyProps>({
  flex: 1,
  fontWeight: "bold",
});

const StyledNumberSpinner = styled(NumberSpinner)({
  flex: 1,
});

interface SharedCartItemRowProps {
  item: SharedCartItem;
}

const SharedCartItemRow = ({ item }: SharedCartItemRowProps) => {
  const { id, menuItemId, quantity } = item;

  const { menu } = useMenuStore((state) => state);

  const formatMoney = useFormatMoney();
  const getItemChoiceNames = useChoiceNames();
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

  return (
    <StyledListItem disablePadding>
      <ContentStack>
        <InfoStack direction="row">
          <StyledListItemAvatar>
            <ImageBox>
              {imageUrl ? (
                <Image
                  alt={itemName}
                  draggable={false}
                  fill
                  sizes="(min-width: 600px) 280px, 50vw"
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
            secondary={getItemChoiceNames(cartItem)}
          />
        </InfoStack>
        <ControlsStack direction="row">
          <StyledTypography color="primary" component="span" variant="body2">
            {formatMoney(calcCartItemAmount(menu, cartItem), menu?.currency)}
          </StyledTypography>
          <StyledNumberSpinner
            {...(value !== null &&
              value <= 1 && {
                slotProps: {
                  decrement: {
                    "aria-label": tCommon("delete"),
                    children: <Delete fontSize="small" />,
                  },
                },
              })}
            disabled={isPending}
            format={{ maximumFractionDigits: 0 }}
            fullWidth
            max={MAX_QUANTITY}
            min={0}
            onValueChange={setDraft}
            onValueCommitted={handleValueCommitted}
            size="small"
            value={value}
          />
        </ControlsStack>
      </ContentStack>
    </StyledListItem>
  );
};

export default SharedCartItemRow;
