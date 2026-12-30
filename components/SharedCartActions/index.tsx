"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useSnackbar } from "notistack";
import { useEffect, useRef, useState, useTransition } from "react";

import SharedCartCodeChip from "@/components/SharedCartCodeChip";
import SharedCartShare from "@/components/SharedCartShare";

import { SHARED_CART_CODE_PARAM } from "@/constants/sharedCarts";

import { useOrderModeLabel } from "@/hooks/useOrderModeLabel";
import { endSharedCartByMe, useSharedCartData } from "@/hooks/useSharedCart";
import { useSharedCartAction } from "@/hooks/useSharedCartAction";
import { useSharedCartDialog } from "@/hooks/useSharedCartDialog";

import { Edit, GroupAdd, Groups, Logout, Share } from "@mui/icons-material";
import {
  Alert,
  Button,
  ListItemIcon,
  Menu,
  MenuItem,
  Stack,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import { useDialogStore } from "@/providers/dialog-store-provider";
import {
  useJoinedSharedCart,
  useSharedCartContext,
} from "@/providers/shared-cart-provider";

import { useTablet } from "@/providers/tablet-provider";

import { getErrorMessage } from "@/utils/errors";
import { getHref } from "@/utils/href";

const StyledStack = styled(Stack)(({ theme }) => ({
  flexBasis: "100%",
  flexWrap: "wrap",
  gap: theme.spacing(1),
}));

const ButtonStack = styled(StyledStack)({
  "& > *": {
    flexGrow: 1,
  },
});

const SharedCartActions = () => {
  const { sharedCart } = useSharedCartContext();
  const joinedSharedCart = useJoinedSharedCart();

  const { setDialog } = useDialogStore((state) => state);

  const getOrderModeLabel = useOrderModeLabel();
  const { sendAction } = useSharedCartAction();
  const openSharedCartDialog = useSharedCartDialog();

  const { enqueueSnackbar } = useSnackbar();

  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [isCancelPending, startCancelTransition] = useTransition();

  const tablet = useTablet();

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

    if (loadedSharedCart?.code !== linkedCode)
      openSharedCartDialog("join", { code: linkedCode });
  }, [linkedCode, loadedSharedCart, openSharedCartDialog]);

  if (tablet) return null;

  if (!sharedCart) {
    const handleSelect = (action: "create" | "join") => () => {
      setAnchorEl(null);
      openSharedCartDialog(action);
    };

    return (
      <>
        <Button
          aria-haspopup="menu"
          onClick={(event) => setAnchorEl(event.currentTarget)}
          size="small"
          startIcon={<Groups />}
          variant="outlined"
        >
          {tOrder("sharedCart.label")}
        </Button>
        <Menu
          anchorEl={anchorEl}
          onClose={() => setAnchorEl(null)}
          open={!!anchorEl}
        >
          <MenuItem onClick={handleSelect("create")}>
            <ListItemIcon>
              <Groups fontSize="small" />
            </ListItemIcon>
            {tOrder("sharedCart.create.title")}
          </MenuItem>
          <MenuItem onClick={handleSelect("join")}>
            <ListItemIcon>
              <GroupAdd fontSize="small" />
            </ListItemIcon>
            {tOrder("sharedCart.join.title")}
          </MenuItem>
        </Menu>
      </>
    );
  }

  const isPending = sharedCart.me.status === "pending";

  const cancelRequestButton = (
    <Button
      color="inherit"
      loading={isCancelPending}
      onClick={() =>
        startCancelTransition(() =>
          endSharedCartByMe(sharedCart, "request", () =>
            sendAction("DELETE", "request"),
          ).catch((error: unknown) => {
            enqueueSnackbar(getErrorMessage(error), { variant: "error" });
          }),
        )
      }
      size="small"
    >
      {tOrder("sharedCart.cancelRequest")}
    </Button>
  );

  const handleLeave = () =>
    setDialog({
      contentText: tOrder("sharedCart.leave.confirm"),
      onConfirm: () =>
        endSharedCartByMe(sharedCart, "me", () => sendAction("DELETE", "me")),
      open: true,
      title: tOrder("sharedCart.leave.title"),
    });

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
      {!isPending && !joinedSharedCart && (
        <Alert
          action={
            <Button color="inherit" onClick={handleLeave} size="small">
              {tOrder("sharedCart.leave.title")}
            </Button>
          }
          severity="info"
        >
          {tOrder("sharedCart.otherMode", {
            code: sharedCart.code ?? "",
            mode: getOrderModeLabel(sharedCart.mode, null),
          })}
        </Alert>
      )}
      {joinedSharedCart?.code && (
        <SharedCartCodeChip code={joinedSharedCart.code} />
      )}
      {joinedSharedCart && (
        <ButtonStack direction="row">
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
            size="small"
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
            size="small"
            startIcon={<Edit />}
            variant="outlined"
          >
            {tOrder("sharedCart.profile.title")}
          </Button>
          <Button
            onClick={handleLeave}
            size="small"
            startIcon={<Logout />}
            variant="outlined"
          >
            {tOrder("sharedCart.leave.title")}
          </Button>
        </ButtonStack>
      )}
    </StyledStack>
  );
};

export default SharedCartActions;
