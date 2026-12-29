"use client";

import { useTranslations } from "next-intl";

import { CreditCard } from "@mui/icons-material";
import { Chip } from "@mui/material";

const OrderPickupPaymentChip = () => {
  const tOrder = useTranslations("order");

  return (
    <Chip
      color="info"
      icon={<CreditCard />}
      label={tOrder("pickupPaymentNotice")}
      variant="outlined"
    />
  );
};

export default OrderPickupPaymentChip;
