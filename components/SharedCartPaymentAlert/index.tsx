"use client";

import { useTranslations } from "next-intl";

import { Alert } from "@mui/material";

import type { SharedCartResponse } from "@/types/sharedCarts";

interface SharedCartPaymentAlertProps {
  sharedCart: SharedCartResponse;
}

const SharedCartPaymentAlert = ({
  sharedCart: { me, participants, pendingPayment },
}: SharedCartPaymentAlertProps) => {
  const tOrder = useTranslations("order");

  if (!pendingPayment || pendingPayment.participantId === me.id) return null;

  const payer = participants.find(
    ({ id }) => id === pendingPayment.participantId,
  );

  return (
    <Alert severity="info">
      {payer
        ? tOrder("sharedCart.paying", { nickname: payer.nickname })
        : tOrder("sharedCart.payingUnknown")}
    </Alert>
  );
};

export default SharedCartPaymentAlert;
