"use client";

import { useTranslations } from "next-intl";
import { enqueueSnackbar } from "notistack";
import { useEffect } from "react";

import type { Organization } from "@/types/organizations";

interface OrderPickupPaymentSnackbarProps {
  organizationSlug: Organization["slug"];
}

const OrderPickupPaymentSnackbar = ({
  organizationSlug,
}: OrderPickupPaymentSnackbarProps) => {
  const tOrder = useTranslations("order");

  useEffect(() => {
    const shownKey = `pickupPaymentNoticeShown:${organizationSlug}`;
    try {
      if (sessionStorage.getItem(shownKey) !== null) return;
      sessionStorage.setItem(shownKey, "true");
    } catch {}

    enqueueSnackbar(tOrder("pickupPaymentNotice"), { variant: "info" });
  }, [organizationSlug, tOrder]);

  return null;
};

export default OrderPickupPaymentSnackbar;
