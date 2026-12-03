"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect } from "react";

const SHOWN_KEY = "pickupPaymentNoticeShown";

const OrderPickupPaymentSnackbar = () => {
  const tOrder = useTranslations("order");

  useEffect(() => {
    if (sessionStorage.getItem(SHOWN_KEY) !== null) return;
    sessionStorage.setItem(SHOWN_KEY, "true");

    enqueueSnackbar(tOrder("pickupPaymentNotice"), { variant: "info" });
  }, [tOrder]);

  return null;
};

export default OrderPickupPaymentSnackbar;
