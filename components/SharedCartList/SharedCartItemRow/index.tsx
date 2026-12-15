import { useTranslations } from "next-intl";
import Image from "next/image";
import { useState, useTransition } from "react";

import NumberSpinner from "@/components/NumberSpinner";
import SoldOutOverlay from "@/components/SoldOutOverlay";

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

import { findItemById } from "@/utils/menus";
import { toCartItem } from "@/utils/sharedCarts";

const StyledListItem = styled(ListItem)(({ theme }) => ({
  position: "relative",
  padding: theme.spacing(2),
  display: "flex",
  gap: theme.spacing(2),
}));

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
  alignItems: compact ? "stretch" : "center",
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

  const handleDelete = () => {
    if (isPending || locked) return;

    startTransition(async () => {
      await runAction("DELETE", `items/${id}`);
    });
  };

  return (
    <StyledListItem disablePadding>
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
      <ContentStack>
        <InfoStack direction="row">
          <StyledListItemAvatar>
            <ImageBox>
              {imageUrl ? (
                <Image
                  alt={itemName}
                  draggable={false}
                  fill
                  sizes={compact ? "104px" : "(min-width: 600px) 280px, 50vw"}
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
        <ControlsStack compact={compact} direction={compact ? "column" : "row"}>
          <StyledTypography color="primary" component="span" variant="body2">
            {amount !== null && formatMoney(Number(amount), priceCurrency)}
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
        </ControlsStack>
      </ContentStack>
    </StyledListItem>
  );
};

export default SharedCartItemRow;
