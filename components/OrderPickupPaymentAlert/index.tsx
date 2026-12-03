"use client";

import { useTranslations } from "next-intl";

import { useDismissed } from "@/hooks/useDismissed";

import { Payments } from "@mui/icons-material";
import { Alert, type AlertProps, Snackbar } from "@mui/material";
import { styled } from "@mui/material/styles";

const DISMISSED_KEY = "pickupPaymentNoticeDismissed";

const getSessionStorage = () => sessionStorage;

const StyledAlert = styled(Alert)<AlertProps>({
  width: "100%",
});

const OrderPickupPaymentAlert = () => {
  const tOrder = useTranslations("order");

  const { dismissed, dismiss } = useDismissed(DISMISSED_KEY, getSessionStorage);

  // https://mui.com/material-ui/react-snackbar/#use-with-alerts
  return (
    <Snackbar
      anchorOrigin={{ vertical: "top", horizontal: "right" }}
      open={!dismissed}
    >
      <StyledAlert
        icon={<Payments />}
        onClose={dismiss}
        severity="info"
        variant="filled"
      >
        {tOrder("pickupPaymentNotice")}
      </StyledAlert>
    </Snackbar>
  );
};

export default OrderPickupPaymentAlert;
