"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { SHARED_CART_ENTRY_ENABLED } from "@/constants/sharedCarts";

import { useSharedCartAction } from "@/hooks/useSharedCartAction";
import { useSharedCartDialog } from "@/hooks/useSharedCartDialog";

import { GroupAdd, Groups, Logout } from "@mui/icons-material";
import { Alert, Button, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";
import { useSharedCartContext } from "@/providers/shared-cart-provider";

const StyledStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const LeaveButton = styled(Button)({
  alignSelf: "flex-start",
});

const SharedCartActions = () => {
  const { sharedCart } = useSharedCartContext();

  const { setDialog } = useDialogStore((state) => state);

  const { runAction, sendAction } = useSharedCartAction();
  const openSharedCartDialog = useSharedCartDialog();

  const [isCancelPending, startCancelTransition] = useTransition();

  const tOrder = useTranslations("order");

  if (!sharedCart) {
    if (!SHARED_CART_ENTRY_ENABLED) return null;

    return (
      <StyledStack direction="row">
        <Button
          onClick={() => openSharedCartDialog(false)}
          startIcon={<Groups />}
          variant="outlined"
        >
          {tOrder("sharedCart.create.title")}
        </Button>
        <Button
          onClick={() => openSharedCartDialog(true)}
          startIcon={<GroupAdd />}
          variant="outlined"
        >
          {tOrder("sharedCart.join.title")}
        </Button>
      </StyledStack>
    );
  }

  const isPending = sharedCart.me.status === "pending";

  const cancelRequestButton = (
    <Button
      color="inherit"
      loading={isCancelPending}
      onClick={() =>
        startCancelTransition(() => runAction("DELETE", "request"))
      }
      size="small"
    >
      {tOrder("sharedCart.cancelRequest")}
    </Button>
  );

  return (
    <StyledStack>
      {(isPending || sharedCart.outgoingRequest) && (
        <Alert action={cancelRequestButton} severity="info">
          {tOrder(
            isPending
              ? "sharedCart.join.success"
              : "sharedCart.outgoingRequest",
          )}
        </Alert>
      )}
      {!isPending && (
        <LeaveButton
          onClick={() =>
            setDialog({
              contentText: tOrder("sharedCart.leave.confirm"),
              onConfirm: () => sendAction("DELETE", "me"),
              open: true,
              title: tOrder("sharedCart.leave.title"),
            })
          }
          startIcon={<Logout />}
          variant="outlined"
        >
          {tOrder("sharedCart.leave.title")}
        </LeaveButton>
      )}
    </StyledStack>
  );
};

export default SharedCartActions;
