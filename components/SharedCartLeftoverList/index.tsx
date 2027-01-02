"use client";

import { useTranslations } from "next-intl";
import { useSnackbar } from "notistack";
import { Fragment, useTransition } from "react";

import ChoiceLines from "@/components/ChoiceLines";

import { useChoiceLines } from "@/hooks/useChoiceLines";
import { useSharedCartAction } from "@/hooks/useSharedCartAction";

import { Delete, Replay } from "@mui/icons-material";
import {
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemText,
  ListSubheader,
  NoSsr,
  Stack,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useCartStore } from "@/providers/cart-store-provider";
import { useMenuStore } from "@/providers/menu-store-provider";
import {
  useJoinedSharedCart,
  useSharedCartContext,
} from "@/providers/shared-cart-provider";

import type { CartItem } from "@/stores/cart-store";

import { getErrorMessage } from "@/utils/errors";
import { findItemById, getItemKey } from "@/utils/menus";

const StyledListItem = styled(ListItem)(({ theme }) => ({
  gap: theme.spacing(1),
}));

const StyledListItemText = styled(ListItemText)({
  wordBreak: "break-word",
  whiteSpace: "pre-line",
});

const ActionsStack = styled(Stack)({
  flexShrink: 0,
});

const SharedCartLeftoverList = () => {
  const { cartItemsList, deleteCartItem } = useCartStore((state) => state);
  const { menu } = useMenuStore((state) => state);
  const joinedSharedCart = useJoinedSharedCart();
  const { carryOverFailed } = useSharedCartContext();

  const getItemChoiceLines = useChoiceLines();
  const { sendAction } = useSharedCartAction();

  const { enqueueSnackbar } = useSnackbar();

  const [isPending, startTransition] = useTransition();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const getItemName = ({ menuItemId }: CartItem) =>
    findItemById(menu, menuItemId)?.name ?? tCommon("discontinued");

  const handleRetry = (item: CartItem) => () =>
    startTransition(async () => {
      try {
        await sendAction("POST", "items", { items: [item] });
        deleteCartItem(item);
        enqueueSnackbar(
          tOrder("sharedCart.itemAdded", { name: getItemName(item) }),
          {
            variant: "success",
          },
        );
      } catch (error) {
        enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      }
    });

  return (
    <NoSsr>
      {joinedSharedCart &&
        (joinedSharedCart.me.carriedOverAt !== null || carryOverFailed) &&
        cartItemsList.length > 0 && (
          <List
            disablePadding
            subheader={
              <ListSubheader color="primary" disableSticky>
                {tOrder("sharedCart.carryOver.leftover")}
              </ListSubheader>
            }
          >
            {cartItemsList.map((item, index) => (
              <Fragment key={getItemKey(item)}>
                {index > 0 && <Divider component="li" />}
                <StyledListItem>
                  <StyledListItemText
                    primary={`${getItemName(item)} ${tCommon("multiply")} ${item.quantity}`}
                    secondary={<ChoiceLines lines={getItemChoiceLines(item)} />}
                  />
                  <ActionsStack direction="row">
                    <IconButton
                      aria-label={tOrder("sharedCart.carryOver.retry")}
                      disabled={isPending}
                      onClick={handleRetry(item)}
                    >
                      <Replay />
                    </IconButton>
                    <IconButton
                      aria-label={tCommon("delete")}
                      disabled={isPending}
                      edge="end"
                      onClick={() => deleteCartItem(item)}
                    >
                      <Delete />
                    </IconButton>
                  </ActionsStack>
                </StyledListItem>
              </Fragment>
            ))}
          </List>
        )}
    </NoSsr>
  );
};

export default SharedCartLeftoverList;
