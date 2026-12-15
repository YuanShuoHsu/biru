"use client";

import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { Fragment, useTransition } from "react";

import { useChoiceNames } from "@/hooks/useChoiceNames";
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

import type { RouteParams } from "@/types/routeParams";

import { getErrorMessage } from "@/utils/errors";
import { findItemById, getItemKey } from "@/utils/menus";
import { isPersonalCartTarget } from "@/utils/sharedCarts";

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

  const { mode } = useParams<RouteParams<"mode">>();

  const getItemChoiceNames = useChoiceNames();
  const { sendAction } = useSharedCartAction();

  const { enqueueSnackbar } = useSnackbar();

  const [isPending, startTransition] = useTransition();

  const tCommon = useTranslations("common");
  const tOrder = useTranslations("order");

  const handleRetry = (item: CartItem) => () =>
    startTransition(async () => {
      try {
        await sendAction("POST", "items", { items: [item] });
        deleteCartItem(item);
        enqueueSnackbar(tOrder("sharedCart.itemAdded"), {
          variant: "success",
        });
      } catch (error) {
        enqueueSnackbar(getErrorMessage(error), { variant: "error" });
      }
    });

  return (
    <NoSsr>
      {isPersonalCartTarget(joinedSharedCart, mode) &&
        (joinedSharedCart?.me.carriedOverAt !== null || carryOverFailed) &&
        cartItemsList.length > 0 && (
          <List
            disablePadding
            subheader={
              <ListSubheader disableSticky>
                {tOrder("sharedCart.carryOver.leftover")}
              </ListSubheader>
            }
          >
            {cartItemsList.map((item, index) => (
              <Fragment key={getItemKey(item)}>
                {index > 0 && <Divider component="li" />}
                <StyledListItem>
                  <StyledListItemText
                    primary={`${findItemById(menu, item.menuItemId)?.name ?? tCommon("discontinued")} ${tCommon("multiply")} ${item.quantity}`}
                    secondary={getItemChoiceNames(item)}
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
