"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";

import { APP_BAR_TOOLBAR_HEIGHT_SM_UP } from "@/constants/appBar";

import { usePathname } from "@/i18n/navigation";

import { Alert, type AlertProps, Button, Snackbar } from "@mui/material";
import { styled } from "@mui/material/styles";

import { useSharedCartContext } from "@/providers/shared-cart-provider";

import { getHref } from "@/utils/href";

const StyledSnackbar = styled(Snackbar)({
  marginTop: APP_BAR_TOOLBAR_HEIGHT_SM_UP,
});

const StyledAlert = styled(Alert)<AlertProps>({
  width: "100%",
});

const SharedCartNotice = () => {
  const { dismissNotice, notice, sharedCart } = useSharedCartContext();

  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tOrder = useTranslations("order");

  const requestCount = sharedCart?.requests.length ?? 0;
  const isMenuPage = /^\/order\/[^/]+\/[^/]+$/.test(pathname);

  if (!notice && !(requestCount && isMenuPage)) return null;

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
          }
          severity="info"
          variant="filled"
        >
          {tOrder("sharedCart.requests.pending", { count: requestCount })}
        </StyledAlert>
      )}
    </StyledSnackbar>
  );
};

export default SharedCartNotice;
