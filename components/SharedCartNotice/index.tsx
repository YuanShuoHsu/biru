"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { APP_BAR_TOOLBAR_HEIGHT_SM_UP } from "@/constants/appBar";

import { usePathname } from "@/i18n/navigation";

import { Close } from "@mui/icons-material";
import {
  Alert,
  type AlertProps,
  Button,
  IconButton,
  Snackbar,
} from "@mui/material";
import { styled } from "@mui/material/styles";

import {
  useJoinedSharedCart,
  useSharedCartContext,
} from "@/providers/shared-cart-provider";

import { getHref } from "@/utils/href";

const StyledSnackbar = styled(Snackbar)({
  marginTop: APP_BAR_TOOLBAR_HEIGHT_SM_UP,
});

const StyledAlert = styled(Alert)<AlertProps>({
  width: "100%",
});

const SharedCartNotice = () => {
  const { dismissNotice, notice } = useSharedCartContext();
  const joinedSharedCart = useJoinedSharedCart();

  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  const tDialog = useTranslations("dialog");
  const tOrder = useTranslations("order");

  const requestIds = joinedSharedCart?.requests.map(({ id }) => id) ?? [];
  const hasNewRequest = requestIds.some((id) => !dismissedIds.includes(id));
  const isMenuPage = /^\/order\/[^/]+\/[^/]+$/.test(pathname);

  if (!notice && !(hasNewRequest && isMenuPage)) return null;

  // https://mui.com/material-ui/react-snackbar/#use-with-alerts
  return (
    <StyledSnackbar
      anchorOrigin={{ vertical: "top", horizontal: "center" }}
      open
    >
      {notice ? (
        <StyledAlert
          onClose={dismissNotice}
          severity="warning"
          variant="filled"
        >
          {tOrder(`sharedCart.notice.${notice}`)}
        </StyledAlert>
      ) : (
        <StyledAlert
          action={
            <>
              <Button
                color="inherit"
                href={getHref(
                  `${pathname}/cart`,
                  Object.fromEntries(searchParams),
                )}
                size="small"
              >
                {tOrder("cart.view")}
              </Button>
              <IconButton
                aria-label={tDialog("close")}
                color="inherit"
                onClick={() => setDismissedIds(requestIds)}
                size="small"
              >
                <Close fontSize="small" />
              </IconButton>
            </>
          }
          severity="info"
          variant="filled"
        >
          {tOrder("sharedCart.requests.pending", { count: requestIds.length })}
        </StyledAlert>
      )}
    </StyledSnackbar>
  );
};

export default SharedCartNotice;
