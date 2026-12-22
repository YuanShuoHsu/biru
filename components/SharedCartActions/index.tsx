"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

import SharedCartShare from "@/components/SharedCartShare";

import { SHARED_CART_CODE_PARAM } from "@/constants/sharedCarts";

import { useSharedCartData } from "@/hooks/useSharedCart";
import { useSharedCartAction } from "@/hooks/useSharedCartAction";
import { useSharedCartDialog } from "@/hooks/useSharedCartDialog";

import { Edit, GroupAdd, Groups, Logout, Share } from "@mui/icons-material";
import { Alert, Button, Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";
import { useSharedCartContext } from "@/providers/shared-cart-provider";

import { getHref } from "@/utils/href";

const StyledStack = styled(Stack)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const SharedCartActions = () => {
  const { dismissNotice, notice, sharedCart } = useSharedCartContext();

  const { setDialog } = useDialogStore((state) => state);

  const { runAction, sendAction } = useSharedCartAction();
  const openSharedCartDialog = useSharedCartDialog();

  const [isCancelPending, startCancelTransition] = useTransition();

  const linkHandled = useRef(false);

  const { data: loadedSharedCart } = useSharedCartData();
  const linkedCode = useSearchParams().get(SHARED_CART_CODE_PARAM);

  const tDialog = useTranslations("dialog");
  const tOrder = useTranslations("order");

  useEffect(() => {
    if (
      linkedCode === null ||
      loadedSharedCart === undefined ||
      linkHandled.current
    )
      return;
    linkHandled.current = true;

    const params = new URLSearchParams(window.location.search);
    params.delete(SHARED_CART_CODE_PARAM);
    window.history.replaceState(
      null,
      "",
      getHref(window.location.pathname, Object.fromEntries(params)),
    );

    if (
      !loadedSharedCart ||
      (loadedSharedCart.code && loadedSharedCart.code !== linkedCode)
    )
      openSharedCartDialog("join", { code: linkedCode });
  }, [linkedCode, loadedSharedCart, openSharedCartDialog]);

  const noticeAlert = notice && (
    <Alert onClose={dismissNotice} severity="warning">
      {tOrder(`sharedCart.notice.${notice}`)}
    </Alert>
  );

  if (!sharedCart) {
    return (
      <StyledStack>
        {noticeAlert}
        <StyledStack direction="row">
          <Button
            onClick={() => openSharedCartDialog("create")}
            startIcon={<Groups />}
            variant="outlined"
          >
            {tOrder("sharedCart.create.title")}
          </Button>
          <Button
            onClick={() => openSharedCartDialog("join")}
            startIcon={<GroupAdd />}
            variant="outlined"
          >
            {tOrder("sharedCart.join.title")}
          </Button>
        </StyledStack>
      </StyledStack>
    );
  }

  const isPending = sharedCart.me.status === "pending";

  const cancelRequestButton = (
    <Button
      color="inherit"
      loading={isCancelPending}
      onClick={() =>
        startCancelTransition(async () => {
          await runAction("DELETE", "request");
          dismissNotice();
        })
      }
      size="small"
    >
      {tOrder("sharedCart.cancelRequest")}
    </Button>
  );

  return (
    <StyledStack>
      {noticeAlert}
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
        <StyledStack direction="row">
          <Button
            onClick={() =>
              setDialog({
                cancelText: tDialog("close"),
                content: <SharedCartShare />,
                open: true,
                showConfirm: false,
                title: tOrder("sharedCart.share.title"),
              })
            }
            startIcon={<Share />}
            variant="outlined"
          >
            {tOrder("sharedCart.share.title")}
          </Button>
          <Button
            onClick={() =>
              openSharedCartDialog("profile", {
                avatar: sharedCart.me.avatar,
                nickname: sharedCart.me.nickname,
              })
            }
            startIcon={<Edit />}
            variant="outlined"
          >
            {tOrder("sharedCart.profile.title")}
          </Button>
          <Button
            onClick={() =>
              setDialog({
                contentText: tOrder("sharedCart.leave.confirm"),
                onConfirm: async () => {
                  await sendAction("DELETE", "me");
                  dismissNotice();
                },
                open: true,
                title: tOrder("sharedCart.leave.title"),
              })
            }
            startIcon={<Logout />}
            variant="outlined"
          >
            {tOrder("sharedCart.leave.title")}
          </Button>
        </StyledStack>
      )}
    </StyledStack>
  );
};

export default SharedCartActions;
